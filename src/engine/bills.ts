// The bills calendar (step 9): the workbook's Bills sheet, from plain figures.
//
// - A bill is a quarterly or annual line; every other frequency is left out,
//   as Bills column D gives it 0.
// - Each time it's paid: the tracking plan's amount (Bills D: the override if
//   set, else Normal; 0 when paused in that plan, D72). A paused bill keeps
//   its months, so the screen can show them, and adds 0 to each.
// - Its months: from its first due month, by step 8's rule (dueInMonth, D67),
//   the sheet's MOD(month − first due, 3 or 12) = 0, so the calendar and
//   budget vs actual can't drift apart. No first due month: in no month, and
//   its year's value counts as unscheduled (Bills D47).
// - Each month's total is Bills row 46; the year's scheduled total, those
//   added up; unscheduled, the year's value of the bills with no month.
// Figures aren't rounded (D42).
import { dueInMonth } from './actuals'
import { inView, planAmount, sum, type View } from './budget'
import { TIMES_A_YEAR } from './frequency'
import type { BudgetLine, Plan } from './types'

/** A line with its first due month (1 to 12), or null if it has none. */
export type DatedLine = BudgetLine & { firstDue: number | null }

export type BillFrequency = 'quarterly' | 'annual'

export interface Bill {
  line: DatedLine
  frequency: BillFrequency
  /** The first due month, 1 to 12; null if not set (unscheduled). */
  firstDue: number | null
  /** Paid each time, in the tracking plan (Bills D); 0 when paused in it. */
  each: number
  /** Paused in the tracking plan: its Frugal or Emergency override is 0 (a Normal amount of 0 isn't a pause). */
  paused: boolean
  /** The months it falls in, 1 to 12, in order; empty when unscheduled. */
  months: number[]
  /** Its value a year: each time × 4 or × 1. */
  perYear: number
}

export interface BillsCalendar {
  plan: Plan
  /** Each bill in the view, by first due month then name; those without one last. */
  bills: Bill[]
  /** Each month's total, January first (Bills row 46). */
  byMonth: number[]
  /** The year's scheduled total. */
  scheduled: number
  /** The year's value still unscheduled (Bills D47), and which bills it is: those with something to pay (a $0 bill adds nothing). */
  unscheduled: { total: number; bills: Bill[] }
}

const MONTH_NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1)

const billFrequency = (l: BudgetLine): BillFrequency | null => (l.frequency === 'quarterly' || l.frequency === 'annual' ? l.frequency : null)

/** The tracking plan's bills calendar for the lines a view shows. */
export function billsCalendar(lines: readonly DatedLine[], plan: Plan, view: View = 'household'): BillsCalendar {
  const bills: Bill[] = []
  for (const line of lines) {
    const frequency = billFrequency(line)
    if (!frequency || !inView(line.owner, view)) continue
    const each = planAmount(line, plan)
    const firstDue = line.firstDue
    const months = firstDue === null ? [] : MONTH_NUMBERS.filter((m) => dueInMonth(frequency, firstDue, m))
    const paused = plan !== 'normal' && line[plan] === 0
    bills.push({ line, frequency, firstDue, each, paused, months, perYear: each * TIMES_A_YEAR[frequency] })
  }
  bills.sort(
    (a, b) =>
      (a.firstDue ?? 13) - (b.firstDue ?? 13) ||
      a.line.name.localeCompare(b.line.name, undefined, { sensitivity: 'base' }) ||
      a.line.id.localeCompare(b.line.id),
  )
  const byMonth = MONTH_NUMBERS.map((m) => sum(bills.map((b) => (b.months.includes(m) ? b.each : 0))))
  const unscheduled = bills.filter((b) => b.firstDue === null && b.each !== 0)
  return {
    plan,
    bills,
    byMonth,
    scheduled: sum(byMonth),
    unscheduled: { total: sum(unscheduled.map((b) => b.perYear)), bills: unscheduled },
  }
}

/**
 * The bills due in a month (1 to 12) and in the next (December's next is
 * January), each month's in the calendar's order (D71). A bill with nothing
 * to pay in the plan (paused, or $0) isn't due.
 */
export function dueSoon(calendar: BillsCalendar, month: number): { month: number; bill: Bill }[] {
  const next = (month % 12) + 1
  return [month, next].flatMap((m) => calendar.bills.filter((b) => b.each !== 0 && b.months.includes(m)).map((bill) => ({ month: m, bill })))
}
