// Bills (step 9), as the canvas's Bills board draws it, without its year
// arrows (D70): the quarterly and annual lines spread across the year from
// their first due month, in the tracking plan's amounts (the workbook's Bills
// sheet; src/engine/bills.ts).
//
// - Due this month and next (D71), from today's month.
// - Not scheduled yet: the bills with no first due month, and their year's
//   value; "Choose its month" opens the first one's dialog.
// - Bills by month: a bar for each month's total. Each month is a button:
//   clicking or focusing it lists its bills under the chart (this month's at
//   first); pointing at another lists that one's while the pointer is there.
//   "Show as a table" swaps the chart for a table and back.
// - When each bill falls: a row per bill; click it, or Tab to its name and
//   press Enter, to open the line's dialog (D53), as on Budget.
import { useState } from 'react'
import type { BudgetFile, StoredLine } from '../data/types'
import { billsCalendar, dueSoon, type Bill, type BillsCalendar, type View } from '../engine'
import type { Plan } from '../engine/types'
import { RowButton, type BudgetEdits } from './Budget'
import { LineDialog } from './LineDialog'
import { dollars, money } from './money'
import { FREQUENCY_NAMES, MONTHS, ownerName, PLAN_NAMES, shortMonth } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'n', frugal: 'f', emergency: 'e' }

export interface BillsProps {
  budget: BudgetFile
  view: View
  /** Today, YYYY-MM-DD (the dev copy can pretend). */
  today: string
  edits: BudgetEdits
  /** Opens the Budget page, from the card shown when there are no bills. */
  onGoToBudget: () => void
}

export function Bills({ budget, view, today, edits, onGoToBudget }: BillsProps) {
  const [editing, setEditing] = useState<StoredLine | null>(null)
  const plan = budget.settings.trackingPlan
  const calendar = billsCalendar(budget.lines, plan, view)
  const thisMonth = Number(today.slice(5, 7))
  const withOwner = budget.people.length > 1
  const open = (bill: Bill) => setEditing(budget.lines.find((l) => l.id === bill.line.id) ?? null)

  return (
    <>
      <div className="page-tools">
        <p className="sub">
          Quarterly and annual lines, spread across the year from their first due month, in the <PlanName plan={plan} /> plan's amounts.
        </p>
      </div>

      {calendar.bills.length === 0 ? (
        <div className="cards">
          <section className="card wide-row" aria-labelledby="no-bills">
            <h2 id="no-bills">No quarterly or annual bills{view === 'household' ? '' : ' in this view'}</h2>
            <p className="sub">
              Bills shows the lines paid quarterly or annually, spread across the year from each one's first due month. A line's frequency and first due
              month are set in its dialog on Budget.
            </p>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onGoToBudget}>
                Go to Budget
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="cards">
          <DueSoon calendar={calendar} month={thisMonth} />
          {calendar.unscheduled.bills.length > 0 && <Unscheduled calendar={calendar} onChoose={() => open(calendar.unscheduled.bills[0])} />}
          {/* A new key when the month turns (or the dev copy's pretend date moves), so the chart starts from the new this month. */}
          <ByMonth key={thisMonth} calendar={calendar} thisMonth={thisMonth} />
          <section className="card wide-row" aria-labelledby="each-bill">
            <h2 id="each-bill">When each bill falls</h2>
            <div className="table-scroll">
              <table className="table plain">
                <thead>
                  <tr>
                    <th scope="col" className="left">
                      Line
                    </th>
                    {withOwner && (
                      <th scope="col" className="left">
                        Owner
                      </th>
                    )}
                    <th scope="col" className="left">
                      How often
                    </th>
                    <th scope="col" className="right">
                      Each time
                    </th>
                    <th scope="col" className="left">
                      Months
                    </th>
                    <th scope="col" className="right">
                      Per year
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {calendar.bills.map((b) => (
                    <tr key={b.line.id} className="clickable" onClick={() => open(b)}>
                      <th scope="row" className="left">
                        <RowButton label={b.line.name} onOpen={() => open(b)} />
                      </th>
                      {withOwner && <td className="left">{ownerName(b.line.owner, budget.people)}</td>}
                      <td className="left">{FREQUENCY_NAMES[b.frequency]}</td>
                      <td className="right">{b.paused ? <span className="muted">paused</span> : money(b.each)}</td>
                      <td className="left">
                        {b.months.length === 0 ? <span className="chip warn">No month yet</span> : b.months.map(shortMonth).join(' · ')}
                      </td>
                      <td className="right">{money(b.perYear)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className="left">
                      Scheduled
                    </th>
                    <td colSpan={withOwner ? 4 : 3} className="left muted bills-foot-note">
                      {calendar.unscheduled.bills.length > 0 ? `plus ${money(calendar.unscheduled.total)} not scheduled` : ''}
                    </td>
                    <td className="right">{money(calendar.scheduled)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      )}

      {editing && (
        <LineDialog
          key={editing.id}
          line={editing}
          group={editing.group}
          people={budget.people}
          takenNames={budget.lines.filter((l) => l.group === editing.group && l.id !== editing.id).map((l) => l.name)}
          sorted={edits.sortedTo(editing.id)}
          rules={edits.rulesTo ? edits.rulesTo(editing.id) : 0}
          onSave={(fields) => {
            edits.onSaveLine(editing.id, fields)
            setEditing(null)
          }}
          onRemove={() => {
            edits.onRemoveLine(editing.id)
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function PlanName({ plan }: { plan: Plan }) {
  return <span className={`plan-name ${PLAN_CLASS[plan]}`}>{PLAN_NAMES[plan]}</span>
}

/** "March · quarterly". */
const whenAndHowOften = (month: number, bill: Bill) => `${MONTHS[month - 1]} · ${FREQUENCY_NAMES[bill.frequency].toLowerCase()}`

function DueSoon({ calendar, month }: { calendar: BillsCalendar; month: number }) {
  const due = dueSoon(calendar, month)
  const next = (month % 12) + 1
  return (
    <section className="card wide" aria-labelledby="due-soon">
      <h2 id="due-soon" className="label-head">
        Due this month and next
      </h2>
      {due.length === 0 ? (
        <p className="sub due-none">
          Nothing due in {MONTHS[month - 1]} or {MONTHS[next - 1]}.
        </p>
      ) : (
        <ul className="due-list">
          {due.map(({ month: m, bill }) => (
            <li key={`${m}-${bill.line.id}`} className="due-item">
              <div>
                <div className="due-name">{bill.line.name}</div>
                <div className="sub">{whenAndHowOften(m, bill)}</div>
              </div>
              <div className="due-figure">{dollars(bill.each)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** "Contents insurance", "Gifts and Rego", "Gifts, Rego and 2 more". */
function names(bills: Bill[]): string {
  const n = bills.map((b) => b.line.name)
  if (n.length === 1) return n[0]
  if (n.length <= 3) return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`
  return `${n.slice(0, 2).join(', ')} and ${n.length - 2} more`
}

function Unscheduled({ calendar, onChoose }: { calendar: BillsCalendar; onChoose: () => void }) {
  const { bills, total } = calendar.unscheduled
  const one = bills.length === 1
  return (
    <section className="card narrow-card unscheduled" aria-labelledby="unscheduled">
      <div className="card-head">
        <h2 id="unscheduled" className="label-head">
          Not scheduled yet
        </h2>
        <span className="chip warn">{one ? '1 bill' : `${bills.length} bills`}</span>
      </div>
      <div>
        <div className="headline">{dollars(total)}</div>
        <p className="sub">
          a year · {names(bills)} {one ? 'has' : 'have'} no due month, so {one ? "it isn't" : "they aren't"} in the months below.
        </p>
      </div>
      <div>
        <button type="button" className="btn outline" onClick={onChoose}>
          {one ? 'Choose its month' : 'Choose their months'}
        </button>
      </div>
    </section>
  )
}

/**
 * A round step for the chart's scale, giving about three lines: 1, 2, 2.5 or 5
 * times a power of ten, always whole dollars (at least 1, and 2.5 only from 25 up),
 * so the lines' figures, shown in whole dollars, are exact.
 */
export function niceStep(max: number): number {
  const raw = max / 3
  if (raw <= 1) return 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const factors = power >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10]
  return factors.map((f) => f * power).find((s) => s >= raw)!
}

const whole = (n: number) => Math.round(n).toLocaleString('en-AU')

function ByMonth({ calendar, thisMonth }: { calendar: BillsCalendar; thisMonth: number }) {
  // The month clicked or focused stays chosen; pointing at another shows it only while the pointer is there.
  const [picked, setPicked] = useState(thisMonth)
  const [pointedAt, setPointedAt] = useState<number | null>(null)
  const chosen = pointedAt ?? picked
  const [asTable, setAsTable] = useState(false)
  const totals = calendar.byMonth
  const max = Math.max(...totals)
  const step = max > 0 ? niceStep(max) : 1
  const top = max > 0 ? Math.ceil(max / step) * step : 1
  const lines = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  // Values are labelled on the chosen month and the highest only (the rest are in the readout and the table).
  const highest = totals.indexOf(max) + 1
  const billsIn = (m: number) => calendar.bills.filter((b) => b.months.includes(m))
  const chosenBills = billsIn(chosen)

  return (
    <section className="card wide-row" aria-labelledby="by-month">
      <div className="card-head">
        <div>
          <h2 id="by-month">Bills by month</h2>
          <p className="sub">{money(calendar.scheduled)} scheduled across the year</p>
        </div>
        <button type="button" className="btn outline" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? 'Show as a chart' : 'Show as a table'}
        </button>
      </div>
      {asTable ? (
        <div className="table-scroll">
          <table className="table plain">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Month
                </th>
                <th scope="col" className="left">
                  Bills
                </th>
                <th scope="col" className="right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {totals.map((t, i) => (
                <tr key={i} className={i + 1 === thisMonth ? 'strong' : undefined}>
                  <th scope="row" className="left">
                    {MONTHS[i]}
                    {i + 1 === thisMonth && <span className="chip">this month</span>}
                  </th>
                  <td className="left bills-names">
                    {billsIn(i + 1)
                      .map((b) => b.line.name)
                      .join(', ') || <span className="muted">none</span>}
                  </td>
                  <td className="right">{money(t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="bills-chart">
            <div className="bills-plot" aria-hidden="true">
              {lines.map((v) => (
                <div key={v} className={`bills-grid${v === 0 ? ' base' : ''}`} style={{ bottom: `${(v / top) * 100}%` }}>
                  <span>{whole(v)}</span>
                </div>
              ))}
            </div>
            <div className="bills-months" role="group" aria-label="Bills by month: choose a month to list its bills" onPointerLeave={() => setPointedAt(null)}>
              {totals.map((t, i) => {
                const m = i + 1
                const label = `${MONTHS[i]}${m === thisMonth ? ' (this month)' : ''}: ${money(t)}, ${billsIn(m).length === 1 ? '1 bill' : `${billsIn(m).length} bills`}`
                return (
                  <button
                    key={m}
                    type="button"
                    className="bills-month"
                    aria-pressed={m === picked}
                    aria-label={label}
                    onClick={() => setPicked(m)}
                    onFocus={() => setPicked(m)}
                    onPointerEnter={() => setPointedAt(m)}
                  >
                    <span className="bills-column">
                      {(m === chosen || m === highest) && t > 0 && <span className="bills-value">{whole(t)}</span>}
                      <span className="bills-bar" style={{ height: `${(t / top) * 100}%` }} />
                    </span>
                    <span className={`bills-label${m === thisMonth ? ' now' : ''}`}>{shortMonth(m)}</span>
                    <span className="bills-note">{m === thisMonth ? 'this month' : ' '}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <p className="bills-readout" aria-live="polite">
            <b>
              {MONTHS[chosen - 1]}
              {chosen === thisMonth ? ' (this month)' : ''}: {money(totals[chosen - 1])}
            </b>
            {chosenBills.length === 0 ? ' · no bills due' : ` · ${chosenBills.map((b) => `${b.line.name} ${b.paused ? 'paused' : money(b.each)}`).join(' · ')}`}
          </p>
        </>
      )}
    </section>
  )
}
