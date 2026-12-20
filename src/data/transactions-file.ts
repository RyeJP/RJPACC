// transactions-YYYY.json: one year's transactions (design §6). About 2,000 a
// year is about half a megabyte, so a file per year keeps each save small.
// Step 6 types transactions in and imports them; step 3 gives the file.
import { date, each, FileProblem, format, oneOf, parseWith, stamps, str, uniqueIds, whole, type Obj, type Parsed } from './check'
import { FORMAT, TRANSACTION_KINDS, type Transaction, type TransactionsFile } from './types'

export function transactionsFile(year: number): string {
  return `transactions-${year}.json`
}

export function emptyYear(year: number): TransactionsFile {
  return { format: FORMAT, year, transactions: [] }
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
      const t: Transaction = {
        ...stamps(r, at),
        date: date(r, 'date', at),
        description: str(r, 'description', at),
        cents: cents(r, 'cents', at),
        account: str(r, 'account', at),
        balanceCents: r.balanceCents === null ? null : cents(r, 'balanceCents', at),
        kind: oneOf(r, 'kind', at, TRANSACTION_KINDS),
        line: r.line === null ? null : str(r, 'line', at),
      }
      if (!t.date.startsWith(`${year}-`)) throw new FileProblem(`${at} › date isn't in ${year}`)
      if ((t.kind === 'spending') !== (t.line !== null)) throw new FileProblem(`${at} › line should be set for spending, and only for spending`)
      return t
    })
    uniqueIds(transactions, `${name} › transactions`)
    return { format: FORMAT, year, transactions }
  })
}
