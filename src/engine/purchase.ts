// The home purchase and its loan (workbook Purchase sheet; design §5; D20).
import { sum } from './budget'
import type { PurchaseInputs } from './types'

/**
 * The regular payment that pays off `presentValue` over `periods` payments at
 * `rate` a period, as a positive number: Excel's −PMT(rate, periods, presentValue),
 * in Excel's own form, pv × r × (1 + r)^n ÷ ((1 + r)^n − 1). At a rate of 0 it's
 * simply pv ÷ n. (05-explainers, "How a loan repayment is worked out".)
 */
export function pmt(rate: number, periods: number, presentValue: number): number {
  if (rate === 0) return presentValue / periods
  const growth = (1 + rate) ** periods
  return (presentValue * rate * growth) / (growth - 1)
}

export type FundingStatus = 'Check inputs' | 'Shortfall' | 'Funded'

export interface Purchase {
  /** Mortgage required: price less deposit (B6). */
  loan: number
  /** Loan-to-value ratio, as a fraction (B10). */
  lvr: number
  /** Monthly principal-and-interest repayment (B11). */
  repayment: number
  /** Approved limit less the loan; negative is more funding needed (B12). */
  limitRemaining: number
  /** Settlement costs added up (B21). */
  costs: number
  /** Gift plus savings (B25). */
  available: number
  /** What goes into the price after costs and the cash kept (B26). */
  deposit: number
  /** Cash left after settlement: the reserve's opening balance (B27). */
  cashAfterSettlement: number
  /** Loan over the limit, plus any shortfall in the cash kept (B28). */
  fundingGap: number
  /** B29. */
  status: FundingStatus
}

/** Amounts within this of zero count as zero in the workbook's checks. */
export const TOLERANCE = 0.005

export function purchase(p: PurchaseInputs, maxPrice: number): Purchase {
  // A blank counts as 0 in the workbook's sums and comparisons.
  const price = p.price ?? 0
  const rate = p.rate ?? 0
  const term = p.termYears ?? 0
  const limit = p.loanLimit ?? 0
  const keep = p.cashToKeep ?? 0

  const costs = sum(Object.values(p.costs).map((c) => c ?? 0))
  const available = (p.gift ?? 0) + (p.savings ?? 0)
  const deposit = Math.min(price, Math.max(0, available - costs - keep))
  const loan = Math.max(0, price - deposit)
  const termOk = term >= 1 && term <= 30
  const repayment = !termOk ? 0 : rate === 0 ? loan / term / 12 : pmt(rate / 12, term * 12, loan)
  const cashAfterSettlement = available - deposit - costs
  const fundingGap = Math.max(0, loan - limit) + Math.max(0, keep - cashAfterSettlement)

  const required = [p.price, p.rate, p.termYears, p.loanLimit, p.gift, p.savings, p.cashToKeep]
  const checkInputs =
    !termOk || price < 1 || price > maxPrice || rate < 0 || rate > 1 || required.some((v) => v === null)
  const status: FundingStatus = checkInputs ? 'Check inputs' : fundingGap > TOLERANCE ? 'Shortfall' : 'Funded'

  return {
    loan,
    lvr: price === 0 ? 0 : loan / price,
    repayment,
    limitRemaining: limit - loan,
    costs,
    available,
    deposit,
    cashAfterSettlement,
    fundingGap,
    status,
  }
}
