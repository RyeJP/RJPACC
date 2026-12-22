// Net worth (step 14; design §5; D94–D99), as the canvas's Net worth board:
// the headline net worth and equity with a chart of month-ends, then the
// month-end table, newest first, the settlement row last (the purchase's
// estimates before settlement, at the top as it's still to come). The figures
// are the engine's (src/engine/networth.ts, tested against the NetWorth
// sheet); the rows are kept in budget.json (src/data/networth.ts).
//
// "Add a month-end" opens a dialog starting from the row before it, the loan
// as scheduled (D96); a row opens its own. While nothing's typed in, the page
// offers once to bring in the workbook's NetWorth sheet (D49, D98).
import { useRef, useState } from 'react'
import { monthEndProblems, monthWords, offersNetWorth, settlementProblems, suggestedBalances, suggestedMonth, suggestedSuper, type MonthEndFields } from '../data/networth'
import type { BudgetFile, StoredMonthEnd } from '../data/types'
import type { BudgetFigures, NetWorthRow } from '../engine'
import { BALANCE_KEYS, type NetWorthInputs, type SettlementBalances } from '../engine/types'
import { netWorthFromWorkbook, type NetWorthRead } from '../workbook/import'
import { RowButton } from './Budget'
import { showDate } from './dates'
import { Dialog } from './Dialog'
import { monthYear } from './LoanChart'
import { BALANCE_NAMES, listWords, MonthEndDialog, SettlementDialog } from './MonthEndDialog'
import { dollars, money } from './money'
import { NetWorthChart, pointWhen, type ChartPoint } from './NetWorthChart'

export interface NetWorthEdits {
  /** Adds a month-end (id null) or changes one; false if it wasn't saved. */
  onSave: (id: string | null, fields: MonthEndFields) => boolean
  onRemove: (id: string) => void
  /** The settlement row's own boxes; false if they weren't saved. */
  onSettlement: (s: SettlementBalances) => boolean
  /** Brings in the NetWorth sheet, read from the workbook. */
  onBringIn: (n: NetWorthInputs) => void
  /** "No thanks" to the offer. */
  onDecline: () => void
  onGoToPurchase: () => void
  onGoToSettings: () => void
}

export interface NetWorthProps {
  budget: BudgetFile
  figures: BudgetFigures
  /** Today, YYYY-MM-DD (the dev copy can pretend). */
  today: string
  edits: NetWorthEdits
}

type Open = StoredMonthEnd | 'new' | 'settlement' | null

export function NetWorth({ budget, figures, today, edits }: NetWorthProps) {
  const [open, setOpen] = useState<Open>(null)
  // The row the chart is pointing at, marked in the table.
  const [pointed, setPointed] = useState<string | null>(null)
  const nw = figures.netWorth
  const loan = figures.loan
  const settlementRow = nw.rows.find((r) => r.kind === 'settlement')!

  return (
    <>
      <div className="page-tools">
        <p className="sub">
          {loan.settled
            ? 'From settlement, one row per month-end: what the home, cash, ETFs and super were worth, less what was owed.'
            : 'One row per month-end: what the home, cash, ETFs and super were worth, less what was owed. Until settlement, its row is the purchase’s estimates.'}
        </p>
        <button type="button" className="btn main" onClick={() => setOpen('new')}>
          Add a month-end
        </button>
      </div>
      {offersNetWorth(budget) && <NetWorthOffer onBringIn={edits.onBringIn} onDecline={edits.onDecline} />}
      <div className="cards">
        <Headline figures={figures} onPoint={setPointed} />
        <Table rows={nw.rows} pointed={pointed} budget={budget} onOpen={setOpen} />
      </div>
      {(open === 'new' || (open !== null && open !== 'settlement')) && (
        <MonthEndDialog
          key={open === 'new' ? 'new' : open.id}
          row={open === 'new' ? null : open}
          month={suggestedMonth(budget, loan.settled ? loan.date : null, today)}
          suggest={(month) => suggestedBalances(month, figures, budget)}
          superNote={(month) => superNote(budget, figures, month)}
          problemsOf={(fields) => monthEndProblems(fields, budget, today, open === 'new' ? null : open.id)}
          today={today}
          onSave={(fields) => {
            if (edits.onSave(open === 'new' ? null : open.id, fields)) setOpen(null)
          }}
          onRemove={() => {
            if (open !== 'new') edits.onRemove(open.id)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'settlement' && (
        <SettlementDialog
          own={{ etfs: budget.netWorth.etfs, super: budget.netWorth.super, otherDebts: budget.netWorth.otherDebts }}
          from={{ property: settlementRow.balances.property, loan: loan.balance, cash: loan.cashKept }}
          settled={loan.settled}
          problemsOf={(s) => settlementProblems(s, budget)}
          onSave={(s) => {
            if (edits.onSettlement(s)) setOpen(null)
          }}
          onClose={() => setOpen(null)}
          onGoToPurchase={edits.onGoToPurchase}
          onGoToSettings={edits.onGoToSettings}
        />
      )}
    </>
  )
}

/**
 * Where a new month-end's Super comes from (D108): "Super starts from Riley's
 * balance on 15 Mar 2027 on the Super page."; null when it starts from the
 * row before, as the other boxes (suggestedSuper).
 */
function superNote(b: BudgetFile, figures: BudgetFigures, month: string): string | null {
  const sum = suggestedSuper(month, figures, b)
  if (sum === null) return null
  const parts = sum.parts.map((p) => `${b.people.find((x) => x.id === p.person)?.name ?? 'Someone'}’s balance on ${showDate(p.balance.date)}`)
  return `Super starts from ${listWords(parts)} on the Super page${sum.parts.length > 1 ? ', added up' : ''}.`
}

/** "since the end of February 2027", "since settlement". */
function sinceWhen(r: NetWorthRow): string {
  return r.kind === 'settlement' ? 'since settlement' : `since the end of ${monthWords(r.month!)}`
}

/** The headline figures and the chart (D99); until a row has all six balances, what's needed. */
function Headline({ figures, onPoint }: { figures: BudgetFigures; onPoint: (id: string | null) => void }) {
  const { latest, previous, rows } = figures.netWorth
  const points: ChartPoint[] = rows
    .filter((r) => !r.estimated && r.netWorth !== null && r.date !== null)
    .map((r) => ({ id: r.id, date: r.date!, settlement: r.kind === 'settlement', netWorth: r.netWorth!, equity: r.equity! }))
  if (latest === null) {
    return (
      <section className="card wide-row" aria-labelledby="net-worth-now">
        <h2 id="net-worth-now">Net worth</h2>
        <p className="sub words">
          Net worth shows once a month-end has all six balances: property value, loan balance, cash, ETFs, super and other debts (0 if there are none). Equity, the
          property less the loan, shows as soon as a row has those two.
        </p>
      </section>
    )
  }
  const change = previous ? latest.netWorth! - previous.netWorth! : null
  return (
    <section className="card wide-row" aria-labelledby="net-worth-now">
      <div className="headline-row">
        <div>
          <h2 id="net-worth-now" className="label-head">
            Net worth, {pointWhen({ date: latest.date!, settlement: latest.kind === 'settlement' }).replace(/^End/, 'end').replace(/^At/, 'at')}
          </h2>
          <div className="headline">{dollars(latest.netWorth!)}</div>
          {change !== null && previous && (
            <p className="sub">
              {Math.abs(change) < 0.5 ? (
                <b>no change</b>
              ) : (
                <b className={change < 0 ? 'change-down' : 'change-up'}>
                  {change < 0 ? 'down' : 'up'} {dollars(Math.abs(change))}
                </b>
              )}{' '}
              {sinceWhen(previous)}
            </p>
          )}
        </div>
        <div>
          <h3 className="label-head">Equity in the home</h3>
          <div className="headline small">{dollars(latest.equity!)}</div>
          <p className="sub">property less loan</p>
        </div>
      </div>
      <NetWorthChart points={points} onPoint={onPoint} />
    </section>
  )
}

/** A figure in the table, or a dash for a blank. */
const cell = (v: number | null) => (v === null ? '—' : money(v))

/** The month-end table (NetWorth rows 5 to 17), newest first (the canvas's board). */
function Table({ rows, pointed, budget, onOpen }: { rows: NetWorthRow[]; pointed: string | null; budget: BudgetFile; onOpen: (o: Open) => void }) {
  const open = (r: NetWorthRow) => onOpen(r.kind === 'settlement' ? 'settlement' : (budget.monthEnds.find((m) => m.id === r.id) ?? null))
  const label = (r: NetWorthRow) => (r.kind === 'settlement' ? 'Settlement' : monthYear(r.month!))
  const monthEnds = rows.filter((r) => r.kind === 'month-end').length
  return (
    <section className="card wide-row" aria-labelledby="month-ends">
      <div className="card-head">
        <div>
          <h2 id="month-ends">Month-end balances</h2>
          <p className="sub">Click a row to change it. Loan and other debts are what was owed.</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="table plain net-worth">
          <thead>
            <tr>
              <th scope="col" className="left">
                Month
              </th>
              {BALANCE_KEYS.map((k) => (
                <th key={k} scope="col" className="right">
                  {k === 'property' ? 'Property' : k === 'loan' ? 'Loan' : BALANCE_NAMES[k]}
                </th>
              ))}
              <th scope="col" className="right">
                Equity
              </th>
              <th scope="col" className="right">
                Net worth
              </th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r) => (
              <tr
                key={r.id}
                className={`clickable${r.kind === 'settlement' ? ' muted-row' : ''}${pointed === r.id ? ' marked' : ''}`}
                onClick={() => open(r)}
              >
                <th scope="row" className="left">
                  <RowButton label={label(r)} onOpen={() => open(r)} />
                  {r.kind === 'settlement' && (
                    <span className="sub row-note">{r.estimated ? 'estimated' : showDate(r.date!)}</span>
                  )}
                  {r.missing.length > 0 && r.kind === 'month-end' && (
                    <span className="sub row-note">{capital(listWords(r.missing.map((k) => BALANCE_NAMES[k].toLowerCase())))} blank</span>
                  )}
                </th>
                {BALANCE_KEYS.map((k) => (
                  <td key={k} className="right">
                    {cell(r.balances[k])}
                  </td>
                ))}
                <td className="right">{cell(r.equity)}</td>
                <td className="right strong-figure">{cell(r.netWorth)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {monthEnds === 0 && <p className="sub">No month-ends yet. Add one with each balance as it was at the end of the month.</p>}
    </section>
  )
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * The offer (D49, D98), while nothing's typed in and it hasn't been
 * answered: bring in the NetWorth sheet from the workbook, chosen with the
 * window's own file chooser and read here (D51), with a preview.
 */
function NetWorthOffer({ onBringIn, onDecline }: { onBringIn: (n: NetWorthInputs) => void; onDecline: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<{ name: string; read: NetWorthRead } | null>(null)
  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    try {
      setShown({ name: file.name, read: netWorthFromWorkbook(new Uint8Array(await file.arrayBuffer())) })
    } catch (e) {
      const why = String(e instanceof Error ? e.message : e)
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${why}). If it's open in Excel, close it there and try again` } })
    }
  }
  const read = shown?.read
  return (
    <section className="rule-card" aria-labelledby="net-worth-offer">
      <div className="rule-card-text">
        <h2 id="net-worth-offer">Bring in the NetWorth sheet?</h2>
        <p className="sub">
          Your workbook's NetWorth sheet holds month-end balances and the settlement row's super and other debts; its Investing sheet, the ETFs at settlement.
          RJPACC can bring them in once, from the same workbook you imported.
        </p>
      </div>
      <div className="buttons">
        <button type="button" className="btn main" onClick={choose}>
          Choose the workbook…
        </button>
        <button type="button" className="btn outline" onClick={onDecline}>
          No thanks
        </button>
      </div>
      <input ref={input} type="file" accept=".xlsx" hidden aria-label="Budget workbook file" data-testid="net-worth-file" onChange={(e) => void chosen(e.target.files?.[0])} />
      {shown && read && (
        <Dialog
          title="The NetWorth sheet"
          onClose={() => setShown(null)}
          foot={
            read.ok ? (
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setShown(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn main"
                  onClick={() => {
                    onBringIn(read.netWorth)
                    setShown(null)
                  }}
                >
                  Bring them in
                </button>
              </div>
            ) : (
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setShown(null)}>
                  Close
                </button>
                <button type="button" className="btn main" onClick={choose}>
                  Choose another file
                </button>
              </div>
            )
          }
        >
          <p className="sub file-name">{shown.name}</p>
          {read.ok ? (
            <>
              <dl className="breakdown">
                <div>
                  <dt>Month-ends</dt>
                  <dd>
                    {read.netWorth.monthEnds.length === 0
                      ? 'none'
                      : `${read.netWorth.monthEnds.length}, ${monthYear(read.netWorth.monthEnds[0].month)} to ${monthYear(read.netWorth.monthEnds.at(-1)!.month)}`}
                  </dd>
                </div>
                {(['etfs', 'super', 'otherDebts'] as const).map((k) => (
                  <div key={k}>
                    <dt>{BALANCE_NAMES[k]} at settlement</dt>
                    <dd>{read.netWorth.settlement[k] === null ? 'blank' : dollars(read.netWorth.settlement[k]!)}</dd>
                  </div>
                ))}
              </dl>
              {read.problems.length > 0 && (
                <ul className="list">
                  {read.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="problem">{read.problem}.</p>
          )}
        </Dialog>
      )}
    </section>
  )
}
