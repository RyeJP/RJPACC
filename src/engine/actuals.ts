// Budget vs actual (step 8): the workbook's Actuals sheet, from plain figures.
// The transactions are the data layer's (src/data/actuals.ts); here are only
// the plan for a month, and the plan against what actually happened.
//
// - The plan is the tracking plan's. A line's month is its monthly average
//   (Periods D7, as Actuals B7 reads it), except a quarterly or annual bill with
//   a first due month: in full in its due months, 0 in the others (D67). Pay is
//   its monthly average; the mortgage is Purchase's repayment (Actuals B5, B6).
// - Rows as the Actuals sheet's 5 to 37: pay, irregular income (never planned,
//   D26), the mortgage (the household's only, D40), each living line, the
//   subscriptions together (row 22), each home line, Not sorted (as "Unplanned
//   costs", row 36: plan 0, counted as spending), then Left before transfers
//   (row 37). The money order's rows (38 to 43) come in step 10 (D69).
// - Ahead, as Actuals D: positive is good on every row. Spending: plan less
//   actual; money in and Left before transfers: actual less plan.
// - Year to date adds up the months marked complete (D68), each against the
//   plan it was compared with: Actuals C and D, summed month by month.
import { incomeMonthly, inView, planAmount, sum, type View } from './budget'
import { monthly } from './frequency'
import { purchase } from './purchase'
import { SHARED, type BudgetInputs, type BudgetLine, type Group, type MonthPlan, type Plan, type PlannedLine } from './types'

/**
 * A line's plan in one month (1 to 12) of the plan given (D67). A quarterly
 * bill from its first due month falls every three months from it, whichever
 * month that is; an annual one in that month. Without a first due month, and
 * for every other frequency, the monthly average.
 */
export function lineInMonth(line: BudgetLine, plan: Plan, month: number, firstDue: number | null): number {
  const amount = planAmount(line, plan)
  if (firstDue === null || (line.frequency !== 'quarterly' && line.frequency !== 'annual')) return monthly(amount, line.frequency)
  return dueInMonth(line.frequency, firstDue, month) ? amount : 0
}

/**
 * Whether a quarterly or annual bill falls in a month (1 to 12), from its
 * first due month: annual in that month; quarterly every three months from
 * it, whichever month that is (Bills E5: MOD(month − first due, 3 or 12) = 0).
 * Budget vs actual (D67) and the bills calendar (step 9) both use it.
 */
export function dueInMonth(frequency: 'quarterly' | 'annual', firstDue: number, month: number): boolean {
  return frequency === 'annual' ? month === firstDue : (month - firstDue + 12) % 3 === 0
}

/** The tracking plan's figures for a month (1 to 12) of the budget as it is; `firstDue` by line ID. */
export function monthPlan(inputs: BudgetInputs, firstDue: Readonly<Record<string, number | null>>, month: number): MonthPlan {
  const plan = inputs.settings.trackingPlan
  return {
    plan,
    pay: Object.fromEntries(inputs.incomes.map((i) => [i.id, { owner: i.owner, amount: incomeMonthly(i) }])),
    mortgage: purchase(inputs.purchase, inputs.settings.maxPrice).repayment,
    lines: Object.fromEntries(
      inputs.lines.map((l) => [l.id, { name: l.name, group: l.group, owner: l.owner, amount: lineInMonth(l, plan, month, firstDue[l.id] ?? null) }]),
    ),
  }
}

/** What actually happened in a month, in dollars, for one view (src/data/actuals.ts works it out from the transactions). */
export interface MonthActual {
  /** Pay received. */
  pay: number
  irregular: number
  /** Repayments sorted as Mortgage (D66). */
  mortgage: number
  /** Not sorted, as money out (a credit counts against it). */
  unsorted: number
  /** Spent on each line, by its ID: money out less refunds. */
  lines: Record<string, number>
}

export type RowKind = 'pay' | 'irregular' | 'mortgage' | 'living' | 'subscriptions' | 'home' | 'unsorted' | 'total'

/** One row of budget vs actual. */
export interface ActualRow {
  /** "pay", "irregular", "mortgage", "subscriptions", "unsorted", "total", or a line's ID. */
  key: string
  kind: RowKind
  /** A line's name; empty for the other rows (the screens name them). */
  name: string
  /** Money in (pay, irregular income, the total), where more is good; otherwise money out. */
  moneyIn: boolean
  plan: number
  actual: number
  /** Positive is good: under plan for money out, over plan for money in (Actuals D). */
  ahead: number
}

export interface Comparison {
  /** In the Actuals sheet's order (ORDER below). */
  rows: ActualRow[]
  /** Left before transfers (household), or income less spending (a person's view, without the mortgage). */
  total: ActualRow
}

const ORDER: RowKind[] = ['pay', 'irregular', 'mortgage', 'living', 'subscriptions', 'home', 'unsorted']

function row(key: string, kind: RowKind, name: string, plan: number, actual: number): ActualRow {
  const moneyIn = kind === 'pay' || kind === 'irregular' || kind === 'total'
  return { key, kind, name, moneyIn, plan, actual, ahead: moneyIn ? actual - plan : plan - actual }
}

/** A line's name, group and owner, for a line spent on that a month's plan doesn't have (added since it was marked complete). */
export type LineInfo = Omit<PlannedLine, 'amount'>

/** A line that's no longer in the budget, as budget vs actual names it. */
export const GONE_LINE: LineInfo = { name: 'A removed line', group: 'living', owner: SHARED }

/**
 * A month's plan against what actually happened, in a view (D30): a person's
 * view has their own lines and Shared ones, the pay planned for them, and no
 * mortgage (the household's, D40). `actual` is already for the view (its pay,
 * irregular income and Not sorted by account; its lines' spending from any
 * account). `current` names lines spent on that the plan doesn't have.
 */
export function compareMonth(plan: MonthPlan, actual: MonthActual, view: View, current: Readonly<Record<string, LineInfo>> = {}): Comparison {
  const rows: ActualRow[] = [
    row('pay', 'pay', '', sum(Object.values(plan.pay).filter((p) => inView(p.owner, view)).map((p) => p.amount)), actual.pay),
    row('irregular', 'irregular', '', 0, actual.irregular),
  ]
  if (view === 'household') rows.push(row('mortgage', 'mortgage', '', plan.mortgage, actual.mortgage))

  const ids = [...Object.keys(plan.lines), ...Object.keys(actual.lines).filter((id) => !(id in plan.lines))]
  const info = (id: string): LineInfo => plan.lines[id] ?? current[id] ?? GONE_LINE
  const shown = ids.filter((id) => inView(info(id).owner, view))
  const planned = (id: string) => plan.lines[id]?.amount ?? 0
  const spent = (id: string) => actual.lines[id] ?? 0
  for (const group of ['living', 'home'] as Group[]) {
    for (const id of shown.filter((i) => info(i).group === group)) rows.push(row(id, group, info(id).name, planned(id), spent(id)))
  }
  const subs = shown.filter((id) => info(id).group === 'subscriptions')
  rows.push(row('subscriptions', 'subscriptions', '', sum(subs.map(planned)), sum(subs.map(spent))))
  rows.push(row('unsorted', 'unsorted', '', 0, actual.unsorted))

  return finish(rows)
}

/** The rows in order, with the total: money in less money out, planned and actual. */
function finish(rows: ActualRow[]): Comparison {
  const ordered = ORDER.flatMap((kind) => rows.filter((r) => r.kind === kind))
  const net = (pick: (r: ActualRow) => number) => sum(ordered.map((r) => (r.moneyIn ? pick(r) : -pick(r))))
  return { rows: ordered, total: row('total', 'total', '', net((r) => r.plan), net((r) => r.actual)) }
}

/**
 * Year to date (Actuals C and D): the months marked complete added up, row by
 * row, each month against its own plan. A line in only some of them is there
 * with what it had.
 */
export function yearToDate(months: readonly Comparison[]): Comparison {
  const byKey = new Map<string, ActualRow>()
  for (const m of months) {
    for (const r of m.rows) {
      const had = byKey.get(r.key)
      byKey.set(r.key, had ? { ...had, plan: had.plan + r.plan, actual: had.actual + r.actual, ahead: had.ahead + r.ahead } : { ...r })
    }
  }
  const rows = [...byKey.values()]
  const total = months.reduce(
    (t, m) => ({ ...t, plan: t.plan + m.total.plan, actual: t.actual + m.total.actual, ahead: t.ahead + m.total.ahead }),
    row('total', 'total', '', 0, 0),
  )
  return { rows: ORDER.flatMap((kind) => rows.filter((r) => r.kind === kind)), total }
}
