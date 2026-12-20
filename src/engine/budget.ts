// The budget: each line's amount per plan, and the totals per group, plan and
// owner (workbook Spending and Subscriptions sheets; design §2, §3; D30, D40).
import { annual, monthly } from './frequency'
import { GROUPS, SHARED, type BudgetLine, type Group, type Income, type Owner, type PerPlan, type Plan } from './types'

/** A line's amount per bill in a plan: a blank override follows Normal; zero pauses the cost (Spending G5). */
export function planAmount(line: BudgetLine, plan: Plan): number {
  if (plan === 'normal') return line.normal
  return line[plan] ?? line.normal
}

/** A line's monthly average in each plan (Spending F5:H5). */
export function lineMonthly(line: BudgetLine): PerPlan {
  return perPlan((plan) => monthly(planAmount(line, plan), line.frequency))
}

/** A line's yearly total in each plan (Subscriptions F5, H5, I5). */
export function lineAnnual(line: BudgetLine): PerPlan {
  return perPlan((plan) => annual(planAmount(line, plan), line.frequency))
}

/** A figure worked out for each plan. */
export function perPlan<T>(f: (plan: Plan) => T): PerPlan<T> {
  return { normal: f('normal'), frugal: f('frugal'), emergency: f('emergency') }
}

export interface Subscriptions {
  /** All services' yearly totals per plan (Subscriptions B19:D19). */
  annual: PerPlan
  /** The same as a monthly average: the Subscriptions line in Spending (Spending C20:E20, F20:H20). */
  monthly: PerPlan
  /** What Frugal saves over Normal in a year (Subscriptions G19). */
  frugalSaving: number
}

/** The subscriptions group: yearly totals, then ÷ 12, as the workbook adds them. */
export function subscriptions(lines: BudgetLine[]): Subscriptions {
  const services = lines.filter((l) => l.group === 'subscriptions').map(lineAnnual)
  const yearly = perPlan((plan) => sum(services.map((s) => s[plan])))
  return {
    annual: yearly,
    monthly: perPlan((plan) => yearly[plan] / 12),
    frugalSaving: yearly.normal - yearly.frugal,
  }
}

/** Monthly totals per group and plan. */
export type GroupTotals = Record<Group, PerPlan>

/**
 * Monthly totals per group and plan for a set of lines. Living and home add
 * each line's monthly figure (Spending F34, F35); subscriptions add yearly
 * totals and divide by 12 (Spending F20).
 */
export function groupTotals(lines: BudgetLine[]): GroupTotals {
  const of = (group: Group): PerPlan => {
    if (group === 'subscriptions') return subscriptions(lines).monthly
    const monthlies = lines.filter((l) => l.group === group).map(lineMonthly)
    return perPlan((plan) => sum(monthlies.map((m) => m[plan])))
  }
  return Object.fromEntries(GROUPS.map((g) => [g, of(g)])) as GroupTotals
}

/** A person's net pay as a monthly average (design §3). */
export function incomeMonthly(income: Income): number {
  return monthly(income.amount, income.frequency)
}

/** The household's view, or one person's: that person's lines and income plus Shared ones (D30). */
export type View = 'household' | { person: string }

/** Whether something owned by `owner` shows in a view. */
export function inView(owner: Owner, view: View): boolean {
  return view === 'household' || owner === SHARED || owner === view.person
}

/** What a view shows: income and spending totals. The cash flow and money order are the household's only (D40). */
export interface ViewTotals {
  /** Monthly net pay. */
  income: number
  /** Monthly spending per group and plan. */
  groups: GroupTotals
  /** Monthly spending per plan, all groups together (without the mortgage). */
  spending: PerPlan
}

export function viewTotals(lines: BudgetLine[], incomes: Income[], view: View): ViewTotals {
  const groups = groupTotals(lines.filter((l) => inView(l.owner, view)))
  return {
    income: sum(incomes.filter((i) => inView(i.owner, view)).map(incomeMonthly)),
    groups,
    spending: perPlan((plan) => sum(GROUPS.map((g) => groups[g][plan]))),
  }
}

export function sum(values: number[]): number {
  let total = 0
  for (const v of values) total += v
  return total
}
