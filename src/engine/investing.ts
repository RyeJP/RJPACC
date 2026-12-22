// ETF projections and "ETFs first or loan first?" (step 15; design §5; log §29):
// the workbook's Investing sheet and the Schedule sheet's columns L to P
// (06-spreadsheet-map.md §5).
//
// - Projections: what an ETF holding grows to after 5, 10, 20 and 30 years,
//   with a fixed amount paid in at each month's end and a fixed return after
//   tax and fees. Excel's FV, for three monthly amounts: the one typed in
//   (Investing B7), what the tracking plan puts in now (Summary row 15) and
//   once the reserve is full (Reserve row 17).
// - The comparison: the same monthly outlay (the loan's repayment plus the
//   amount typed in), month by month. "ETFs first" pays only the repayment and
//   invests the amount; "loan first" puts both into the loan. Whichever loan is
//   paid off, its repayment goes into ETFs from then on, the final month's
//   unused part too. Each side's position is its ETFs less what it still owes.
//
// Before settlement it's exactly the workbook: the purchase's loan, rate and
// repayment (Purchase B6, B7, B11), with the opening ETF value (Investing B5,
// kept as the settlement row's ETFs, D94). Once settled it starts from today
// (D100): what's owed as scheduled today, at the loan's rate and the
// schedule's repayment, with the newest month-end's ETFs. Nothing is rounded
// (D42), so the figures match Excel's.
import type { CashFlow } from './cashflow'
import { addMonth, scheduledToday, scheduleMonth, SCHEDULE_MONTHS, type LoanSchedule } from './loan'
import type { Loan } from './purchase'
import { NO_INVESTING, NO_NET_WORTH, type BudgetInputs, type InvestingInputs, type PerPlan } from './types'

/** The Investing sheet's projection periods, in years (rows 13 to 16 and 21 to 24). */
export const PROJECTION_YEARS = [5, 10, 20, 30] as const

/** A balance at or below this counts as paid off (the Redraw sheet's 0.01, as the loan schedule's). */
const PAID = 0.01

/**
 * Excel's FV(rate, periods, payment, presentValue), payments at each period's
 * end: what's there after `periods`, as Excel signs it (money paid in is
 * negative, so FV(m, n, −c, −opening) is the holding's value).
 */
export function fv(rate: number, periods: number, payment: number, presentValue: number): number {
  if (rate === 0) return -(presentValue + payment * periods)
  const growth = (1 + rate) ** periods
  return -(presentValue * growth + (payment * (growth - 1)) / rate)
}

/** Investing B10: the steady monthly return that compounds to the annual one, (1 + annual)^(1/12) − 1. */
export function monthlyReturn(annual: number): number {
  return (1 + annual) ** (1 / 12) - 1
}

/** One row of the projections (Investing rows 13 to 16). */
export interface ProjectionRow {
  years: number
  /** B: what's paid in over the period (years × 12 × the amount). */
  paidIn: number
  /** D: what the holding is worth then, the opening ETFs included. */
  worth: number
  /** C: the growth, worth less what was paid in and the opening ETFs. */
  growth: number
  /** E: worth with the tracking plan's ETF contribution now. */
  planNow: number
  /** F: worth with the tracking plan's contribution once the reserve is full. */
  onceFunded: number
}

/** Investing rows 13 to 16, from the opening ETFs, the monthly return and the three monthly amounts. */
export function projections(opening: number, m: number, monthly: number, planNow: number, onceFunded: number): ProjectionRow[] {
  return PROJECTION_YEARS.map((years) => {
    const n = years * 12
    const worth = fv(m, n, -monthly, -opening)
    const paidIn = n * monthly
    return { years, paidIn, worth, growth: worth - paidIn - opening, planNow: fv(m, n, -planNow, -opening), onceFunded: fv(m, n, -onceFunded, -opening) }
  })
}

/** Where the comparison's loan starts. */
export interface ComparisonLoan {
  balance: number
  /** The annual rate, a fraction. */
  rate: number
  /** The monthly repayment both sides pay at least. */
  repayment: number
}

/** One month of the comparison (Schedule columns L to P). */
export interface ComparisonMonth {
  /** 1 to 360 (Schedule column A). */
  month: number
  /** L: what loan first still owes after this month. */
  loanFirstDebt: number
  /** M: what loan first pays off the loan this month. */
  loanFirstPaid: number
  /** N: ETFs first's ETFs after this month. */
  etfFirstValue: number
  /** O: loan first's ETFs after this month. */
  loanFirstValue: number
  /** P: what ETFs first still owes after this month. */
  etfFirstDebt: number
}

/**
 * Schedule columns L to P, 360 months. Each month the loan grows by a month's
 * interest (rate ÷ 12), then:
 * - loan first pays the smaller of what's owed and the repayment plus the
 *   amount (M), and invests whatever of the outlay is left over (O);
 * - ETFs first pays the smaller of what's owed and the repayment (its own
 *   debt, P), and invests the rest of the outlay (N).
 * Both holdings grow by the monthly return first, and the month's money goes
 * in at its end.
 */
export function comparisonMonths(loan: ComparisonLoan, opening: number, m: number, monthly: number): ComparisonMonth[] {
  const grow = 1 + loan.rate / 12
  const outlay = loan.repayment + monthly
  const rows: ComparisonMonth[] = []
  let loanFirstDebt = loan.balance
  let etfFirstDebt = loan.balance
  let etfFirstValue = opening
  let loanFirstValue = opening
  for (let month = 1; month <= SCHEDULE_MONTHS; month++) {
    const loanFirstPaid = Math.min(loanFirstDebt * grow, outlay)
    const etfFirstPaid = Math.min(etfFirstDebt * grow, loan.repayment)
    loanFirstDebt = Math.max(0, loanFirstDebt * grow - loanFirstPaid)
    etfFirstDebt = Math.max(0, etfFirstDebt * grow - loan.repayment)
    etfFirstValue = etfFirstValue * (1 + m) + outlay - etfFirstPaid
    loanFirstValue = loanFirstValue * (1 + m) + outlay - loanFirstPaid
    rows.push({ month, loanFirstDebt, loanFirstPaid, etfFirstValue, loanFirstValue, etfFirstDebt })
  }
  return rows
}

/** One side of a comparison row: its ETFs, what it owes, and the two together. */
export interface Position {
  etfs: number
  debt: number
  /** ETFs less what's owed. */
  net: number
}

/** One row of the comparison (Investing rows 21 to 24). */
export interface ComparisonRow {
  years: number
  /** B and C: ETFs first's ETFs and debt. */
  etfFirst: Position
  /** D and E: loan first's ETFs and debt. */
  loanFirst: Position
  /** F: (B − C) − (D − E); above 0 favours ETFs first. */
  advantage: number
}

export interface EtfOrLoan {
  loan: ComparisonLoan
  months: ComparisonMonth[]
  rows: ComparisonRow[]
  /** The month (counted from 1) each side's loan is paid off; null if it isn't within 30 years. */
  paidOff: { loanFirst: number | null; etfFirst: number | null }
}

/** The comparison: the 360 months, read at 5, 10, 20 and 30 years, and when each side's loan is paid off. */
export function etfOrLoan(loan: ComparisonLoan, opening: number, m: number, monthly: number): EtfOrLoan {
  const months = comparisonMonths(loan, opening, m, monthly)
  const position = (etfs: number, debt: number): Position => ({ etfs, debt, net: etfs - debt })
  const rows = PROJECTION_YEARS.map((years) => {
    const r = months[years * 12 - 1]
    const etfFirst = position(r.etfFirstValue, r.etfFirstDebt)
    const loanFirst = position(r.loanFirstValue, r.loanFirstDebt)
    return { years, etfFirst, loanFirst, advantage: etfFirst.net - loanFirst.net }
  })
  const paid = (debt: (r: ComparisonMonth) => number) => (loan.balance <= PAID ? null : (months.find((r) => debt(r) <= PAID)?.month ?? null))
  return { loan, months, rows, paidOff: { loanFirst: paid((r) => r.loanFirstDebt), etfFirst: paid((r) => r.etfFirstDebt) } }
}

/** The ETFs the projections start from, and where that figure is from. */
export type EtfsStart =
  /** The settlement row's ETFs (Investing B5): always before settlement, and once settled until a month-end has an ETF figure. */
  | { from: 'settlement'; amount: number; blank: boolean }
  /** Once settled: the newest month-end up to this month with an ETF figure. */
  | { from: 'month-end'; amount: number; month: string }

/**
 * Before settlement, the settlement row's ETFs (Investing B5, D94). Once
 * settled, the newest month-end up to this month with an ETF figure, else
 * the settlement row's (D100). A blank is 0, as the workbook's.
 */
export function etfsStart(inputs: BudgetInputs, loan: Loan, today: string): EtfsStart {
  const n = inputs.netWorth ?? NO_NET_WORTH
  if (loan.settled) {
    const thisMonth = today.slice(0, 7)
    const newest = n.monthEnds
      .filter((r) => r.etfs !== null && r.month <= thisMonth)
      .reduce<(typeof n.monthEnds)[number] | null>((best, r) => (best === null || r.month > best.month ? r : best), null)
    if (newest) return { from: 'month-end', amount: newest.etfs!, month: newest.month }
  }
  const etfs = n.settlement.etfs
  return { from: 'settlement', amount: etfs ?? 0, blank: etfs === null }
}

/** What the comparison's loan is, or why there's none to compare with. */
export type LoanStart =
  /** firstMonth: once settled, month 1's month (YYYY-MM), the next repayment's; null before settlement. */
  | { ok: true; settled: boolean; loan: ComparisonLoan; firstMonth: string | null }
  /** Once settled: the schedule's paid off by today, or has no term (D87). */
  | { ok: false; why: 'paid-off' | 'no-term' }

/**
 * Before settlement, the workbook's: the purchase's loan, rate and repayment
 * (whatever Redraw's overrides say: the Schedule's columns L to P read
 * Purchase B6, B7 and B11). Once settled, from today (D100): what's owed as
 * scheduled today, as the Loan page's first figure (from Starting point's
 * later balance and months left, when typed), at the loan's rate, paying the
 * schedule's repayment (the bank's, or the lender's minimum when typed), as
 * the rate what-if's base does (D89).
 */
export function loanStart(loan: Loan, schedule: LoanSchedule, today: string): LoanStart {
  if (!loan.settled) return { ok: true, settled: false, loan: { balance: loan.balance, rate: loan.rate, repayment: loan.repayment }, firstMonth: null }
  if (schedule.start.noTerm) return { ok: false, why: 'no-term' }
  const now = scheduledToday(schedule, today)
  const balance = now?.balance ?? schedule.start.balance
  const months = Math.floor(schedule.start.months) - (now?.repayments ?? 0)
  if (months <= 0 || balance <= PAID) return { ok: false, why: 'paid-off' }
  // Month 1 is the next repayment: this month's, if its day hasn't come yet, else next month's.
  const firstMonth = scheduleMonth(schedule.start, (now?.repayments ?? 0) + 1)
  return { ok: true, settled: true, loan: { balance, rate: schedule.start.rate, repayment: schedule.start.payment }, firstMonth }
}

export interface InvestingFigures {
  /** The return after tax and fees, a year (Investing B6; blank is 0). */
  annualReturn: number
  /** B10. */
  monthlyReturn: number
  /** The amount typed in (B7; blank is 0). */
  monthly: number
  /** B8 and B9: the tracking plan's ETFs now, and once the reserve is full. */
  planNow: number
  onceFunded: number
  etfs: EtfsStart
  /** Once settled, this month, which the page counts from; null before settlement, when it counts from settlement. */
  from: string | null
  /** Once settled, month 1's month (YYYY-MM): the next repayment's, or next month once the loan's paid off or has no term; null before settlement. */
  firstMonth: string | null
  projections: ProjectionRow[]
  loan: LoanStart
  /** Null when there's no loan to compare with (LoanStart's why). */
  comparison: EtfOrLoan | null
}

/** The Investing page's figures from the budget's inputs and figures, today. */
export function investingFigures(
  inputs: BudgetInputs,
  f: { loan: Loan; schedule: LoanSchedule; cashFlow: PerPlan<CashFlow>; reserve: { etfAfterTarget: PerPlan } },
  today: string,
): InvestingFigures {
  const i: InvestingInputs = inputs.investing ?? NO_INVESTING
  const annual = i.annualReturn ?? 0
  const m = monthlyReturn(annual)
  const monthly = i.monthly ?? 0
  const plan = inputs.settings.trackingPlan
  const planNow = f.cashFlow[plan].etf
  const onceFunded = f.reserve.etfAfterTarget[plan]
  const etfs = etfsStart(inputs, f.loan, today)
  const loan = loanStart(f.loan, f.schedule, today)
  return {
    annualReturn: annual,
    monthlyReturn: m,
    monthly,
    planNow,
    onceFunded,
    etfs,
    from: f.loan.settled ? today.slice(0, 7) : null,
    firstMonth: !f.loan.settled ? null : loan.ok ? loan.firstMonth : addMonth(today.slice(0, 7), 1),
    projections: projections(etfs.amount, m, monthly, planNow, onceFunded),
    loan,
    comparison: loan.ok ? etfOrLoan(loan.loan, etfs.amount, m, monthly) : null,
  }
}

/** The month (YYYY-MM) of a month number's end, month 1 being `firstMonth`. */
export function monthOf(firstMonth: string, month: number): string {
  return addMonth(firstMonth, month - 1)
}

/** The month (YYYY-MM) a period of years ends: its last month, years × 12 counted from month 1. */
export function periodEnds(firstMonth: string, years: number): string {
  return monthOf(firstMonth, years * 12)
}
