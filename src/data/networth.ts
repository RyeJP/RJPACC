// Net worth in budget.json (step 14; design §5; D94–D98): the month-ends'
// balances, typed in on the Net worth page or brought in from the workbook's
// NetWorth sheet, and the settlement row's own boxes. The maths (equity, net
// worth, the schedule's balance) is the engine's (src/engine/networth.ts);
// this is the part that knows the file, and what each box may hold.
import { addMonth } from '../engine/loan'
import { monthEndDay, scheduledAtMonthEnd, type BudgetFigures } from '../engine'
import { BALANCE_KEYS, type BalanceKey, type Balances, type NetWorthInputs, type SettlementBalances } from '../engine/types'
import { addRecord, changeRecord, netWorthBlank, netWorthOf, newId, removeRecord, storedMonthEnd, storedNetWorth } from './budget-file'
import { isMonth } from './check'
import { superSumAt } from './superannuation'
import type { BudgetFile, StoredMonthEnd } from './types'

/** A month-end's own fields, as the dialog gives them. */
export interface MonthEndFields extends Balances {
  /** YYYY-MM. */
  month: string
}

/** Each box's problem, in words for the screen; `row` is the row's as a whole (every box blank). */
export type MonthEndProblems = Partial<Record<'month' | 'row' | BalanceKey, string>>

/** "March 2027" from 2027-03. */
export function monthWords(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${y}`
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/**
 * Why a balance can't be saved, or null if it can (D95): blank, or a figure
 * from 0 in dollars and cents. A figure the box already holds is kept as it
 * is, finer than cents or not: the workbook's may be (a balance worked out by
 * a formula), and a row opened and saved unchanged must stay as it was.
 */
export function balanceProblem(value: number | null, was: number | null = null): string | null {
  if (value === null || value === was) return null
  if (!Number.isFinite(value) || value < 0) return "A balance can't be below zero: a loan or debt is what's owed"
  if (Number(value.toFixed(2)) !== value) return 'Dollars and cents: at most two decimals'
  return null
}

/**
 * Why a month-end can't be saved (D94, D95), box by box; empty if it can. A
 * real month, not after this one (unless the row already had it: one brought
 * in from the workbook may be), and not one another row has; each balance
 * blank or from 0; at least one balance.
 */
export function monthEndProblems(f: MonthEndFields, b: BudgetFile, today: string, id: string | null = null): MonthEndProblems {
  const was = id === null ? undefined : b.monthEnds.find((m) => m.id === id)
  const out: MonthEndProblems = {}
  if (!isMonth(f.month)) out.month = 'A month and year is needed'
  else if (f.month > today.slice(0, 7) && f.month !== was?.month) out.month = "Not after this month: a month-end's balances are what was there"
  else if (b.monthEnds.some((m) => m.month === f.month && m.id !== id)) out.month = `${monthWords(f.month)} already has a row: open it from the table to change it`
  for (const key of BALANCE_KEYS) {
    const problem = balanceProblem(f[key], was ? was[key] : null)
    if (problem) out[key] = problem
  }
  if (BALANCE_KEYS.every((k) => f[k] === null)) out.row = 'At least one balance is needed'
  return out
}

/** The first of a month-end's problems, or null if it can be saved. */
export function monthEndProblem(f: MonthEndFields, b: BudgetFile, today: string, id: string | null = null): string | null {
  return Object.values(monthEndProblems(f, b, today, id))[0] ?? null
}

function checked(f: MonthEndFields, b: BudgetFile, today: string, id: string | null): Omit<StoredMonthEnd, 'id' | 'changed'> {
  const problem = monthEndProblem(f, b, today, id)
  if (problem) throw new Error(problem)
  const { month, property, loan, cash, etfs, super: sup, otherDebts } = f
  return { month, property, loan, cash, etfs, super: sup, otherDebts }
}

/** Any change to net worth answers the page's offer to bring in the workbook's (D49): it isn't offered again. */
const answered = (b: BudgetFile, now: string): BudgetFile => (b.netWorth.offered ? b : { ...b, netWorth: { ...b.netWorth, offered: true, changed: now } })

/** Adds a month-end. Fails with the problem if it isn't right. */
export function addMonthEnd(b: BudgetFile, f: MonthEndFields, today: string, now: string): BudgetFile {
  return answered(addRecord(b, 'monthEnds', checked(f, b, today, null), now), now)
}

/** Changes a month-end. */
export function changeMonthEnd(b: BudgetFile, id: string, f: MonthEndFields, today: string, now: string): BudgetFile {
  return answered(changeRecord(b, 'monthEnds', id, checked(f, b, today, id), now), now)
}

/** Removes a month-end, onto the removed list (D52). */
export function removeMonthEnd(b: BudgetFile, id: string, now: string): BudgetFile {
  return answered(removeRecord(b, 'monthEnds', id, now), now)
}

/** Why the settlement row's boxes can't be saved, box by box; empty if they can. */
export function settlementProblems(s: SettlementBalances, b: BudgetFile): Partial<Record<keyof SettlementBalances, string>> {
  const out: Partial<Record<keyof SettlementBalances, string>> = {}
  for (const key of ['etfs', 'super', 'otherDebts'] as const) {
    const problem = balanceProblem(s[key], b.netWorth[key])
    if (problem) out[key] = problem
  }
  return out
}

/** Changes the settlement row's own boxes (ETFs, super, other debts at settlement). */
export function changeSettlementBalances(b: BudgetFile, s: SettlementBalances, now: string): BudgetFile {
  const problem = Object.values(settlementProblems(s, b))[0]
  if (problem) throw new Error(problem)
  return { ...b, netWorth: storedNetWorth(s, now, true, b.netWorth.id) }
}

/**
 * The month "Add a month-end" suggests (D96): the month after the newest
 * month-end, or, with none yet, the settlement's month once settled, else last
 * month; never after this month. If this month has a row already, the latest
 * month without one between the rows (a gap), else this month: the dialog
 * then says it has a row.
 */
export function suggestedMonth(b: BudgetFile, settledOn: string | null, today: string): string {
  const now = today.slice(0, 7)
  const months = b.monthEnds.map((m) => m.month).sort()
  const newest = months.at(-1)
  const month = newest !== undefined ? addMonth(newest, 1) : settledOn !== null ? settledOn.slice(0, 7) : addMonth(now, -1)
  if (month <= now) return month
  const taken = new Set(months)
  for (let m = now; m > months[0]; m = addMonth(m, -1)) if (!taken.has(m)) return m
  return now
}

/**
 * What a new month-end's boxes start with (D96): the row before its month's
 * end (a month-end, or the settlement once settled), each balance as it was
 * there; the loan, once settled, as scheduled at the month's end (no extras),
 * where the schedule reaches; each to the cent. Nothing before the first row:
 * every box blank.
 *
 * Super, given the budget (step 15b, D108): from the Super page when it
 * has something newer than the row before (suggestedSuper); else the row
 * before's, as the other boxes.
 */
export function suggestedBalances(month: string, figures: BudgetFigures, b?: BudgetFile): Balances {
  const before = rowBefore(month, figures)
  const base: Balances = before ? { ...before.balances } : { property: null, loan: null, cash: null, etfs: null, super: null, otherDebts: null }
  const loan = figures.loan
  if (loan.settled && loan.date !== null && month >= loan.date.slice(0, 7)) {
    const scheduled = scheduledAtMonthEnd(figures.schedule, month)
    if (scheduled !== null) base.loan = scheduled
  }
  const fromSuper = b ? suggestedSuper(month, figures, b) : null
  if (fromSuper !== null) base.super = fromSuper.total
  // To the cent, as a box takes it: the schedule's balance isn't rounded (D42), nor is a workbook's figure.
  for (const k of BALANCE_KEYS) if (base[k] !== null) base[k] = Math.round(base[k]! * 100) / 100
  return base
}

/** The row a new month-end starts from (D96): the last by the month's end (a settlement on its last day counts), not a row for the month itself. */
function rowBefore(month: string, figures: BudgetFigures) {
  const end = monthEndDay(month)
  // A row for the month itself is left out: one being added has none (it would be a second).
  return figures.netWorth.rows.filter((r) => !r.estimated && !(r.kind === 'month-end' && r.month === month) && r.date !== null && r.date <= end).at(-1)
}

/**
 * A new month-end's Super from the Super page (step 15b, D108): each
 * person's newest balance by the month's end, added up. Only when it says
 * more than the row before: everyone who has any balance on the Super page
 * has one by then (so it isn't one person's super standing for two), and the
 * newest of them is after the row before (so an old balance doesn't replace a
 * newer figure typed there); or the row before has no Super. Null otherwise.
 */
export function suggestedSuper(month: string, figures: BudgetFigures, b: BudgetFile): ReturnType<typeof superSumAt> {
  const sum = superSumAt(b, monthEndDay(month))
  if (sum === null) return null
  const tracked = b.people.filter((p) => b.superBalances.some((s) => s.person === p.id))
  if (sum.parts.length < tracked.length) return null
  const before = rowBefore(month, figures)
  if (!before || before.balances.super === null) return sum
  const newest = sum.parts.reduce((d, p) => (p.balance.date > d ? p.balance.date : d), '')
  return newest > before.date! ? sum : null
}

/** Whether the page offers the workbook's NetWorth sheet (D98): not yet offered, and nothing typed in. */
export function offersNetWorth(b: BudgetFile): boolean {
  return !b.netWorth.offered && netWorthBlank(netWorthOf(b))
}

/** "No thanks" to bringing in the workbook's NetWorth sheet: not offered again. */
export function declineNetWorthOffer(b: BudgetFile, now: string): BudgetFile {
  return answered(b, now)
}

/**
 * Brings in the NetWorth sheet (the page's offer, D49, D98), as the whole
 * import does: its month-ends in place of what's there (each onto the removed
 * list), and its settlement boxes.
 */
export function bringInNetWorth(b: BudgetFile, read: NetWorthInputs, now: string): BudgetFile {
  return {
    ...b,
    netWorth: storedNetWorth(read.settlement, now, true, b.netWorth.id),
    monthEnds: read.monthEnds.map((m) => storedMonthEnd(m, newId(), now)),
    removed: [...b.removed, ...b.monthEnds.map(({ id }) => ({ id, list: 'monthEnds' as const, changed: now }))],
  }
}
