// Budget vs actual (step 8), as the canvas's Tracking board draws it: a card
// under the transactions, "Budget vs actual · March", each line's plan and
// actual with a bar and the difference in words ("137.90 under", "51.40
// over"; for money in, "more" or "less"), so colour is never the only sign.
//
// A switch shows the month on screen or the year to date: the year's months
// marked complete, each against the plan it kept (D68). "Mark March complete"
// asks once if any of the month is still Not sorted; "Mark not complete" asks
// once too, since the month then lets go of its plan.
//
// The rows are the workbook's Actuals sheet's (src/engine/actuals.ts). Pay
// and the mortgage always show; irregular income and Not sorted only when
// there's some; a budget line with nothing planned and nothing spent is left
// out, and counted in a note. The card covers every account in the view: a
// budget line isn't an account's.
//
// In the household's view, the money order's rows follow Left before
// transfers (step 10, D69): the reserve top-up (the ledger's cash in that
// month, D74), the ETF contribution and extra repayment when there's some
// (transactions sorted as them, D73), then Cash left after transfers.
import { useState } from 'react'
import { closedIn, closedMonth, comparison, monthOf, yearSoFar } from '../data/actuals'
import type { BudgetFile, Transaction } from '../data/types'
import { inView, type ActualRow, type Comparison, type View } from '../engine'
import { SHARED, type Plan } from '../engine/types'
import { Dialog } from './Dialog'
import { money } from './money'
import { Switch } from './Switch'
import { KIND_NAMES, MONTHS, PLAN_NAMES } from './words'

export interface BudgetVsActualProps {
  budget: BudgetFile
  /** The transactions shown (from tracking start on). */
  list: readonly Transaction[]
  /** The month on screen, YYYY-MM. */
  month: string
  today: string
  view: View
  /** The account Tracking's switch shows, when it shows only one: the card still covers them all. */
  oneAccount?: string | null
  onClose: (month: string) => void
  onReopen: (month: string) => void
}

type Mode = 'month' | 'year'

const PLAN_CLASS: Record<Plan, string> = { normal: 'plan-n', frugal: 'plan-f', emergency: 'plan-e' }
const nothing = (n: number) => Math.abs(n) < 0.005
const monthWord = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]

export function BudgetVsActual({ budget, list, month, today, view, oneAccount = null, onClose, onReopen }: BudgetVsActualProps) {
  const [mode, setMode] = useState<Mode>('month')
  const [asking, setAsking] = useState<'close' | 'reopen' | null>(null)
  const name = monthWord(month)
  const year = month.slice(0, 4)
  const closed = closedMonth(budget, month)
  // Not sorted in the month: every account's for marking it complete (the household's), the view's for its figures.
  const owners = new Map(budget.accounts.map((a) => [a.id, a.owner]))
  const notSorted = list.filter((t) => t.kind === 'unsorted' && monthOf(t.date) === month)
  const unsorted = notSorted.length
  const unsortedShown = notSorted.filter((t) => inView(owners.get(t.account) ?? SHARED, view)).length
  const canClose = month <= monthOf(today)

  const ytd = mode === 'year' ? yearSoFar(budget, list, year, view) : null
  const shown: Comparison = ytd ? ytd.total : comparison(budget, list, month, view)
  const months = ytd ? ytd.months : []
  const closedMonths = closedIn(budget, year)
  const plans = [...new Set(months.map((m) => budget.months.find((c) => c.month === m.month)!.plan))]

  const always = (r: ActualRow) => r.kind === 'pay' || r.kind === 'mortgage'
  const empty = (r: ActualRow) => nothing(r.plan) && nothing(r.actual)
  const rows = shown.rows.filter((r) => always(r) || !empty(r))
  const transfers = shown.transfers.filter((r) => r.kind === 'reserve' || !empty(r))
  const hidden = shown.rows.filter((r) => (r.kind === 'living' || r.kind === 'home' || r.kind === 'subscriptions') && empty(r)).length
  const totalName = view === 'household' ? 'Left before transfers' : 'Income less spending'

  const close = () => (unsorted > 0 ? setAsking('close') : onClose(month))

  return (
    <section className="card wide-row" aria-labelledby="vs-actual">
      <div className="card-head">
        <div>
          <h2 id="vs-actual">Budget vs actual · {mode === 'month' ? name : `${year} so far`}</h2>
          <p className="sub">
            {mode === 'month' ? (
              <>
                {closed ? 'Complete · against the ' : 'Against the '}
                <PlanName plan={closed?.plan ?? budget.settings.trackingPlan} /> plan{closed ? ' as it was then' : ''}
              </>
            ) : closedMonths.length === 0 ? (
              `No month of ${year} is complete yet`
            ) : (
              <>
                {span(closedMonths)} complete ({closedMonths.length} {closedMonths.length === 1 ? 'month' : 'months'}) · against{' '}
                {plans.length === 1 ? (
                  <>
                    the <PlanName plan={plans[0]} /> plan
                  </>
                ) : (
                  "each month's own plan"
                )}
              </>
            )}
          </p>
        </div>
        <div className="buttons">
          <Switch
            label="Budget vs actual for"
            choices={[
              { value: 'month', label: name },
              { value: 'year', label: 'Year to date' },
            ]}
            value={mode}
            onChange={setMode}
            soft
          />
          {mode === 'month' &&
            (closed ? (
              <button type="button" className="btn outline" onClick={() => setAsking('reopen')}>
                Mark {name} not complete
              </button>
            ) : (
              <button type="button" className="btn outline" onClick={close} disabled={!canClose}>
                Mark {name} complete
              </button>
            ))}
        </div>
      </div>

      {mode === 'year' && closedMonths.length === 0 ? (
        <p className="sub">Mark a month complete once its transactions are in and sorted, and it counts here, as the spreadsheet's closed months do.</p>
      ) : (
        <div className="table-scroll">
          <table className="table plain">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Line
                </th>
                <th scope="col" className="right">
                  Plan
                </th>
                <th scope="col" className="right">
                  Actual
                </th>
                <th scope="col" className="left">
                  Difference
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </tbody>
            {shown.cashLeft ? (
              <>
                <tbody className="after-total">
                  <Row r={shown.total} name={totalName} strong />
                  {transfers.map((r) => (
                    <Row key={r.key} r={r} />
                  ))}
                </tbody>
                <tfoot>
                  <Row r={shown.cashLeft} />
                </tfoot>
              </>
            ) : (
              <tfoot>
                <Row r={shown.total} name={totalName} />
              </tfoot>
            )}
          </table>
        </div>
      )}

      {mode === 'year' && months.length > 0 && (
        <p className="sub">
          {totalName}, month by month against plan:{' '}
          {months.map((m, i) => (
            <span key={m.month}>
              {i > 0 && ' · '}
              {monthWord(m.month)} {differenceWords(m.comparison.total)}
            </span>
          ))}
        </p>
      )}
      {mode === 'year' && months.length > 0 && view === 'household' && (
        <p className="sub">
          Cash left after transfers, month by month against plan:{' '}
          {months.map((m, i) => (
            <span key={m.month}>
              {i > 0 && ' · '}
              {monthWord(m.month)} {m.comparison.cashLeft ? differenceWords(m.comparison.cashLeft) : ''}
            </span>
          ))}
        </p>
      )}
      {hidden > 0 && (
        <p className="sub">
          {hidden} {hidden === 1 ? 'line' : 'lines'} with nothing planned or spent {mode === 'month' ? `in ${name}` : 'so far'} not shown.
        </p>
      )}
      {mode === 'month' && unsortedShown > 0 && (
        <p className="sub">
          {unsortedShown} Not sorted in {name}: {unsortedShown === 1 ? 'it counts' : 'they count'} as spending until sorted.
        </p>
      )}
      {oneAccount && <p className="sub">Budget vs actual covers every account{view === 'household' ? '' : ' in this view'}, not only {oneAccount}: a budget line isn't one account's.</p>}
      {view !== 'household' && <p className="sub">The mortgage and the money order's transfers are the household's, so they aren't in a person's figures.</p>}

      {asking === 'close' && (
        <Dialog
          title={`Mark ${name} complete`}
          onClose={() => setAsking(null)}
          foot={
            <>
              <span />
              <div className="buttons">
                <button type="button" className="btn outline" autoFocus onClick={() => setAsking(null)}>
                  Sort them first
                </button>
                <button
                  type="button"
                  className="btn main"
                  onClick={() => {
                    onClose(month)
                    setAsking(null)
                  }}
                >
                  Mark complete
                </button>
              </div>
            </>
          }
        >
          <p>
            {unsorted} {unsorted === 1 ? 'transaction' : 'transactions'} in {name} {unsorted === 1 ? 'is' : 'are'} still Not sorted, and{' '}
            {unsorted === 1 ? 'counts' : 'count'} as spending in its figures. Mark {name} complete anyway? Sorting {unsorted === 1 ? 'it' : 'them'} later still
            changes {name}'s actual figures; its plan stays as it is now.
          </p>
        </Dialog>
      )}
      {asking === 'reopen' && (
        <Dialog
          title={`Mark ${name} not complete`}
          onClose={() => setAsking(null)}
          foot={
            <>
              <span />
              <div className="buttons">
                <button type="button" className="btn outline" autoFocus onClick={() => setAsking(null)}>
                  Keep it complete
                </button>
                <button
                  type="button"
                  className="btn main"
                  onClick={() => {
                    onReopen(month)
                    setAsking(null)
                  }}
                >
                  Mark not complete
                </button>
              </div>
            </>
          }
        >
          <p>
            {name} stops counting in the year to date, and lets go of the plan it kept: it's compared with the budget as it is now until it's marked complete
            again.
          </p>
        </Dialog>
      )}
    </section>
  )
}

function PlanName({ plan }: { plan: Plan }) {
  return <span className={`plan-name ${PLAN_CLASS[plan]}`}>{PLAN_NAMES[plan]}</span>
}

/** "January to April" when the months run on, else "January, March and April"; or one month's name. */
export function span(months: string[]): string {
  const names = months.map(monthWord)
  if (names.length === 1) return names[0]
  const runOn = months.every((m, i) => i === 0 || Number(m.slice(5, 7)) === Number(months[i - 1].slice(5, 7)) + 1)
  return runOn ? `${names[0]} to ${names.at(-1)}` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** One row: its name, plan, actual, and the difference; `strong` for Left before transfers above the transfers. */
function Row({ r, name, strong = false }: { r: ActualRow; name?: string; strong?: boolean }) {
  return (
    <tr className={strong ? 'strong' : undefined}>
      <th scope="row" className="left">
        {name ?? rowName(r)}
      </th>
      <td className="right">{money(r.plan)}</td>
      <td className="right">{money(r.actual)}</td>
      <td className="left">
        <Difference r={r} />
      </td>
    </tr>
  )
}

/** A row's name: the line's, or what the row is. */
function rowName(r: ActualRow): string {
  switch (r.kind) {
    case 'reserve':
      return 'Emergency reserve top-up'
    case 'etf':
      return KIND_NAMES.etf
    case 'extra':
      return KIND_NAMES['extra-repayment']
    case 'cash-left':
      return 'Cash left after transfers'
    case 'pay':
      return KIND_NAMES.income
    case 'irregular':
      return KIND_NAMES['irregular-income']
    case 'mortgage':
      return KIND_NAMES.mortgage
    case 'subscriptions':
      return 'Subscriptions'
    case 'unsorted':
      return KIND_NAMES.unsorted
    default:
      return r.name
  }
}

/** "137.90 under", "51.40 over", "12.00 more", "3.10 less", or "on plan". */
export function differenceWords(r: Pick<ActualRow, 'ahead' | 'moneyIn'>): string {
  if (nothing(r.ahead)) return 'on plan'
  const word = r.moneyIn ? (r.ahead > 0 ? 'more' : 'less') : r.ahead > 0 ? 'under' : 'over'
  return `${money(Math.abs(r.ahead))} ${word}`
}

/** The board's bar (actual against plan, full once over it) and the difference in words, in the colour for under or over plan. */
function Difference({ r }: { r: ActualRow }) {
  const good = r.ahead > -0.005
  const filled = r.plan > 0.004 ? Math.min(Math.max(r.actual / r.plan, 0), 1) : r.actual > 0.004 ? 1 : 0
  return (
    <div className="difference">
      <div className="bar" aria-hidden="true">
        <div className={`bar-fill ${good ? 'good' : 'bad'}`} style={{ width: `${Math.round(filled * 100)}%` }} />
      </div>
      <span className={good ? 'good-text' : 'bad-text'}>{differenceWords(r)}</span>
    </div>
  )
}
