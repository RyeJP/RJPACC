// transactions-YYYY.json: one year's transactions (design §6). About 2,000 a
// year is about half a megabyte, so a file per year keeps each save small.
// Step 3 gave the file; step 6 types transactions in and imports them, and
// adds each one's import time and the file's removed list (D58), and step 7
// what sorted each one (a rule, a fee pair, or by hand), all read as "none"
// from an older file, so the format number stays 1.
import { date, each, FileProblem, format, oneOf, parseWith, stamps, str, uniqueIds, whole, type Obj, type Parsed } from './check'
import { FORMAT, PAIR, TRANSACTION_KINDS, type RemovedTransaction, type Transaction, type TransactionsFile } from './types'

export function transactionsFile(year: number): string {
  return `transactions-${year}.json`
}

export function emptyYear(year: number): TransactionsFile {
  return { format: FORMAT, year, transactions: [], removed: [] }
}

export function serializeYear(f: TransactionsFile): string {
  return JSON.stringify(f, null, 2) + '\n'
}

/** Whole cents, positive or negative. */
function cents(o: Obj, key: string, at: string): number {
  return whole(o, key, at, -Number.MAX_SAFE_INTEGER)
}

/** Reads a year's file, checking every field and that each date is in that year. */
export function parseYear(text: string, year: number): Parsed<TransactionsFile> {
  const name = transactionsFile(year)
  return parseWith(text, name, (o) => {
    format(o, name, FORMAT)
    if (o.year !== year) throw new FileProblem(`${name} › year should be ${year}`)
    const transactions = each(o, 'transactions', name, (r, at): Transaction => {
      // The fields in the order a new transaction has them, so a file read back and saved keeps its text.
      const t: Transaction = {
        ...stamps(r, at),
        date: date(r, 'date', at),
        description: str(r, 'description', at),
        cents: cents(r, 'cents', at),
        account: str(r, 'account', at),
        balanceCents: r.balanceCents === null ? null : cents(r, 'balanceCents', at),
        imported: r.imported === undefined || r.imported === null ? null : time(r, 'imported', at),
        kind: oneOf(r, 'kind', at, TRANSACTION_KINDS),
        line: r.line === null ? null : str(r, 'line', at),
        sortedBy: r.sortedBy === undefined || r.sortedBy === null ? null : str(r, 'sortedBy', at),
      }
      if (!t.date.startsWith(`${year}-`)) throw new FileProblem(`${at} › date isn't in ${year}`)
      if ((t.kind === 'spending') !== (t.line !== null)) throw new FileProblem(`${at} › line should be set for spending, and only for spending`)
      if (t.kind === 'unsorted' && t.sortedBy !== null) throw new FileProblem(`${at} › sortedBy should be null for one that isn't sorted`)
      if (t.sortedBy === PAIR && t.kind !== 'not-spending') throw new FileProblem(`${at} › a fee or rebate paired (sortedBy "${PAIR}") should be not-spending`)
      return t
    })
    uniqueIds(transactions, `${name} › transactions`)
    const removed =
      o.removed === undefined ? [] : each(o, 'removed', name, (r, at): RemovedTransaction => stamps(r, at))
    return { format: FORMAT, year, transactions, removed }
  })
}

/**
 * An import's time, exactly as RJPACC writes it (2027-01-05T09:30:00.000Z):
 * the latest import is found by comparing these as text, so a time written
 * any other way would sort wrongly.
 */
function time(o: Obj, key: string, at: string): string {
  const v = str(o, key, at)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) || Number.isNaN(Date.parse(v))) throw new FileProblem(`${at} › ${key} should be a time`)
  return v
}
