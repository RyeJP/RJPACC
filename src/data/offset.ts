// The offset account in budget.json (step 17; design §5; log §34, D115–D120):
// its balances, typed from the lender's app or statement, the offset on any
// day, the what-if's amount added each month, and the figures the Loan page
// shows. The maths is the engine's (src/engine/offset.ts); this is the part
// that knows the file, and where each month's offset comes from.
import {
  interestSavedThrough,
  monthlySaving,
  monthsBetween,
  offsetSchedule,
  scheduledToday,
  scheduleMonth,
  type BudgetFigures,
  type Loan,
  type OffsetSchedule,
} from '../engine'
import { addRecord, changeRecord, OFFSET_ADD_MAX, removeRecord, storedOffset } from './budget-file'
import { isDate } from './check'
import type { BudgetFile, StoredOffsetBalance } from './types'

/** A balance's own fields, as the dialog gives them. */
export interface OffsetBalanceFields {
  /** YYYY-MM-DD. */
  date: string
  /** Null while the box is blank. */
  amount: number | null
}

export type OffsetBalanceProblems = Partial<Record<keyof OffsetBalanceFields, string>>

/**
 * Why a balance can't be saved, box by box; empty if it can (D116): once
 * settled, a day from the settlement's to today, not one that already has a
 * balance; an amount from 0 in dollars and cents (one already held is kept as
 * it is, so a balance opened and saved unchanged stays as it was). Before
 * settlement there's no offset yet, so none can be typed.
 */
export function offsetBalanceProblems(f: OffsetBalanceFields, b: BudgetFile, today: string, id: string | null = null): OffsetBalanceProblems {
  const was = id === null ? undefined : b.offsetBalances.find((s) => s.id === id)
  const settled = b.purchase.settlement
  const out: OffsetBalanceProblems = {}
  if (!isDate(f.date)) out.date = 'A date is needed'
  else if (settled === null) out.date = 'The offset opens at settlement: record the settlement first, on the Purchase page'
  else if (f.date > today) out.date = 'Not after today: a balance is what the bank said'
  else if (f.date < settled.date) out.date = 'Not before settlement: the offset opens then'
  else if (b.offsetBalances.some((s) => s.date === f.date && s.id !== id)) out.date = 'There’s already a balance on that day: open it from the list to change it'
  if (f.amount === null) out.amount = 'An amount is needed'
  else if (f.amount !== was?.amount) {
    if (!Number.isFinite(f.amount) || f.amount < 0) out.amount = "A balance can't be below zero"
    else if (Number(f.amount.toFixed(2)) !== f.amount) out.amount = 'Dollars and cents: at most two decimals'
  }
  return out
}

function checked(f: OffsetBalanceFields, b: BudgetFile, today: string, id: string | null): Omit<StoredOffsetBalance, 'id' | 'changed'> {
  const problem = Object.values(offsetBalanceProblems(f, b, today, id))[0]
  if (problem) throw new Error(problem)
  return { date: f.date, amount: f.amount! }
}

/** Adds a balance. Fails with the problem if it isn't right. */
export function addOffsetBalance(b: BudgetFile, f: OffsetBalanceFields, today: string, now: string): BudgetFile {
  return addRecord(b, 'offsetBalances', checked(f, b, today, null), now)
}

/** Changes a balance. */
export function changeOffsetBalance(b: BudgetFile, id: string, f: OffsetBalanceFields, today: string, now: string): BudgetFile {
  return changeRecord(b, 'offsetBalances', id, checked(f, b, today, id), now)
}

/** Removes a balance, onto the removed list (D52). */
export function removeOffsetBalance(b: BudgetFile, id: string, now: string): BudgetFile {
  return removeRecord(b, 'offsetBalances', id, now)
}

/** The balances, newest first. */
export function offsetBalancesOf(b: BudgetFile): StoredOffsetBalance[] {
  return [...b.offsetBalances].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0))
}

/**
 * Whether a balance counts: one dated before settlement doesn't (a settlement
 * corrected to a later day can leave one there), nor does any before
 * settlement is recorded. The list still shows it, so it can be changed or
 * deleted.
 */
export function balanceCounts(b: BudgetFile, balance: StoredOffsetBalance): boolean {
  const settled = b.purchase.settlement
  return settled !== null && balance.date >= settled.date
}

/** Why the amount added each month can't be this; null if it can: blank, or 0 to 100,000,000 in dollars and cents. */
export function offsetAddProblem(value: number | null): string | null {
  if (value === null) return null
  if (!Number.isFinite(value) || value < 0) return "An amount can't be below zero"
  if (value > OFFSET_ADD_MAX) return 'At most $100,000,000 a month'
  return Number(value.toFixed(2)) === value ? null : 'Dollars and cents: at most two decimals'
}

/** Changes the amount the what-if adds each month (D119). */
export function changeOffsetAdd(b: BudgetFile, value: number | null, now: string): BudgetFile {
  const problem = offsetAddProblem(value)
  if (problem) throw new Error(`Add each month: ${problem}`)
  return { ...b, offset: storedOffset(value, now, b.offset.id) }
}

/** Where a day's offset comes from (D117): a typed balance, the reserve before any, or the plan before settlement. */
export type OffsetSource = 'typed' | 'reserve' | 'planned'

export interface OffsetOn {
  amount: number
  from: OffsetSource
  /** The typed balance's day, for one from a typed balance; otherwise null. */
  date: string | null
}

/**
 * The offset on a day (D117). Once settled: the newest typed balance on or
 * before it (from settlement on: balanceCounts); before the first, the reserve's balance then (the cash kept at
 * settlement, and the ledger's entries up to that day), since the reserve is
 * kept in the offset. Before settlement: planned, the cash the purchase keeps
 * (`loan`, the loan in use). Never below 0.
 */
export function offsetOn(b: BudgetFile, loan: Loan, day: string): OffsetOn {
  const settled = b.purchase.settlement
  if (settled === null) return { amount: Math.max(0, loan.cashKept), from: 'planned', date: null }
  const typed = offsetBalancesOf(b).find((s) => s.date <= day && balanceCounts(b, s))
  if (typed) return { amount: typed.amount, from: 'typed', date: typed.date }
  // A ledger entry dated by its month ("2027-03") sorts before that month's days, so it counts from the 1st.
  const cents = b.reserve.filter((r) => r.date <= day).reduce((s, r) => s + Math.round(r.cashIn * 100) - Math.round(r.cashOut * 100), Math.round(Math.max(0, settled.cashKept) * 100))
  return { amount: Math.max(0, cents / 100), from: 'reserve', date: null }
}

/** What the Loan page shows for the offset (D118, D119). */
export interface OffsetFigures {
  /** The offset today, and where it comes from. */
  today: OffsetOn
  /** The loan with the offset held as it is from this month on (past months as recorded). */
  held: OffsetSchedule
  /** The same with the what-if's amount added each month; null while nothing is added. */
  added: OffsetSchedule | null
  /** The amount added each month (blank is 0). */
  add: number
  /** Repayments made by today, as scheduled; 0 before settlement. */
  repayments: number
  /** What's owed now with the offset: after those repayments, or the start. */
  owedNow: number
  /** The interest a month the offset saves now: on what's owed now, at today's offset. */
  savingNow: number
  /** The interest the offset has saved so far, as RJPACC estimates it; null before settlement. */
  savedSoFar: number | null
}

/**
 * The loan with the offset (D118): from the same start as Loan and what-ifs'
 * schedule. Each month's offset is its balance at the month's start: as
 * recorded for this month and the months before (once settled), and from next
 * month, today's offset held, plus the amount added each month for the
 * what-if. Before settlement, months are numbers: the planned offset, plus
 * the amount added from month 2.
 */
export function offsetFigures(b: BudgetFile, figures: BudgetFigures, today: string): OffsetFigures {
  const s = figures.schedule.start
  const now = offsetOn(b, figures.loan, today)
  const thisMonth = today.slice(0, 7)
  const offsetFor =
    (add: number) =>
    (m: number): number => {
      const month = scheduleMonth(s, m)
      if (month === null) return now.amount + add * (m - 1)
      if (month <= thisMonth) return offsetOn(b, figures.loan, `${month}-01`).amount
      return now.amount + add * monthsBetween(thisMonth, month)
    }
  const add = b.offset.addEachMonth ?? 0
  const held = offsetSchedule(s, offsetFor(0))
  const repayments = scheduledToday(figures.schedule, today)?.repayments ?? 0
  const owedNow = repayments > 0 ? held.rows[repayments - 1].closing : s.balance
  return {
    today: now,
    held,
    added: add > 0 ? offsetSchedule(s, offsetFor(add)) : null,
    add,
    repayments,
    owedNow,
    savingNow: monthlySaving(owedNow, now.amount, s.rate),
    savedSoFar: b.purchase.settlement === null ? null : interestSavedThrough(held.rows, repayments),
  }
}
