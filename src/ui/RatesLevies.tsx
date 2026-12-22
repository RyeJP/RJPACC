// The rate and levy what-ifs on Loan and what-ifs (step 13; design §5; log
// §27): the workbook's Rates and Levies sheets as three cards. Each shows
// what a change would leave each plan a month before transfers (Summary's
// "left before transfers"), the budget itself unchanged. The figures are the
// engine's (src/engine/whatifs.ts, tested against both sheets); each box is
// saved when left, a blank kept blank, as the page's others are (D85).
//
// - If the rate changes: before settlement, the purchase's loan over its
//   term, as the workbook; once settled, what's owed as scheduled today over
//   the months left, from the bank's repayment.
// - If we kept different cash at settlement: before settlement only, or
//   while the Purchase page is shown again (D79).
// - A special levy: saved so far, the month the first instalment is due,
//   the instalments, and the line that saves for levies each month.
//
// While every box is blank, the page offers once to bring in the two sheets'
// figures from the workbook (D49), as it does Redraw's.
import { useRef, useState, type ReactNode } from 'react'
import { toInputs } from '../data/budget-file'
import { rateToPercent } from '../data/purchase'
import type { BudgetFile } from '../data/types'
import { DUE_MONTHS_AHEAD, levyLines, whatIfProblem, type WhatIfBox, type WorkbookWhatIfs } from '../data/whatifs'
import { addMonth, PLANS, whatIfFigures, type BudgetFigures, type PerPlan, type Plan, type WhatIfFigures } from '../engine'
import { whatIfsFromWorkbook, type WhatIfsRead } from '../workbook/import'
import { Dialog } from './Dialog'
import { Box, Figure, MonthPicker, pointsText, type BoxKind } from './LoanBoxes'
import { monthYear } from './LoanChart'
import { money } from './money'
import { PLAN_NAMES } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'n', frugal: 'f', emergency: 'e' }

export interface WhatIfEdits {
  /** Changes one box (checked first, whatIfProblem). */
  onChange: (box: WhatIfBox, value: number | string | null) => void
  /** Brings in the Rates and Levies sheets' figures, read from the workbook. */
  onBringIn: (read: WorkbookWhatIfs) => void
  /** "No thanks" to the offer. */
  onDecline: () => void
}

interface Props {
  budget: BudgetFile
  figures: BudgetFigures
  today: string
  edits: WhatIfEdits
}

/** The three cards, for the Loan page's grid. */
export function RatesLevies({ budget, figures, today, edits }: Props) {
  const w = whatIfFigures(toInputs(budget), figures, today)
  const settlement = budget.purchase.settlement
  const buffer = budget.settings.cashBuffer
  const problemOf = (box: WhatIfBox) => (v: number | string | null) => whatIfProblem(box, v, budget, today)
  const change = (box: WhatIfBox) => (v: number | string | null) => edits.onChange(box, v)
  const box = (table: 'rateChanges' | 'cashKept' | 'levyAmounts', row: number, label: string, kind: BoxKind, value: number | null) => (
    <Box
      id={`${table}-${row}`}
      label={label}
      hideLabel
      kind={kind}
      value={value}
      problemOf={problemOf({ table, row })}
      onChange={change({ table, row })}
    />
  )

  return (
    <>
      <section className="card wide-row" aria-labelledby="rate-change">
        <h2 id="rate-change">If the rate changes</h2>
        <p className="sub words">{rateWords(w, figures, budget)}</p>
        {w.base.ok ? (
          <WhatIfTable
            caption="Each plan's monthly surplus before transfers, with the new repayment"
            head={['Change, points', 'New rate', 'Repayment']}
            rows={w.rates.map((r, i) => {
              const row = r.today ? null : i < 3 ? i : i - 1
              return {
                key: `rate-${i}`,
                strong: r.today,
                first:
                  row === null ? (
                    <span>No change</span>
                  ) : (
                    box('rateChanges', row, `Rate change ${i < 3 ? i + 1 : i}, percentage points`, 'points', r.change)
                  ),
                cells: [r.rate === null ? null : `${rateToPercent(r.rate).toFixed(2)}%`, r.repayment === null ? null : money(r.repayment)],
                surplus: r.surplus,
              }
            })}
            buffer={buffer}
          />
        ) : (
          <p className="note">
            {w.base.why === 'paid-off'
              ? 'The loan is paid off as scheduled, so a rate change makes no difference now.'
              : 'The purchase has no loan term, so there are no months left to work a repayment over. Fill in the loan term on the Purchase page, or Months left under Starting point.'}
          </p>
        )}
        {w.base.ok && <Key buffer={buffer} />}
      </section>

      {(settlement === null || settlement.showPage) && (
        <section className="card wide-row" aria-labelledby="cash-kept">
          <h2 id="cash-kept">If we kept different cash at settlement</h2>
          <p className="sub words">
            {settlement === null
              ? "Keeping more cash leaves less for the deposit, so the loan is bigger. From the purchase's estimates, at their rate and term"
              : "From the purchase's estimates, as the Purchase page is shown again: what the loan would have been"}
            . This doesn't change the purchase.
          </p>
          <WhatIfTable
            caption="Each plan's monthly surplus before transfers, with that loan's repayment"
            head={['Cash kept', 'Loan', 'Repayment']}
            rows={w.cashKept.map((r, i) => ({
              key: `cash-${i}`,
              strong: false,
              first: box('cashKept', i, `Cash kept ${i + 1}`, 'amount', r.cashKept),
              cells: [r.loan === null ? null : money(r.loan), r.repayment === null ? null : money(r.repayment)],
              flag: r.overLimit || r.shortOfCash ? [r.overLimit && 'Over the approved limit', r.shortOfCash && "More than the gift and savings leave"].filter(Boolean).join('; ') : undefined,
              surplus: r.surplus,
            }))}
            buffer={buffer}
          />
          <Key buffer={buffer} />
        </section>
      )}

      <Levy budget={budget} w={w} today={today} problemOf={problemOf} change={change} box={box} buffer={buffer} />
    </>
  )
}

function rateWords(w: WhatIfFigures, f: BudgetFigures, b: BudgetFile): string {
  const term = b.purchase.termYears
  if (!w.base.ok) return 'A rate change moves the repayment, and so what each plan has left each month.'
  if (!w.base.settled) {
    return `On the purchase's loan of $${money(w.base.balance)}${term ? ` over ${term} years` : ''}, as the spreadsheet does. Today's repayment is $${money(f.loan.repayment)} a month.`
  }
  return `On what's owed as scheduled today, $${money(w.base.balance)} over the ${w.base.months} months left, as a bank re-works a repayment when the rate moves: the change is added to the bank's repayment of $${money(w.base.repayment)}.`
}

/** The levy card: its boxes, what's saved by the time it's due, and the table. */
function Levy({
  budget,
  w,
  today,
  problemOf,
  change,
  box,
  buffer,
}: {
  budget: BudgetFile
  w: WhatIfFigures
  today: string
  problemOf: (box: WhatIfBox) => (v: number | string | null) => string | null
  change: (box: WhatIfBox) => (v: number | string | null) => void
  box: (table: 'levyAmounts', row: number, label: string, kind: BoxKind, value: number | null) => ReactNode
  buffer: number
}) {
  const levy = budget.whatIfs.levy
  const f = w.levy
  const plan = budget.settings.trackingPlan
  const thisMonth = today.slice(0, 7)
  const lines = levyLines(budget)
  const line = lines.find((l) => l.id === levy.line)
  // A due month already stored stays as it is, even once it has passed.
  const dueProblem = (m: string | null) => (m !== null && m === levy.dueMonth ? null : problemOf({ levy: 'dueMonth' })(m))
  return (
    <section className="card wide-row" aria-labelledby="levy">
      <h2 id="levy">A special levy</h2>
      <p className="sub words">
        Your own lot's share of a levy. What's saved for levies by the time it's due pays for it first; the rest is paid in interest-free monthly
        instalments. Check the strata's actual payment terms.
      </p>
      <div className="figure-grid">
        <Box id="levy-saved" label="Saved so far" value={levy.saved} hint="Not the emergency reserve." problemOf={problemOf({ levy: 'saved' })} onChange={change({ levy: 'saved' })} />
        <MonthPicker
          id="levy-due"
          label="First instalment due"
          value={levy.dueMonth}
          min={levy.dueMonth !== null && levy.dueMonth < thisMonth ? levy.dueMonth : thisMonth}
          max={addMonth(thisMonth, DUE_MONTHS_AHEAD)}
          hint="Blank: due now, nothing more saved first."
          problemOf={dueProblem}
          onChange={change({ levy: 'dueMonth' })}
        />
        <Box
          id="levy-instalments"
          label="Instalments, months"
          kind="months"
          value={levy.instalments}
          hint="1 is a lump sum."
          problemOf={problemOf({ levy: 'instalments' })}
          onChange={change({ levy: 'instalments' })}
        />
        <div className="field">
          <label className="label" htmlFor="levy-line">
            Saving for levies on
          </label>
          <select id="levy-line" className="input" value={levy.line ?? ''} onChange={(e) => change({ levy: 'line' })(e.target.value === '' ? null : e.target.value)}>
            <option value="">No line</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <span className="sub">The budget line that puts money aside for levies each month.</span>
        </div>
      </div>
      <dl className="breakdown">
        <Figure
          name="Saved each month"
          value={money(f.provision)}
          note={line ? `${line.name}, the ${PLAN_NAMES[plan]} plan's (the one tracked)` : 'no line chosen'}
        />
        <Figure
          name="Months of saving before it's due"
          value={String(f.monthsUntilDue)}
          note={levy.dueMonth === null ? 'no due month' : levy.dueMonth <= thisMonth ? `${monthYear(levy.dueMonth)} has come` : `to ${monthYear(levy.dueMonth)}`}
        />
        <Figure name="Saved by then" value={money(f.expected)} strong />
      </dl>
      <WhatIfTable
        caption="Each plan's monthly surplus before transfers, while paying the instalments"
        head={['Levy', 'Not covered', 'Each month']}
        rows={f.rows.map((r, i) => ({
          key: `levy-${i}`,
          strong: false,
          first: box('levyAmounts', i, `Levy ${i + 1}`, 'amount', r.amount),
          cells: [r.unfunded === null ? null : money(r.unfunded), r.perMonth === null ? null : money(r.perMonth)],
          surplus: r.surplus,
        }))}
        buffer={buffer}
      />
      <Key buffer={buffer} />
      <p className="sub">It assumes you keep saving for future levies, and doesn't change the budget.</p>
    </section>
  )
}

interface Row {
  key: string
  strong: boolean
  /** The first column: a box, or words. */
  first: ReactNode
  /** The two figures after it; null shows a dash (a blank row). */
  cells: (string | null)[]
  /** A row the sheet's note would mark red, and why. */
  flag?: string
  surplus: PerPlan | null
}

/** A what-if's table: the box, two figures, and each plan's surplus, coloured as the sheets' notes say. */
function WhatIfTable({ caption, head, rows, buffer }: { caption: string; head: string[]; rows: Row[]; buffer: number }) {
  const flagged = rows.some((r) => r.flag)
  return (
    <div className="table-scroll">
      <table className="table plain what-if">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={i === 0 ? 'left' : 'right'}>
                {h}
              </th>
            ))}
            {PLANS.map((p) => (
              <th key={p} scope="col" className={`right plan-${PLAN_CLASS[p]}`}>
                {PLAN_NAMES[p]}
              </th>
            ))}
            {flagged && (
              <th scope="col" className="left">
                Check
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.strong ? 'strong' : undefined}>
              <th scope="row" className="left">
                {r.first}
              </th>
              {r.cells.map((c, i) => (
                <td key={i} className={`right${r.flag && i === 0 ? ' bad-text' : ''}${c === null ? ' muted' : ''}`}>
                  {c ?? '–'}
                </td>
              ))}
              {PLANS.map((p) => {
                const v = r.surplus?.[p]
                return (
                  <td key={p} className={`right${v === undefined ? ' muted' : v < -0.005 ? ' bad-text' : v < buffer - 0.005 ? ' below-buffer' : ''}`}>
                    {v === undefined ? '–' : money(v)}
                  </td>
                )
              })}
              {flagged && <td className="left bad-text">{r.flag ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Key({ buffer }: { buffer: number }) {
  return (
    <p className="sub">
      <span className="below-buffer key">Shaded:</span> less than the cash buffer of ${money(buffer)}. <span className="bad-text">Red:</span> short each month.
    </p>
  )
}

/** The Rates and Levies boxes, in the sheets' order, for the offer's preview. */
function previewRows(r: Extract<WhatIfsRead, { ok: true }>): { name: string; value: string }[] {
  const w = r.whatIfs
  const list = (values: (number | null)[], show: (v: number) => string) => values.map((v) => (v === null ? 'blank' : show(v))).join(', ')
  return [
    { name: 'Rate changes, points', value: list(w.rateChanges, pointsText) },
    { name: 'Cash kept at settlement', value: list(w.cashKept, money) },
    { name: 'Levy saved so far', value: w.levy.saved === null ? 'blank' : money(w.levy.saved) },
    { name: 'Months until due', value: r.levyMonthsUntilDue === null ? 'blank' : String(r.levyMonthsUntilDue) },
    { name: 'Instalment months', value: w.levy.instalments === null ? 'blank' : String(w.levy.instalments) },
    { name: 'Saving for levies on', value: r.levyLine?.name ?? 'no line' },
    { name: 'Levies to try', value: list(w.levy.amounts, money) },
  ]
}

/**
 * The offer (D49), while every box is blank and it hasn't been answered:
 * bring in the Rates and Levies sheets' figures from the workbook, chosen
 * with the window's own file chooser and read here (D51), with a preview.
 */
export function WhatIfsOffer({ onBringIn, onDecline }: { onBringIn: (read: WorkbookWhatIfs) => void; onDecline: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<{ name: string; read: WhatIfsRead } | null>(null)
  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    try {
      setShown({ name: file.name, read: whatIfsFromWorkbook(new Uint8Array(await file.arrayBuffer())) })
    } catch (e) {
      const why = String(e instanceof Error ? e.message : e)
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${why}). If it's open in Excel, close it there and try again` } })
    }
  }
  const read = shown?.read
  return (
    <section className="rule-card" aria-labelledby="what-ifs-offer">
      <div className="rule-card-text">
        <h2 id="what-ifs-offer">Bring in the Rates and Levies sheets' figures?</h2>
        <p className="sub">
          Your workbook's Rates and Levies sheets hold this page's rate changes, cash kept at settlement and special levy. RJPACC can bring them in once, from
          the same workbook you imported.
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
      <input ref={input} type="file" accept=".xlsx" hidden aria-label="Budget workbook file" data-testid="what-ifs-file" onChange={(e) => void chosen(e.target.files?.[0])} />
      {shown && read && (
        <Dialog
          title="The Rates and Levies sheets' figures"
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
                    onBringIn(read)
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
                {previewRows(read).map((r) => (
                  <Figure key={r.name} name={r.name} value={r.value} />
                ))}
              </dl>
              {read.problems.length > 0 && (
                <ul className="list">
                  {read.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <p className="sub">
                The workbook counts the months until the levy's due; RJPACC keeps the month it falls in, counted from this month. The line saving for levies is
                found by its name among the budget's lines.
              </p>
            </>
          ) : (
            <p className="problem">{read.problem}.</p>
          )}
        </Dialog>
      )}
    </section>
  )
}
