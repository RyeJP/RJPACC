// The monthly cash flow and the money order, per plan (workbook Summary rows
// 5 to 21; 06-spreadsheet-map §1; 05-explainers, "The money order in the
// spreadsheet"). The household's only: a person's view has totals (D40).
import { TOLERANCE } from './purchase'
import type { Plan, Settings } from './types'

/** Summary B30: may money go to ETFs and extra repayments yet? */
export type InvestmentCheck = 'Funding gap' | 'Build reserve' | 'Ready'

/** `funded`: the purchase's status is Funded, or settlement has happened (D80). */
export function investmentCheck(funded: boolean, reserveRemaining: number): InvestmentCheck {
  if (!funded) return 'Funding gap'
  return reserveRemaining > TOLERANCE ? 'Build reserve' : 'Ready'
}

/** A plan's monthly expenses (Summary rows 6 to 9). */
export interface Expenses {
  /** Living costs, subscriptions included (Spending F34). */
  living: number
  mortgage: number
  /** Home costs other than the loan (Spending F35). */
  home: number
  total: number
}

export function expenses(living: number, mortgage: number, home: number): Expenses {
  return { living, mortgage, home, total: living + mortgage + home }
}

/** One plan's column of the Summary sheet. */
export interface CashFlow extends Expenses {
  /** Take-home pay (row 5). */
  pay: number
  /** Pay less total expenses (row 10). */
  leftBeforeTransfers: number
  /** Row 11. */
  cashBuffer: number
  /** What's left above the buffer, never below zero (row 12). */
  aboveBuffer: number
  /** Into the emergency reserve, while it's short of its target and the purchase is funded (row 13). */
  reserveTopUp: number
  /** What could go to ETFs once the reserve is full; 0 in the Emergency plan (row 14). */
  etfLimit: number
  /** Into ETFs now, up to the target, once Ready (row 15). */
  etf: number
  /** Extra loan repayment, from what's left after ETFs, up to its target, once Ready (row 16). */
  extraRepayment: number
  /** Cash left in the account, the buffer included (row 17). */
  cashLeft: number
  /** Cash left above the buffer (row 18). */
  freeAboveBuffer: number
  /** ETFs a year at this pace (row 19). */
  etfPerYear: number
}

/**
 * One plan's cash flow and money order. The Emergency plan never invests or
 * pays extra (its ETF and extra-repayment cells are fixed at zero).
 */
export function cashFlow(
  plan: Plan,
  pay: number,
  planExpenses: Expenses,
  settings: Settings,
  funded: boolean,
  reserveRemaining: number,
  check: InvestmentCheck,
): CashFlow {
  const leftBeforeTransfers = pay - planExpenses.total
  const aboveBuffer = Math.max(0, leftBeforeTransfers - settings.cashBuffer)
  const reserveTopUp = funded ? Math.min(reserveRemaining, aboveBuffer) : 0
  const invests = plan !== 'emergency'
  const ready = invests && check === 'Ready'
  const etfLimit = invests ? aboveBuffer : 0
  const etf = ready ? Math.min(etfLimit, settings.etfTarget) : 0
  const extraRepayment = ready ? Math.min(Math.max(0, aboveBuffer - etf), settings.extraLoanTarget) : 0
  const cashLeft = leftBeforeTransfers - reserveTopUp - etf - extraRepayment
  return {
    pay,
    ...planExpenses,
    leftBeforeTransfers,
    cashBuffer: settings.cashBuffer,
    aboveBuffer,
    reserveTopUp,
    etfLimit,
    etf,
    extraRepayment,
    cashLeft,
    freeAboveBuffer: cashLeft - settings.cashBuffer,
    etfPerYear: etf * 12,
  }
}

/** ETFs a month once the reserve is full: the ETF limit up to the target, if the purchase is funded (Reserve B17, Summary B21). */
export function etfAfterTarget(plan: Plan, flow: CashFlow, settings: Settings, funded: boolean): number {
  if (plan === 'emergency' || !funded) return 0
  return Math.min(flow.etfLimit, settings.etfTarget)
}
