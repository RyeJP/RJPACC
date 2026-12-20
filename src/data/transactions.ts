// The transactions kept in the year files (design §4, §6): which years are
// open, and every change to them, as plain functions with no screen and no
// files (the screens call them; App.tsx saves each year that changed).
//
// Each change returns new year files; a year it doesn't touch is the same
// object as before, which is how App knows which files to save.
//
// - Typed in (D5): added, changed and removed freely.
// - Imported (D58): the bank's date, description, amount and account stay as
//   they are; only what it is can change. The latest import can be undone as
//   a whole.
// - What it is, chosen in a dialog, is by hand: sortedBy null, and no rule
//   changes it after (D62). The rules and fee pairs are rules.ts's.
// - Tracking starts (D56): transactions before it are kept, but not shown and
//   not counted.
import { isDate } from './check'
import { newId } from './budget-file'
import { transactionsFile } from './transactions-file'
import type { Transaction, TransactionKind, TransactionsFile } from './types'

/** The open year files, by year. */
export type Years = Readonly<Record<number, TransactionsFile>>

/**
 * The years to open: tracking start's year to this year (D56), and every year
 * that has a file (`onDisk`), so a transaction kept before tracking starts is
 * still known (removing its line or account has to know about it).
 */
export function yearsToLoad(trackingStart: string, today: string, onDisk: number[] = []): number[] {
  const first = Number(trackingStart.slice(0, 4))
  const last = Math.max(first, Number(today.slice(0, 4)))
  const range = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  return [...new Set([...onDisk, ...range])].sort((a, b) => a - b)
}

/** Every transaction kept, shown or not, oldest first. */
export function allTransactions(years: Years): Transaction[] {
  return Object.keys(years)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((y) => years[y].transactions)
}

/** The transactions shown: from tracking start on (D56), oldest first. */
export function shownTransactions(years: Years, trackingStart: string): Transaction[] {
  return allTransactions(years).filter((t) => t.date >= trackingStart)
}

/** How many are kept but hidden, being before tracking starts. */
export function hiddenBefore(years: Years, trackingStart: string): number {
  return allTransactions(years).filter((t) => t.date < trackingStart).length
}

/** What a transaction is: its kind, and its line when it's spending. */
export type What = { kind: Exclude<TransactionKind, 'spending'> } | { kind: 'spending'; line: string }

/** A typed-in transaction's fields (D5, D57). */
export interface TypedFields {
  date: string
  description: string
  cents: number
  account: string
  what: What
}

/** A typed-in transaction's date: a real day, from tracking start to today. */
export function dateProblem(date: string, trackingStart: string, today: string): string | null {
  if (!isDate(date)) return 'A date is needed'
  if (date < trackingStart) return 'The date is before tracking starts'
  if (date > today) return "The date is after today: transactions are what's happened"
  return null
}

/** Checks a typed-in transaction's fields; says what's wrong, in words for the screen. */
export function typedProblem(f: TypedFields, trackingStart: string, today: string): string | null {
  const d = dateProblem(f.date, trackingStart, today)
  if (d) return d
  if (f.description.trim() === '') return 'A description is needed'
  if (!Number.isSafeInteger(f.cents) || f.cents === 0) return 'An amount is needed'
  if (f.account === '') return 'An account is needed'
  return null
}

const yearOf = (date: string) => Number(date.slice(0, 4))

/** The year's file, open; fails if it isn't (it may not be readable: App says why at the top). */
function yearFile(years: Years, year: number): TransactionsFile {
  const f = years[year]
  if (!f) throw new Error(`${transactionsFile(year)} isn't open`)
  return f
}

/** Keeps a year's transactions in date order; a day's keep the order they came in (the sort is stable). */
const byDate = (list: Transaction[]) => [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

/** Finds a transaction by ID: its year and the transaction. Fails on an unknown ID. */
function find(years: Years, id: string): { year: number; t: Transaction } {
  for (const y of Object.keys(years).map(Number)) {
    const t = years[y].transactions.find((x) => x.id === id)
    if (t) return { year: y, t }
  }
  throw new Error(`No transaction has the id ${id}`)
}

/** What it is, chosen by hand in its dialog: no rule changes it after (D62). */
const whatFields = (what: What) => ({ kind: what.kind, line: what.kind === 'spending' ? what.line : null, sortedBy: null })

/** Adds a typed-in transaction (D5). */
export function addTransaction(years: Years, f: TypedFields, now: string): Years {
  const y = yearOf(f.date)
  const file = yearFile(years, y)
  const t: Transaction = {
    id: newId(),
    changed: now,
    date: f.date,
    description: f.description.trim(),
    cents: f.cents,
    account: f.account,
    balanceCents: null,
    imported: null,
    ...whatFields(f.what),
  }
  return { ...years, [y]: { ...file, transactions: byDate([...file.transactions, t]) } }
}

/**
 * Changes a typed-in transaction, moving it to another year's file if its date
 * moves there. What it is stays sorted by its rule or pair unless it's chosen
 * differently here (then it's by hand, D62).
 */
export function changeTransaction(years: Years, id: string, f: TypedFields, now: string): Years {
  const { year, t } = find(years, id)
  if (t.imported !== null) throw new Error("An imported transaction's date, description, amount and account are the bank's, and stay as they are")
  const what = whatFields(f.what)
  const same = what.kind === t.kind && what.line === t.line
  const changed: Transaction = { ...t, changed: now, date: f.date, description: f.description.trim(), cents: f.cents, account: f.account, ...what, sortedBy: same ? t.sortedBy : null }
  const to = yearOf(f.date)
  if (to === year) {
    const file = years[year]
    return { ...years, [year]: { ...file, transactions: byDate(file.transactions.map((x) => (x.id === id ? changed : x))) } }
  }
  const target = yearFile(years, to)
  const from = years[year]
  return {
    ...years,
    [year]: { ...from, transactions: from.transactions.filter((x) => x.id !== id) },
    [to]: { ...target, transactions: byDate([...target.transactions, changed]) },
  }
}

/** Changes only what a transaction is: the one change an imported row takes (D57, D58). */
export function changeWhat(years: Years, id: string, what: What, now: string): Years {
  const { year, t } = find(years, id)
  const file = years[year]
  return { ...years, [year]: { ...file, transactions: file.transactions.map((x) => (x.id === id ? { ...t, changed: now, ...whatFields(what) } : x)) } }
}

/** Removes a typed-in transaction, noting it on its year's removed list (D52's pattern). */
export function removeTransaction(years: Years, id: string, now: string): Years {
  const { year, t } = find(years, id)
  if (t.imported !== null) throw new Error("An imported transaction can't be removed by itself; the latest import can be undone as a whole")
  const file = years[year]
  return { ...years, [year]: { ...file, transactions: file.transactions.filter((x) => x.id !== id), removed: [...file.removed, { id, changed: now }] } }
}

/** Adds an import's new transactions (planImport's toAdd), each to its year's file. */
export function addImported(years: Years, added: Transaction[]): Years {
  const out: Record<number, TransactionsFile> = { ...years }
  const byYear = new Map<number, Transaction[]>()
  for (const t of added) byYear.set(yearOf(t.date), [...(byYear.get(yearOf(t.date)) ?? []), t])
  for (const [y, list] of byYear) {
    const file = yearFile(out, y)
    out[y] = { ...file, transactions: byDate([...file.transactions, ...list]) }
  }
  return out
}

/** The latest import still kept: when, how many rows it added, and into which account; null if none. */
export interface LatestImport {
  at: string
  count: number
  account: string
}

export function latestImport(years: Years): LatestImport | null {
  let latest: LatestImport | null = null
  for (const t of allTransactions(years)) {
    if (t.imported === null) continue
    if (!latest || t.imported > latest.at) latest = { at: t.imported, count: 1, account: t.account }
    else if (t.imported === latest.at) latest.count++
  }
  return latest
}

/** Undoes an import: every row it added goes, onto the removed lists (D58). */
export function undoImport(years: Years, at: string, now: string): Years {
  const out: Record<number, TransactionsFile> = { ...years }
  for (const y of Object.keys(years).map(Number)) {
    const file = years[y]
    const going = file.transactions.filter((t) => t.imported === at)
    if (going.length === 0) continue
    out[y] = {
      ...file,
      transactions: file.transactions.filter((t) => t.imported !== at),
      removed: [...file.removed, ...going.map((t) => ({ id: t.id, changed: now }))],
    }
  }
  return out
}

/** How many transactions are sorted to a budget line. */
export function sortedTo(years: Years, line: string): number {
  return allTransactions(years).filter((t) => t.line === line).length
}

/** A removed line's transactions go back to Not sorted. */
export function unsortLine(years: Years, line: string, now: string): Years {
  const out: Record<number, TransactionsFile> = { ...years }
  for (const y of Object.keys(years).map(Number)) {
    const file = years[y]
    if (!file.transactions.some((t) => t.line === line)) continue
    out[y] = { ...file, transactions: file.transactions.map((t) => (t.line === line ? { ...t, changed: now, kind: 'unsorted', line: null, sortedBy: null } : t)) }
  }
  return out
}

/** How many transactions an account has: one with any can't be removed. */
export function inAccount(years: Years, account: string): number {
  return allTransactions(years).filter((t) => t.account === account).length
}

/** A month's transactions (month YYYY-MM), newest first. */
export function inMonth(list: Transaction[], month: string): Transaction[] {
  return list.filter((t) => t.date.startsWith(`${month}-`)).reverse()
}

/** Transactions whose description holds the text, any case, newest first (D59: every month). */
export function search(list: Transaction[], text: string): Transaction[] {
  const words = text.trim().toLowerCase()
  if (words === '') return []
  return list.filter((t) => t.description.toLowerCase().includes(words)).reverse()
}
