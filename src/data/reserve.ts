// The emergency reserve's ledger in budget.json (step 10; design §5; D74, D75):
// entries typed in on the Money order page, or brought in from the workbook,
// each with a date (a day or a whole month), what it was, and cash in or out.
// The maths (balance, target, months covered) is the engine's
// (src/engine/reserve.ts); this is the part that knows the file.
import { ledgerOrder } from '../engine/reserve'
import { addRecord, changeRecord, isLedgerDate, removeRecord } from './budget-file'
import type { BudgetFile, StoredMovement } from './types'

/** An entry's own fields, as the dialog gives them. */
export interface EntryFields {
  /** A day (YYYY-MM-DD) or a month (YYYY-MM). */
  date: string
  what: string
  cashIn: number
  cashOut: number
}

/** The longest "What" a dialog takes: a few words, not a note. */
export const WHAT_LENGTH = 80

/**
 * Why an entry can't be saved, in words for the screen; null if it can. A
 * real day or month, not after today (the ledger holds completed transfers
 * only, as the workbook says); cash in or cash out above 0 (a workbook row
 * can hold both), in whole cents.
 */
export function entryProblem(f: EntryFields, today: string): string | null {
  if (!isLedgerDate(f.date)) return 'A date, or a month and year, is needed'
  if (f.date > (f.date.length === 7 ? today.slice(0, 7) : today)) return 'Not after today: the ledger holds money that has already moved'
  if (f.what.length > WHAT_LENGTH) return `What it was, in ${WHAT_LENGTH} letters or fewer`
  const amounts = [f.cashIn, f.cashOut]
  if (amounts.some((a) => !Number.isFinite(a) || a < 0)) return 'An amount can’t be below zero'
  if (f.cashIn === 0 && f.cashOut === 0) return 'An amount is needed'
  if (amounts.some((a) => Math.round(a * 100) / 100 !== a)) return 'Dollars and cents: at most two decimals'
  return null
}

const checked = (f: EntryFields, today: string): EntryFields => {
  const problem = entryProblem(f, today)
  if (problem) throw new Error(problem)
  return { date: f.date, what: f.what.trim(), cashIn: f.cashIn, cashOut: f.cashOut }
}

/** Adds an entry (D75). Fails with the problem if it isn't right. */
export function addEntry(b: BudgetFile, f: EntryFields, today: string, now: string): BudgetFile {
  return addRecord(b, 'reserve', checked(f, today), now)
}

/** Changes an entry. */
export function changeEntry(b: BudgetFile, id: string, f: EntryFields, today: string, now: string): BudgetFile {
  return changeRecord(b, 'reserve', id, checked(f, today), now)
}

/** Removes an entry, onto the removed list (D52). */
export function removeEntry(b: BudgetFile, id: string, now: string): BudgetFile {
  return removeRecord(b, 'reserve', id, now)
}

/** The month (YYYY-MM) of an entry's date, a day or a month. */
export const entryMonth = (e: Pick<StoredMovement, 'date'>): string => e.date.slice(0, 7)

/**
 * A month's actual reserve top-up (D74; Actuals row 38): the ledger's cash in
 * dated in the month (YYYY-MM). A withdrawal lowers the balance, not the top-up.
 */
export function topUpIn(b: BudgetFile, month: string): number {
  return b.reserve.filter((e) => entryMonth(e) === month).reduce((sum, e) => sum + e.cashIn, 0)
}

/**
 * The ledger as the Money order page shows it, oldest first: each entry with
 * the balance after it, from the opening balance (the cash kept at
 * settlement), in date order as the engine counts it (D75).
 */
export function ledgerRows(b: BudgetFile, opening: number): { entry: StoredMovement; balance: number }[] {
  let balance = opening
  return ledgerOrder(b.reserve).map((entry) => {
    balance += entry.cashIn - entry.cashOut
    return { entry, balance }
  })
}
