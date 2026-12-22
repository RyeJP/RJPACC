// Importing the budget workbook (step 4; design §8; D10, D49–D51): the row in
// Settings › Data and backups, and the preview before anything changes, laid
// out as the canvas's import preview board draws the ING one (a dialog over a
// dimmed page: the file, a few big counts, a table, then Cancel and the main
// button).
//
// The file is chosen with the window's own file chooser and read here, in the
// screens (D51): RJPACC gets that one file's bytes and nothing else, so the
// Rust side still never opens a path the screens name.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Imported } from '../data/budget-file'
import { PLANS, type Plan } from '../engine/types'
import { importWorkbook, type ImportRead, type WorkbookImport } from '../workbook/import'
import { money } from './money'
import { PLAN_NAMES } from './words'

export interface ImportProps {
  /** The budget has no lines or income yet, so nothing is replaced. */
  empty: boolean
  /** Puts the workbook's budget into budget.json; rejects (saying why) if nothing was imported, resolves to whether it's saved. */
  onImport: (imp: Imported) => Promise<boolean>
}

type Shown = { name: string; read: ImportRead } | null

/** Settings › Data and backups › Budget workbook. */
export function ImportRow({ empty, onImport }: ImportProps) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<Shown>(null)
  const [done, setDone] = useState<string | null>(null)

  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    setDone(null)
    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await file.arrayBuffer())
    } catch (e) {
      const why = String(e instanceof Error ? e.message : e)
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${why}). If it's open in Excel, close it there and try again` } })
      return
    }
    setShown({ name: file.name, read: importWorkbook(bytes) })
  }
  const imported = (name: string, read: WorkbookImport, saved: boolean) => {
    setShown(null)
    const what = `Imported ${name}: ${read.inputs.lines.length} lines`
    setDone(saved ? `${what}.` : `${what}, but not saved yet: see the message at the top.`)
  }

  return (
    <div className="row">
      <div className="field">
        <span className="label">Budget workbook</span>
        <span>Bring in the budget, plans, purchase, reserve ledger, bill months, the loan's what-ifs and net worth from your spreadsheet.</span>
        {done && (
          <span className="sub" role="status">
            {done}
          </span>
        )}
      </div>
      <button type="button" className="btn outline" onClick={choose}>
        Import workbook…
      </button>
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        hidden
        aria-label="Budget workbook file"
        data-testid="workbook-file"
        onChange={(e) => void chosen(e.target.files?.[0])}
      />
      {shown && (
        <ImportDialog name={shown.name} read={shown.read} empty={empty} onImport={onImport} onDone={imported} onChooseAgain={choose} onClose={() => setShown(null)} />
      )}
    </div>
  )
}

function ImportDialog({
  name,
  read,
  empty,
  onImport,
  onDone,
  onChooseAgain,
  onClose,
}: {
  name: string
  read: ImportRead
  empty: boolean
  onImport: (imp: Imported) => Promise<boolean>
  onDone: (name: string, read: WorkbookImport, saved: boolean) => void
  onChooseAgain: () => void
  onClose: () => void
}) {
  const box = useRef<HTMLElement>(null)
  const importLabel = empty ? 'Import' : 'Import and replace'
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => box.current?.focus(), [])

  const go = async (r: WorkbookImport) => {
    setBusy(true)
    setFailed(null)
    try {
      onDone(name, r, await onImport(r))
    } catch (e) {
      setFailed(`Nothing was imported: ${String(e instanceof Error ? e.message : e)}`)
      setBusy(false)
    }
  }

  return (
    <div className="scrim">
      <section
        ref={box}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !busy) onClose()
        }}
      >
        <div className="dialog-head">
          <h2 id="import-title">Import the budget workbook</h2>
          <button type="button" className="btn outline icon" aria-label="Close" onClick={onClose} disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="field">
          <span className="label">File</span>
          <span className="file-name">{name}</span>
        </div>
        {read.ok ? (
          <Preview r={read.read} empty={empty} />
        ) : (
          <p className="problem" role="alert">
            {read.problem}.
          </p>
        )}
        {failed && (
          <p className="problem" role="alert">
            {failed}
          </p>
        )}
        <div className="dialog-foot">
          <p className="sub">{read.ok ? `Nothing changes until you press ${importLabel}.` : 'Nothing has changed.'}</p>
          <div className="buttons">
            <button type="button" className="btn outline" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            {read.ok ? (
              <button type="button" className="btn main" onClick={() => void go(read.read)} disabled={busy}>
                {importLabel}
              </button>
            ) : (
              <button type="button" className="btn main" onClick={onChooseAgain}>
                Choose another file
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function Preview({ r, empty }: { r: WorkbookImport; empty: boolean }) {
  const lines = r.inputs.lines
  const count = (g: string) => lines.filter((l) => l.group === g).length
  const billMonths = Object.keys(r.firstDue).length
  const tracking = r.inputs.settings.trackingPlan
  const flow = r.figures.cashFlow
  const rows: [string, (p: Plan) => number][] = [
    ['Take-home pay', (p) => flow[p].pay],
    ['Total expenses', (p) => flow[p].total],
    ['Left before transfers', (p) => flow[p].leftBeforeTransfers],
    ['Emergency fund top-up', (p) => flow[p].reserveTopUp],
    ['ETF contribution now', (p) => flow[p].etf],
    ['Extra loan repayment', (p) => flow[p].extraRepayment],
    ['Cash left after transfers', (p) => flow[p].cashLeft],
  ]

  return (
    <>
      <div className="tiles">
        <Tile figure={lines.length} what="budget lines" note={`${count('living')} living, ${count('home')} home, ${count('subscriptions')} subscriptions`} main />
        <Tile figure={billMonths} what="bill months" note="First due months from Bills" />
        <Tile figure={r.inputs.reserve.length} what="reserve entries" note="The emergency cash ledger" />
        <Tile figure={r.inputs.netWorth?.monthEnds.length ?? 0} what="month-ends" note="Balances from NetWorth" />
      </div>
      <p className="sub">Also: your net pay (as Riley's, monthly), the plan settings, and the purchase figures. Every line comes in as Shared.</p>

      <div>
        <p className="sub table-caption">Each plan, a month, worked out by RJPACC from what it read</p>
        <div className="table-box">
          <table className="table">
            <thead>
              <tr>
                <th scope="col" className="left">
                  <span className="visually-hidden">Figure</span>
                </th>
                {PLANS.map((p) => (
                  <th key={p} scope="col" className="right">
                    {PLAN_NAMES[p]}
                    {p === tracking && <span className="chip">tracking</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, f]) => (
                <tr key={label}>
                  <th scope="row" className="left">
                    {label}
                  </th>
                  {PLANS.map((p) => (
                    <td key={p} className="right">
                      {money(f(p))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub">
          Investment check: <b>{r.figures.investmentCheck}</b>
        </p>
      </div>

      <Check check={r.check} />

      {r.problems.length > 0 && (
        <Section title={`${r.problems.length} ${r.problems.length === 1 ? 'cell is' : 'cells are'} read differently from how they look`}>
          <p className="sub">Read as the workbook's own formulas read them, so the figures still match the spreadsheet. Fix them in the budget later if they're wrong.</p>
          <ul className="list">
            {r.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Section>
      )}

      <p className="sub">
        Also brought in: the Redraw, Rates and Levies sheets' what-ifs, for Loan and what-ifs (the levy's months until due become the month it falls in,
        counted from this month), and NetWorth's month-ends and settlement row (with Investing's opening ETF value, the ETFs at settlement), for Net worth.
        Not brought in now: the rest of Investing comes in step 15, through this same import. Actuals isn't imported: tracking starts from transactions on 1
        January 2027.
      </p>

      {!empty && (
        <section className="banner" aria-label="Replacing the budget">
          <div className="banner-text">
            <p>
              <b>This replaces the budget RJPACC has now:</b> the lines and income (Shared and Riley's), the plan settings, the purchase's estimates, the reserve ledger,
              the bill months, the what-ifs, and net worth's month-ends and its settlement row's ETFs, super and other debts. A line with the same name stays linked to anything sorted against it. Your theme, backup dates, accounts,
              transactions and settlement stay. The budget as it is now is kept as <b>budget.before-import.json</b> in the data folder, so it can be put back; it takes the
              place of any kept by an earlier import.
            </p>
          </div>
        </section>
      )}
    </>
  )
}

function Check({ check }: { check: WorkbookImport['check'] }) {
  if (check.state === 'matches') {
    return (
      <p>
        <span className="chip good">Matches the workbook</span> RJPACC's {check.compared} Summary figures are the same as the ones the workbook shows.
      </p>
    )
  }
  if (check.state === 'no-results') {
    return (
      <p className="sub">
        The workbook has no figures stored in it (it hasn't been saved by Excel since it was made), so RJPACC can't compare its own with them. Open the
        workbook's Summary and compare the table above by eye. Saving the workbook once in Excel stores them.
      </p>
    )
  }
  return (
    <Section
      title={
        <>
          <span className="chip warn">
            {check.differences.length} of {check.compared} figures differ
          </span>{' '}
          from the workbook's Summary
        </>
      }
    >
      <p className="sub">
        If the workbook was changed after it was last saved in Excel, its stored figures are out of date: save it in Excel and choose it again. Otherwise tell
        Claude which cells differ.
      </p>
      <ul className="list">
        {check.differences.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </Section>
  )
}

function Tile({ figure, what, note, main = false }: { figure: number; what: string; note: string; main?: boolean }) {
  return (
    <div className={`tile${main ? ' main' : ''}`}>
      <div className="tile-figure">{figure}</div>
      <div className="tile-what">{what}</div>
      <div className="sub">{note}</div>
    </div>
  )
}

function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="dialog-section">
      <p className="dialog-section-title">{title}</p>
      {children}
    </div>
  )
}
