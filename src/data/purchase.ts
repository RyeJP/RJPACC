// The purchase and the settlement in budget.json (step 11; design §5; D6, D18,
// D20, D77–D80). The Purchase page changes the estimates (the workbook's
// Purchase sheet); "Settlement has happened" records what actually happened,
// and from then on the engine counts with that (src/engine/purchase.ts,
// loanInUse). The maths is the engine's; this is the part that knows the file.
import { isDate } from './check'
import { keepMonths } from './loan'
import type { PurchaseInputs } from '../engine/types'
import type { BudgetFile, StoredSettlement } from './types'

/** Some of the purchase's estimates, as the Purchase page changes them one box at a time. */
export type PurchaseChange = Partial<Omit<PurchaseInputs, 'costs'>> & { costs?: Partial<PurchaseInputs['costs']> }

/** Whether a value can be one of the estimates: blank, or a number from 0 (the funding check says what's out of range). */
const estimateOk = (v: unknown): boolean => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0)

/**
 * Changes some of the estimates; the purchase's time moves. A blank (null)
 * stays blank, and makes the funding check say "Check inputs", as the
 * workbook's does. The settlement, if any, is left as it is.
 */
export function changePurchase(b: BudgetFile, change: PurchaseChange, now: string): BudgetFile {
  const { costs, ...rest } = change
  for (const [key, v] of [...Object.entries(rest), ...Object.entries(costs ?? {})]) {
    if (!estimateOk(v)) throw new Error(`the purchase's ${key} should be blank or a number from 0`)
  }
  return { ...b, purchase: { ...b.purchase, ...rest, costs: { ...b.purchase.costs, ...costs }, changed: now } }
}

/** What the settlement dialog gives (D78). */
export interface SettlementFields {
  /** The settlement day, YYYY-MM-DD. */
  date: string
  loan: number
  cashKept: number
  /** As a fraction: 0.0589 is 5.89%. */
  rate: number
  repayment: number
}

export type SettlementField = keyof SettlementFields

const cents = (v: number) => Number(v.toFixed(2)) === v

/**
 * Why the settlement can't be saved, and which box it's about; null if it can.
 * A real day, not after today (it has happened); the loan, cash kept and
 * repayment from 0, in whole cents; a rate from 0 to 100%; a repayment above
 * 0 when there's a loan.
 */
export function settlementProblem(f: SettlementFields, today: string): { field: SettlementField; problem: string } | null {
  if (!isDate(f.date)) return { field: 'date', problem: 'The settlement date is needed' }
  if (f.date > today) return { field: 'date', problem: 'Not after today: record settlement once it has happened' }
  for (const field of ['loan', 'cashKept', 'repayment'] as const) {
    const v = f[field]
    if (!Number.isFinite(v) || v < 0) return { field, problem: 'An amount from 0' }
    if (!cents(v)) return { field, problem: 'Dollars and cents: at most two decimals' }
  }
  if (!Number.isFinite(f.rate) || f.rate < 0 || f.rate > 1) return { field: 'rate', problem: 'A rate from 0 to 100%' }
  if (f.loan > 0 && f.repayment === 0) return { field: 'repayment', problem: 'The monthly repayment is needed for a loan' }
  return null
}

const checked = (f: SettlementFields, today: string): Omit<StoredSettlement, 'showPage'> => {
  const p = settlementProblem(f, today)
  if (p) throw new Error(p.problem)
  return { date: f.date, loan: f.loan, cashKept: f.cashKept, rate: f.rate, repayment: f.repayment }
}

/** "Settlement has happened" (D18, D78): records it, and the Purchase page leaves the menu (D77). */
export function settle(b: BudgetFile, f: SettlementFields, today: string, now: string): BudgetFile {
  if (b.purchase.settlement) throw new Error('settlement is already recorded: change it in Settings')
  return { ...b, purchase: { ...b.purchase, settlement: { ...checked(f, today), showPage: false }, changed: now } }
}

/** Corrects the settlement's figures (Settings › Change, D79); whether the page is shown stays. */
export function changeSettlement(b: BudgetFile, f: SettlementFields, today: string, now: string): BudgetFile {
  const s = b.purchase.settlement
  if (!s) throw new Error("settlement hasn't been recorded")
  // A new date moves month 1: the loan what-if's chosen months stay on theirs (D84).
  return keepMonths(b, { ...b, purchase: { ...b.purchase, settlement: { ...checked(f, today), showPage: s.showPage }, changed: now } })
}

/**
 * "Settlement hasn't happened" (D79): takes the settlement away, so the
 * estimates count again and the Purchase page is back in the menu.
 */
export function unsettle(b: BudgetFile, now: string): BudgetFile {
  if (!b.purchase.settlement) return b
  return { ...b, purchase: { ...b.purchase, settlement: null, changed: now } }
}

/** Shows the Purchase page again after settlement, or hides it (Settings, D79). */
export function showPurchasePage(b: BudgetFile, show: boolean, now: string): BudgetFile {
  const s = b.purchase.settlement
  if (!s) throw new Error("the Purchase page is shown until settlement")
  if (s.showPage === show) return b
  return { ...b, purchase: { ...b.purchase, settlement: { ...s, showPage: show }, changed: now } }
}

/** Whether the Purchase page is in the side menu: until settlement, and after it when shown again (D77, D79). */
export const purchasePageShown = (b: BudgetFile | null): boolean => !b?.purchase.settlement || b.purchase.settlement.showPage

/** A percentage as typed (5.89) as the fraction kept (0.0589), without 5.89 ÷ 100's stray last digit. */
export const percentToRate = (percent: number): number => Number((percent / 100).toPrecision(15))

/** A rate kept as a fraction (0.0589) as the percentage shown (5.89). */
export const rateToPercent = (rate: number): number => Number((rate * 100).toPrecision(15))
