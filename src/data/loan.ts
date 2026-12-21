// The loan's what-if in budget.json (step 12; design §5; D84–D87): the
// workbook's Redraw sheet, its boxes changed one at a time on the Loan page.
// The maths is the engine's (src/engine/loan.ts); this is the part that knows
// the file, and what each box may hold.
import { isMonth } from './check'
import { loanWhatIfOf, storedLoan } from './budget-file'
import { firstScheduleMonth, monthsBetween } from '../engine/loan'
import type { LoanWhatIf } from '../engine/types'
import type { BudgetFile } from './types'

export type LoanField = keyof LoanWhatIf
export type LoanChange = Partial<LoanWhatIf>

/** The schedule's length: a month number is 1 to this. */
export const LOAN_MONTHS = 360

const AMOUNTS: readonly LoanField[] = ['laterBalance', 'redrawAvailable', 'lenderMinimum', 'extraPerMonth', 'redrawAmount']
const MONTH_NUMBERS: readonly LoanField[] = ['monthsLeft', 'redrawMonth', 'inspectMonth']

/**
 * Why a box can't hold this, in words for the screen; null if it can. Every
 * box may be blank. An amount is a figure from 0; a month number is a whole
 * number from 1 to 360; the later balance's month is a month, not after
 * today's (it's a balance the loan has had) and, once settled, not before
 * the settlement's (D84).
 */
export function loanProblem(field: LoanField, value: number | string | null, b: BudgetFile, today: string): string | null {
  if (value === null) return null
  if (field === 'laterBalanceAsAt') {
    if (!isMonth(value)) return 'A month, like March 2028'
    if (value > today.slice(0, 7)) return 'Not after this month: the balance the loan had then'
    const s = b.purchase.settlement
    if (s && value < s.date.slice(0, 7)) return 'Not before the settlement'
    return null
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return AMOUNTS.includes(field) ? 'An amount in dollars' : 'A number of months'
  if (AMOUNTS.includes(field)) return value < 0 ? "An amount can't be below zero" : null
  if (MONTH_NUMBERS.includes(field) && !(Number.isInteger(value) && value >= 1 && value <= LOAN_MONTHS)) {
    return `A whole number of months, 1 to ${LOAN_MONTHS}`
  }
  return null
}

/**
 * Changes some of the what-if's boxes; the record's time moves. A box typed
 * in answers the page's offer to bring in the workbook's figures too (it's
 * offered once, D49). Clearing the later balance clears its month. Once
 * settled, a change that moves month 1 (the later balance or its month)
 * keeps "Redraw in" and "Look at" on the calendar months chosen
 * (keepMonths). Fails, changing nothing, if a box can't hold its value.
 */
export function changeLoanWhatIf(b: BudgetFile, change: LoanChange, today: string, now: string): BudgetFile {
  for (const [field, value] of Object.entries(change) as [LoanField, number | string | null][]) {
    const problem = loanProblem(field, value, b, today)
    if (problem) throw new Error(`the loan's ${field}: ${problem}`)
  }
  const cleared = change.laterBalance === null ? { laterBalanceAsAt: null } : {}
  return keepMonths(b, { ...b, loan: { ...b.loan, ...change, ...cleared, changed: now, offered: true } })
}

/**
 * Once settled, "Redraw in" and "Look at" are calendar months on screen, kept
 * as their numbers from month 1 (D84). When a change moves month 1 (a later
 * balance or its month, or the settlement's date corrected), the numbers move
 * the other way, so each stays on the month chosen. One that would now fall
 * before month 1 (or past 360) is cleared: it's before the schedule starts.
 * Before or after settlement alone, the numbers are the workbook's and stay.
 */
export function keepMonths(before: BudgetFile, after: BudgetFile): BudgetFile {
  const day = (f: BudgetFile) => f.purchase.settlement?.date ?? null
  const from = firstScheduleMonth(loanWhatIfOf(before), day(before))
  const to = firstScheduleMonth(loanWhatIfOf(after), day(after))
  if (from === null || to === null || from === to) return after
  const by = monthsBetween(to, from)
  const moved = (n: number | null) => (n === null ? null : n + by >= 1 && n + by <= LOAN_MONTHS ? n + by : null)
  const loan = after.loan
  const redrawMonth = moved(loan.redrawMonth)
  const inspectMonth = moved(loan.inspectMonth)
  if (redrawMonth === loan.redrawMonth && inspectMonth === loan.inspectMonth) return after
  return { ...after, loan: { ...loan, redrawMonth, inspectMonth } }
}

/** "No thanks" to bringing in the workbook's Redraw figures: not offered again. */
export function declineLoanOffer(b: BudgetFile, now: string): BudgetFile {
  return b.loan.offered ? b : { ...b, loan: { ...b.loan, offered: true, changed: now } }
}

/**
 * Brings in the Redraw sheet's figures (the Loan page's offer, D49): every
 * box as the workbook has it, in place of what's there. The workbook has no
 * month for a later balance, so it's as at settlement (D84).
 */
export function bringInRedraw(b: BudgetFile, w: LoanWhatIf, now: string): BudgetFile {
  return {
    ...b,
    loan: storedLoan({ ...w, laterBalanceAsAt: null }, now, true, b.loan.id),
  }
}

/** Whether the Loan page offers the workbook's figures: not yet offered, and every box still blank. */
export function offersRedraw(b: BudgetFile): boolean {
  const { id: _, changed: __, offered, ...w } = b.loan
  return !offered && Object.values(w).every((v) => v === null)
}
