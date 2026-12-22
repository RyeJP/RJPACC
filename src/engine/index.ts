// The engine: every figure of the budget, cash flow and money order from the
// budget's inputs, in one call (design §1). Figures are never rounded here:
// they're worked out in the workbook's own order so they match Excel's to a
// fraction of a cent, and the screens round them for display
// (05-explainers, "Why the engine doesn't round"; D42).
import { groupTotals, incomeMonthly, lineAnnual, lineMonthly, perPlan, subscriptions, sum, viewTotals, type GroupTotals, type Subscriptions, type ViewTotals } from './budget'
import { cashFlow, etfAfterTarget, expenses, investmentCheck, type CashFlow, type Expenses, type InvestmentCheck } from './cashflow'
import { periods, type Periods } from './frequency'
import { loanSchedule, type LoanSchedule } from './loan'
import { netWorthFigures, type NetWorthFigures } from './networth'
import { loanInUse, purchase, type Loan, type Purchase } from './purchase'
import { monthsToTarget, reservePosition, type ReservePosition } from './reserve'
import { SHARED, type BudgetInputs, type BudgetLine, type PerPlan, type Plan } from './types'

export * from './types'
export { periods, type Periods } from './frequency'
export { planAmount, inView, type View, type ViewTotals } from './budget'
export { loanInUse, pmt, purchase, type Loan, type Purchase } from './purchase'
export { billsCalendar, dueSoon, type Bill, type BillFrequency, type BillsCalendar, type DatedLine } from './bills'
export {
  compareMonth,
  dueInMonth,
  GONE_LINE,
  lineInMonth,
  monthPlan,
  TRANSFER_KINDS,
  yearToDate,
  type ActualRow,
  type Comparison,
  type LineInfo,
  type MonthActual,
  type RowKind,
  type TransferKind,
} from './actuals'
export { ledgerOrder, monthsToTarget } from './reserve'
export {
  addMonth,
  firstScheduleMonth,
  loanSchedule,
  monthsBetween,
  SCHEDULE_MONTHS,
  scheduledToday,
  scheduleMonth,
  scheduleMonthNumber,
  type LoanSchedule,
  type RedrawResults,
  type ScheduleRow,
  type ScheduleStart,
} from './loan'
export {
  levyTable,
  monthsUntil,
  rateBase,
  rateTable,
  whatIfFigures,
  type CashKeptRow,
  type LevyFigures,
  type LevyRow,
  type RateBase,
  type RateRow,
  type WhatIfFigures,
} from './whatifs'
export {
  equity,
  missingBalances,
  monthEndDay,
  netWorth,
  netWorthFigures,
  scheduledAtMonthEnd,
  settlementBalances,
  type NetWorthFigures,
  type NetWorthRow,
} from './networth'
export {
  etfOrLoan,
  comparisonMonths,
  etfsStart,
  fv,
  investingFigures,
  loanStart,
  monthlyReturn,
  monthOf,
  periodEnds,
  projections,
  PROJECTION_YEARS,
  type EtfOrLoan,
  type ComparisonMonth,
  type ComparisonRow,
  type EtfsStart,
  type InvestingFigures,
  type LoanStart,
  type Position,
  type ProjectionRow,
} from './investing'
export {
  ageIn,
  superProjection,
  todaysDollars,
  type SuperFirstMonth,
  type SuperMonth,
  type SuperProjection,
  type SuperStart,
  type SuperYearRow,
} from './superannuation'
export {
  interestSavedThrough,
  monthlySaving,
  offsetResults,
  offsetRows,
  offsetSchedule,
  type OffsetResults,
  type OffsetRow,
  type OffsetSchedule,
} from './offset'
export type { InvestmentCheck } from './cashflow'
export type { FundingStatus } from './purchase'

export interface LineFigures {
  line: BudgetLine
  /** Monthly average per plan (Spending F:H; for a subscription, its share of the Subscriptions line). */
  monthly: PerPlan
}

export interface SubscriptionFigures {
  line: BudgetLine
  /** Yearly total per plan (Subscriptions F, H, I). */
  annual: PerPlan
  /** What Frugal saves over Normal in a year (Subscriptions G). */
  frugalSaving: number
}

export interface Reserve extends ReservePosition {
  /** Each plan's monthly top-up (Reserve row 15, the same as Summary row 13). */
  topUp: PerPlan
  /** Months to reach the target at each plan's top-up (row 16). */
  monthsToTarget: PerPlan<number | 'Paused'>
  /** ETFs a month once the reserve is full (row 17; Summary row 21). */
  etfAfterTarget: PerPlan
}

/** The Periods sheet: the tracking plan's figures four ways. */
export interface PeriodsTable {
  plan: Plan
  pay: Periods
  mortgage: Periods
  /** Each living and home line, in order. */
  lines: { line: BudgetLine; periods: Periods }[]
  /** The subscriptions together, as the workbook's one Subscriptions line. */
  subscriptions: Periods
  leftBeforeTransfers: Periods
  reserveTopUp: Periods
  etf: Periods
  extraRepayment: Periods
  cashLeft: Periods
}

export interface BudgetFigures {
  /** Every line's monthly figures, in order. */
  lines: LineFigures[]
  /** The subscriptions, each and together (the Subscriptions sheet). */
  subscriptionLines: SubscriptionFigures[]
  subscriptions: Subscriptions
  /** The household's monthly totals per group and plan. */
  groups: GroupTotals
  /** The Purchase sheet's figures, from the estimates: the Purchase page's, settled or not. */
  purchase: Purchase
  /** The loan counted with: the settlement's figures once it has happened, the estimates before (step 11, D18). */
  loan: Loan
  /** The loan schedule and its redraw what-if (the Schedule and Redraw sheets; step 12), from the loan in use. */
  schedule: LoanSchedule
  /** The NetWorth sheet (step 14): the settlement row and the month-ends, with their equity and net worth. */
  netWorth: NetWorthFigures
  /** Each plan's monthly expenses: living (subscriptions included), mortgage, home, total. */
  expenses: PerPlan<Expenses>
  reserve: Reserve
  investmentCheck: InvestmentCheck
  /** The Summary sheet's cash flow and money order, per plan (the household's). */
  cashFlow: PerPlan<CashFlow>
  periods: PeriodsTable
  /** Income and spending totals for the household and for each person, by their ID (D30, D40). */
  views: { household: ViewTotals; people: Record<string, ViewTotals> }
}

export function runBudget(inputs: BudgetInputs): BudgetFigures {
  const { lines, settings } = inputs
  // "shared" marks what belongs to everyone, so it can't also be someone's ID.
  if (inputs.people.some((p) => p.id === SHARED)) throw new Error(`A person's ID can't be "${SHARED}"`)
  const groups = groupTotals(lines)
  const subs = subscriptions(lines)
  const estimate = purchase(inputs.purchase, settings.maxPrice)
  // The settlement's figures once it has happened, the estimates before (D18).
  const loan = loanInUse(inputs, estimate)
  const funded = loan.funded
  const pay = sum(inputs.incomes.map(incomeMonthly))

  const planExpenses = perPlan((plan) =>
    expenses(groups.living[plan] + groups.subscriptions[plan], loan.repayment, groups.home[plan]),
  )
  const position = reservePosition(
    loan.cashKept,
    inputs.reserve,
    settings.reserveMonths,
    planExpenses.emergency.total,
  )
  const check = investmentCheck(funded, position.remaining)
  const flows = perPlan((plan) => cashFlow(plan, pay, planExpenses[plan], settings, funded, position.remaining, check))

  const reserve: Reserve = {
    ...position,
    topUp: perPlan((plan) => flows[plan].reserveTopUp),
    monthsToTarget: perPlan((plan) => monthsToTarget(position.remaining, flows[plan].reserveTopUp)),
    etfAfterTarget: perPlan((plan) => etfAfterTarget(plan, flows[plan], settings, funded)),
  }

  const lineFigures = lines.map((line) => ({ line, monthly: lineMonthly(line) }))
  const tracked = settings.trackingPlan
  const flow = flows[tracked]

  return {
    lines: lineFigures,
    subscriptionLines: lines
      .filter((l) => l.group === 'subscriptions')
      .map((line) => {
        const annual = lineAnnual(line)
        return { line, annual, frugalSaving: annual.normal - annual.frugal }
      }),
    subscriptions: subs,
    groups,
    purchase: estimate,
    loan,
    schedule: loanSchedule(inputs.loanWhatIf, loan, inputs.purchase.termYears),
    netWorth: netWorthFigures(inputs.netWorth, loan, inputs.purchase.price),
    expenses: planExpenses,
    reserve,
    investmentCheck: check,
    cashFlow: flows,
    periods: {
      plan: tracked,
      pay: periods(flow.pay),
      mortgage: periods(loan.repayment),
      lines: lineFigures
        .filter((f) => f.line.group !== 'subscriptions')
        .map((f) => ({ line: f.line, periods: periods(f.monthly[tracked]) })),
      subscriptions: periods(subs.monthly[tracked]),
      leftBeforeTransfers: periods(flow.leftBeforeTransfers),
      reserveTopUp: periods(flow.reserveTopUp),
      etf: periods(flow.etf),
      extraRepayment: periods(flow.extraRepayment),
      cashLeft: periods(flow.cashLeft),
    },
    views: {
      household: viewTotals(lines, inputs.incomes, 'household'),
      people: Object.fromEntries(inputs.people.map((p) => [p.id, viewTotals(lines, inputs.incomes, { person: p.id })])),
    },
  }
}
