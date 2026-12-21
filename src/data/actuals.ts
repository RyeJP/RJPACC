// Budget vs actual (step 8) from the transactions and budget.json: what
// actually happened in a month, the plan it's compared with, and the months
// marked complete (D68). The comparing itself is the engine's
// (src/engine/actuals.ts); this is the part that knows the files.
//
// - A month's actual counts the transactions shown (from tracking start on,
//   D56), in whole cents until the end. Spending counts against its line from
//   any account (a person's view shows their lines and Shared ones); pay,
//   irregular income and Not sorted count by the account's owner, as
//   Tracking's switch shows them; Mortgage is the household's (D40). Not
//   spending never counts (D29).
// - The money order's transfers (step 10) are the household's: ETF
//   contributions and extra repayments are the transactions sorted as them
//   (D73); the reserve top-up is the ledger's cash in that month (D74).
// - A month marked complete is compared with the plan it kept; any other
//   month with the budget as it is now. The planned transfers are the money
//   order as it stood when the month began: the reserve counted from the
//   ledger's entries before it, so recording the month's own top-up doesn't
//   move its plan (D76). A month marked before step 10 kept no transfers: it
//   takes those.
import { compareMonth, inView, monthPlan, runBudget, yearToDate, type Comparison, type LineInfo, type MonthActual, type View } from '../engine'
import type { MonthPlan, PlannedTransfers } from '../engine/types'
import { SHARED } from '../engine/types'
import { addRecord, removeRecord, toInputs } from './budget-file'
import { entryMonth, topUpIn } from './reserve'
import type { BudgetFile, ClosedMonth, Transaction } from './types'

/** YYYY-MM of a date. */
export const monthOf = (date: string): string => date.slice(0, 7)

/** What actually happened in a month (YYYY-MM), in a view, from the transactions shown. */
export function monthActual(list: readonly Transaction[], month: string, b: BudgetFile, view: View): MonthActual {
  const owners = new Map(b.accounts.map((a) => [a.id, a.owner]))
  // An account no longer there counts as Shared (one with transactions can't be removed, D60).
  const seen = (t: Transaction) => inView(owners.get(t.account) ?? SHARED, view)
  let pay = 0
  let irregular = 0
  let mortgage = 0
  let unsorted = 0
  let etf = 0
  let extra = 0
  const lines: Record<string, number> = {}
  for (const t of list) {
    if (monthOf(t.date) !== month) continue
    if (t.kind === 'spending' && t.line !== null) lines[t.line] = (lines[t.line] ?? 0) - t.cents
    else if (t.kind === 'mortgage') mortgage -= t.cents
    else if (t.kind === 'etf') etf -= t.cents
    else if (t.kind === 'extra-repayment') extra -= t.cents
    else if (t.kind === 'income' && seen(t)) pay += t.cents
    else if (t.kind === 'irregular-income' && seen(t)) irregular += t.cents
    else if (t.kind === 'unsorted' && seen(t)) unsorted -= t.cents
  }
  const dollars = (cents: number) => cents / 100
  return {
    pay: dollars(pay),
    irregular: dollars(irregular),
    mortgage: dollars(mortgage),
    unsorted: dollars(unsorted),
    lines: Object.fromEntries(Object.entries(lines).map(([id, c]) => [id, dollars(c)])),
    reserveTopUp: topUpIn(b, month),
    etf: dollars(etf),
    extraRepayment: dollars(extra),
  }
}

/** The month marked complete, if it is. */
export function closedMonth(b: BudgetFile, month: string): ClosedMonth | undefined {
  return b.months.find((m) => m.month === month)
}

/**
 * The tracking plan's money order for a month (YYYY-MM): Summary rows 13 to
 * 16, as Periods D38:D40 read them, from the budget as it is now but the
 * reserve as it stood when the month began (D76). The workbook reads the
 * whole ledger, so its plan for a month drops once that month's top-up is
 * typed in; counting only the entries before the month keeps a month that
 * went to plan on plan. Every Excel comparison still matches (the made-up
 * reserve is short of its target by more than a top-up throughout).
 */
export function transfersFor(b: BudgetFile, month: string): PlannedTransfers {
  const before = { ...b, reserve: b.reserve.filter((e) => entryMonth(e) < month) }
  const flow = runBudget(toInputs(before)).cashFlow[b.settings.trackingPlan]
  return { reserveTopUp: flow.reserveTopUp, etf: flow.etf, extraRepayment: flow.extraRepayment }
}

/** The tracking plan's figures for a month, from the budget as it is now (what a month marked complete keeps). */
function todaysPlan(b: BudgetFile, month: string): MonthPlan {
  return monthPlan(toInputs(b), Object.fromEntries(b.lines.map((l) => [l.id, l.firstDue])), Number(month.slice(5, 7)), transfersFor(b, month))
}

/** Whether a month (YYYY-MM) is before the settlement's month; false until settlement is recorded. */
export function beforeSettlement(b: BudgetFile, month: string): boolean {
  const s = b.purchase.settlement
  return s !== null && month < s.date.slice(0, 7)
}

/**
 * Whether a month (YYYY-MM) has no loan repayment due: the settlement's month
 * and before, since the first repayment is the month after settlement, as the
 * loan schedule's is (D88, D84); false until settlement is recorded.
 */
export function beforeFirstRepayment(b: BudgetFile, month: string): boolean {
  const s = b.purchase.settlement
  return s !== null && month <= s.date.slice(0, 7)
}

/**
 * What a month is compared with: the plan it kept when marked complete (D68),
 * or the budget as it is now. A month marked before step 10 kept no transfers:
 * it's compared with the budget's as they are now (D76).
 *
 * A month before the settlement's month plans no mortgage (D82) and no
 * transfers, the reserve top-up and ETFs included (D83): there was no loan
 * yet, the reserve only opens at settlement, and what was left went toward
 * the purchase. The settlement's own month plans no mortgage either, since
 * the first repayment is the month after (D88), nor an extra repayment; its
 * reserve top-up and ETFs are the money order's, and what wasn't repaid shows
 * as cash left after transfers. Applied here, as the plan is read,
 * so it reaches months marked complete before settlement was recorded (their
 * kept plan stays as it was, and comes back if the settlement is taken away);
 * until settlement is recorded there's no date to go by, so every month plans
 * the loan's repayment.
 */
export function planFor(b: BudgetFile, month: string): MonthPlan {
  const closed = closedMonth(b, month)
  const kept = closed && { plan: closed.plan, pay: closed.pay, mortgage: closed.mortgage, lines: closed.lines, transfers: closed.transfers ?? transfersFor(b, month) }
  const plan = kept || todaysPlan(b, month)
  if (beforeSettlement(b, month)) return { ...plan, mortgage: 0, transfers: { reserveTopUp: 0, etf: 0, extraRepayment: 0 } }
  // The settlement's month: no repayment and no extra repayment, as the schedule's month 1 is the next (D88).
  // The reserve top-up and ETFs stay the money order's; what wasn't repaid shows as cash left after transfers.
  if (beforeFirstRepayment(b, month)) return { ...plan, mortgage: 0, transfers: plan.transfers && { ...plan.transfers, extraRepayment: 0 } }
  return plan
}

/** A month's plan against what happened, in a view. */
export function comparison(b: BudgetFile, list: readonly Transaction[], month: string, view: View): Comparison {
  const current: Record<string, LineInfo> = Object.fromEntries(b.lines.map((l) => [l.id, { name: l.name, group: l.group, owner: l.owner }]))
  return compareMonth(planFor(b, month), monthActual(list, month, b, view), view, current)
}

/** The months of a year marked complete, from tracking start's month on, in order. */
export function closedIn(b: BudgetFile, year: string): string[] {
  const first = monthOf(b.settings.trackingStart)
  return b.months
    .map((m) => m.month)
    .filter((m) => m.startsWith(`${year}-`) && m >= first)
    .sort()
}

/** Year to date (D68): the year's months marked complete, each against its own plan, and each month's comparison. */
export function yearSoFar(b: BudgetFile, list: readonly Transaction[], year: string, view: View): { months: { month: string; comparison: Comparison }[]; total: Comparison } {
  const months = closedIn(b, year).map((month) => ({ month, comparison: comparison(b, list, month, view) }))
  return { months, total: yearToDate(months.map((m) => m.comparison)) }
}

/** Marks a month complete (D68), keeping the plan it's compared with as it is now. Fails if it already is. */
export function closeMonth(b: BudgetFile, month: string, now: string): BudgetFile {
  if (closedMonth(b, month)) throw new Error(`${month} is already marked complete`)
  return addRecord(b, 'months', { month, ...todaysPlan(b, month) }, now)
}

/** Marks a month not complete: it lets go of the plan it kept, and goes on the removed list (D52). Fails if it isn't complete. */
export function reopenMonth(b: BudgetFile, month: string, now: string): BudgetFile {
  const closed = closedMonth(b, month)
  if (!closed) throw new Error(`${month} isn't marked complete`)
  return removeRecord(b, 'months', closed.id, now)
}
