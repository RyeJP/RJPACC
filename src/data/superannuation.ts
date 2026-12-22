// Super in budget.json (step 15b; design §5; log §30, D104–D110): each
// person's balances, typed from the fund's statement or app, each person's
// settings for the projection, and the household's inflation. The maths is
// the engine's (src/engine/superannuation.ts); this is the part that knows
// the file, and what each box may hold.
import { superProjection, type SuperProjection } from '../engine'
import { NEW_SUPER_SETTINGS, type SuperSettings } from '../engine/types'
import { addRecord, changeRecord, INFLATION_RANGE, removeRecord, storedSuper, SUPER_RANGES } from './budget-file'
import { isDate, isMonth } from './check'
import type { BudgetFile, StoredSuperBalance } from './types'

export type SuperBox = keyof SuperSettings
/** The boxes that hold a figure: all but the month of birth. */
export type SuperFigureBox = Exclude<SuperBox, 'born'>

/** A person's settings: their record's, or, with none yet, the starting ones (67 and 12%, D105). */
export function superSettingsOf(b: BudgetFile, person: string): SuperSettings {
  const r = b.superPeople.find((s) => s.person === person)
  if (!r) return { ...NEW_SUPER_SETTINGS }
  const { born, retireAge, salary, employerRate, salarySacrifice, afterTax, fees, annualReturn, salaryGrowth } = r
  return { born, retireAge, salary, employerRate, salarySacrifice, afterTax, fees, annualReturn, salaryGrowth }
}

/** Why the month of birth can't be this, in words for the screen; null if it can. Blank, or a month from 1900 up to this one. */
export function bornProblem(month: string | null, today: string): string | null {
  if (month === null) return null
  if (!isMonth(month)) return 'A month, like 1990-06'
  if (month < '1900-01' || month > today.slice(0, 7)) return 'A month of birth from 1900, not after this month'
  return null
}

/**
 * Why a figure box can't hold this, in words for the screen; null if it can
 * (D110). Blank is always fine: a blank amount or rate counts as 0.
 */
export function superProblem(box: SuperFigureBox, value: number | null): string | null {
  if (value === null) return null
  const { min, max } = SUPER_RANGES[box]
  if (!Number.isFinite(value)) return box === 'retireAge' ? 'A whole number of years' : 'A figure'
  switch (box) {
    case 'retireAge':
      return Number.isInteger(value) && value >= min && value <= max ? null : 'A whole number of years from 50 to 80'
    case 'employerRate':
      return value >= min && value <= max ? null : 'A rate from 0% to 100%'
    case 'annualReturn':
      return value >= min && value <= max ? null : 'A return from −99% to 100% a year'
    case 'salaryGrowth':
      return value >= min && value <= max ? null : 'From −20% to 20% a year'
    default:
      if (value < min) return "An amount can't be below zero"
      return value > max ? 'At most $100,000,000 a year' : null
  }
}

/** Why inflation can't be this; null if it can: blank (counts as 0%), or −10% to 20% a year. */
export function inflationProblem(value: number | null): string | null {
  if (value === null) return null
  return Number.isFinite(value) && value >= INFLATION_RANGE.min && value <= INFLATION_RANGE.max ? null : 'From −10% to 20% a year'
}

/**
 * Changes one of a person's settings. Their record is made the first time,
 * from the starting settings. Fails, changing nothing, if the box can't hold
 * the value or the person isn't one of the people.
 */
export function changeSuperSetting<K extends SuperBox>(b: BudgetFile, person: string, box: K, value: SuperSettings[K], today: string, now: string): BudgetFile {
  if (!b.people.some((p) => p.id === person)) throw new Error('That person isn’t one of the people')
  const problem = box === 'born' ? bornProblem(value as string | null, today) : superProblem(box as SuperFigureBox, value as number | null)
  if (problem) throw new Error(`Super's ${box}: ${problem}`)
  const record = b.superPeople.find((s) => s.person === person)
  if (record) return changeRecord(b, 'superPeople', record.id, { [box]: value } as Partial<SuperSettings>, now)
  return addRecord(b, 'superPeople', { person, ...NEW_SUPER_SETTINGS, [box]: value }, now)
}

/** Changes the household's inflation (D107). */
export function changeInflation(b: BudgetFile, value: number | null, now: string): BudgetFile {
  const problem = inflationProblem(value)
  if (problem) throw new Error(`Inflation: ${problem}`)
  return { ...b, super: storedSuper(value, now, b.super.id) }
}

/** A balance's own fields, as the dialog gives them. */
export interface SuperBalanceFields {
  person: string
  /** YYYY-MM-DD. */
  date: string
  /** Null while the box is blank. */
  amount: number | null
}

export type SuperBalanceProblems = Partial<Record<keyof SuperBalanceFields, string>>

/**
 * Why a balance can't be saved, box by box; empty if it can (D104): one of
 * the people; a day up to today, not one that person already has a balance
 * for; an amount from 0 in dollars and cents (one already held is kept as it
 * is, so a balance opened and saved unchanged stays as it was).
 */
export function superBalanceProblems(f: SuperBalanceFields, b: BudgetFile, today: string, id: string | null = null): SuperBalanceProblems {
  const was = id === null ? undefined : b.superBalances.find((s) => s.id === id)
  const out: SuperBalanceProblems = {}
  const person = b.people.find((p) => p.id === f.person)
  if (!person) out.person = 'Choose whose super it is'
  if (!isDate(f.date)) out.date = 'A date is needed'
  else if (f.date > today) out.date = 'Not after today: a balance is what the fund said'
  else if (person && b.superBalances.some((s) => s.person === f.person && s.date === f.date && s.id !== id)) {
    out.date = `${person.name} already has a balance on that day: open it from the table to change it`
  }
  if (f.amount === null) out.amount = 'An amount is needed'
  else if (f.amount !== was?.amount) {
    if (!Number.isFinite(f.amount) || f.amount < 0) out.amount = "A balance can't be below zero"
    else if (Number(f.amount.toFixed(2)) !== f.amount) out.amount = 'Dollars and cents: at most two decimals'
  }
  return out
}

function checked(f: SuperBalanceFields, b: BudgetFile, today: string, id: string | null): Omit<StoredSuperBalance, 'id' | 'changed'> {
  const problem = Object.values(superBalanceProblems(f, b, today, id))[0]
  if (problem) throw new Error(problem)
  return { person: f.person, date: f.date, amount: f.amount! }
}

/** Adds a balance. Fails with the problem if it isn't right. */
export function addSuperBalance(b: BudgetFile, f: SuperBalanceFields, today: string, now: string): BudgetFile {
  return addRecord(b, 'superBalances', checked(f, b, today, null), now)
}

/** Changes a balance. */
export function changeSuperBalance(b: BudgetFile, id: string, f: SuperBalanceFields, today: string, now: string): BudgetFile {
  return changeRecord(b, 'superBalances', id, checked(f, b, today, id), now)
}

/** Removes a balance, onto the removed list (D52). */
export function removeSuperBalance(b: BudgetFile, id: string, now: string): BudgetFile {
  return removeRecord(b, 'superBalances', id, now)
}

/** A person's balances, newest first. */
export function balancesOf(b: BudgetFile, person: string): StoredSuperBalance[] {
  return b.superBalances.filter((s) => s.person === person).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0))
}

/** A person's newest balance on or before a day (YYYY-MM-DD); null if none. */
export function superAt(b: BudgetFile, person: string, day: string): StoredSuperBalance | null {
  return balancesOf(b, person).find((s) => s.date <= day) ?? null
}

/**
 * The people's super by a day (D108): each person's newest balance on or
 * before it, added up, with whose went in. Null if no one has one by then.
 */
export function superSumAt(b: BudgetFile, day: string): { total: number; parts: { person: string; balance: StoredSuperBalance }[] } | null {
  const parts = b.people.flatMap((p) => {
    const balance = superAt(b, p.id, day)
    return balance ? [{ person: p.id, balance }] : []
  })
  if (parts.length === 0) return null
  // In whole cents, so two balances to the cent add up to the cent.
  return { total: parts.reduce((sum, p) => sum + Math.round(p.balance.amount * 100), 0) / 100, parts }
}

/**
 * A person's projection from their newest balance (D105, D110), in today's
 * dollars at the household's inflation (D107); null while they have no
 * balance.
 */
export function superFor(b: BudgetFile, person: string, today: string): SuperProjection | null {
  const newest = balancesOf(b, person)[0]
  if (!newest) return null
  return superProjection(superSettingsOf(b, person), { date: newest.date, amount: newest.amount }, today, b.super.inflation)
}
