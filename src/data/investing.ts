// Investing's boxes in budget.json (step 15; design §5; log §29): the
// workbook's Investing sheet's return and monthly amount, changed one at a
// time on the Investing page. The maths is the engine's
// (src/engine/investing.ts); this is the part that knows the file, and what
// each box may hold. The opening ETF value is the settlement row's ETFs, on
// the Net worth page (D94).
import { investingBlank, investingOf, storedInvesting } from './budget-file'
import type { InvestingInputs } from '../engine/types'
import type { BudgetFile } from './types'

export type InvestingBox = keyof InvestingInputs

/** The most a monthly amount may be: the workbook's own check on Investing B7. */
export const MOST_MONTHLY = 100_000_000

/**
 * Why a box can't hold this, in words for the screen; null if it can. Either
 * may be blank. The return is −99% to 100% a year, and the monthly amount
 * from 0 to 100,000,000, as the workbook's own checks allow.
 */
export function investingProblem(box: InvestingBox, value: number | null): string | null {
  if (value === null) return null
  if (!Number.isFinite(value)) return box === 'annualReturn' ? 'A percentage, like 6.5' : 'An amount in dollars'
  if (box === 'annualReturn') return value < -0.99 || value > 1 ? 'A return from −99% to 100% a year' : null
  if (value < 0) return "An amount can't be below zero"
  return value > MOST_MONTHLY ? 'At most $100,000,000 a month' : null
}

/**
 * Changes one box; the record's time moves. A box changed answers the page's
 * offer to bring in the workbook's figures too (it's offered once, D49).
 * Fails, changing nothing, if the box can't hold the value.
 */
export function changeInvesting(b: BudgetFile, box: InvestingBox, value: number | null, now: string): BudgetFile {
  const problem = investingProblem(box, value)
  if (problem) throw new Error(`Investing's ${box}: ${problem}`)
  return { ...b, investing: storedInvesting({ ...investingOf(b), [box]: value }, now, true, b.investing.id) }
}

/** "No thanks" to bringing in the workbook's Investing figures: not offered again. */
export function declineInvestingOffer(b: BudgetFile, now: string): BudgetFile {
  return b.investing.offered ? b : { ...b, investing: { ...b.investing, offered: true, changed: now } }
}

/**
 * Brings in the Investing sheet's return and monthly amount (the page's
 * offer, D49), in place of what's there. A blank in the workbook stays blank.
 */
export function bringInInvesting(b: BudgetFile, read: InvestingInputs, now: string): BudgetFile {
  return { ...b, investing: storedInvesting(read, now, true, b.investing.id) }
}

/** Whether the page offers the workbook's figures: not yet offered, and both boxes still blank. */
export function offersInvesting(b: BudgetFile): boolean {
  return !b.investing.offered && investingBlank(investingOf(b))
}
