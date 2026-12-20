// Importing ING's CSV export (design §4; D5, D12, D28, D31).
//
// The format, from Riley's own export (log §5): UTF-8, LF line endings,
// headings Date,Description,Credit,Debit,Balance; dates DD/MM/YYYY; rows
// newest first; a credit positive and a debit negative, exactly one of the two
// on each row; always two decimals, no $ or thousands commas; a description in
// quotes when it holds a comma. So it's read with a real CSV reader, not by
// splitting each line at its commas (05-explainers, "Reading a CSV file").
//
// Nothing here changes any data: readIngExport reads the file, planImport
// works out what an import would add (the preview), and the screens add it
// when Riley presses Add (transactions.ts, addImported).
import { newId } from './budget-file'
import { isDate } from './check'
import type { Transaction } from './types'

/** One row of a CSV file: its fields, and the line of the file it starts on (for messages). */
export interface CsvRow {
  fields: string[]
  line: number
}

/**
 * Reads CSV text into rows of fields, as the standard (RFC 4180) has it: a
 * field in double quotes may hold commas, line breaks, and a quote written
 * twice (""); lines end with LF or CRLF; a byte-order mark at the start is
 * dropped. A blank line is skipped. Fails on a quote that's never closed.
 */
export function readCsv(text: string): CsvRow[] {
  const s = text.replace(/^﻿/, '')
  const rows: CsvRow[] = []
  let fields: string[] = []
  let field = ''
  let quoted = false
  let line = 1
  let rowLine = 1
  // Whether the current row has anything yet (a blank line has nothing).
  let started = false

  const endField = () => {
    fields.push(field)
    field = ''
  }
  const endRow = () => {
    endField()
    if (started) rows.push({ fields, line: rowLine })
    fields = []
    started = false
  }

  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
        }
      } else {
        if (c === '\n') line++
        field += c
      }
      continue
    }
    if (!started) {
      if (c === '\n' || (c === '\r' && s[i + 1] === '\n')) {
        // A blank line.
        if (c === '\r') i++
        line++
        rowLine = line
        continue
      }
      started = true
      rowLine = line
    }
    if (c === '"' && field === '') {
      quoted = true
    } else if (c === ',') {
      endField()
    } else if (c === '\n' || (c === '\r' && s[i + 1] === '\n')) {
      if (c === '\r') i++
      endRow()
      line++
      rowLine = line
    } else {
      field += c
    }
  }
  if (quoted) throw new CsvProblem(`Line ${rowLine} opens a quote (") that's never closed`)
  if (started) endRow()
  return rows
}

export class CsvProblem extends Error {}

/** ING's headings, exactly. */
export const ING_HEADINGS = ['Date', 'Description', 'Credit', 'Debit', 'Balance'] as const

/** One row of ING's export, read. */
export interface IngRow {
  /** YYYY-MM-DD. */
  date: string
  description: string
  /** Whole cents: money in positive, out negative. */
  cents: number
  /** The account's balance after it, in whole cents. */
  balanceCents: number
  /** The file's line it came from. */
  line: number
}

export type IngRead = { ok: true; rows: IngRow[] } | { ok: false; problem: string }

/** A figure ING writes: an optional minus, digits, a point and exactly two decimals. */
const FIGURE = /^(-?)(\d+)\.(\d{2})$/

/**
 * Whole cents from a figure as written ("-45.20" is -4520). Worked out from
 * the digits themselves, never by multiplying a decimal by 100: a computer
 * holds 0.29 as a binary fraction a hair off it, and 0.29 × 100 isn't exactly 29
 * (05-explainers, "Money in whole cents").
 */
export function figureCents(text: string): number | null {
  const m = FIGURE.exec(text)
  if (!m) return null
  const value = Number(m[2]) * 100 + Number(m[3])
  if (!Number.isSafeInteger(value)) return null
  return m[1] === '-' ? -value : value
}

/**
 * Reads ING's export, checking every row. A row that isn't right refuses the
 * whole file, naming its line and what's wrong (never what it holds): an
 * import is all or nothing, so a file is never half brought in.
 */
export function readIngExport(text: string): IngRead {
  let rows: CsvRow[]
  try {
    rows = readCsv(text)
  } catch (e) {
    if (e instanceof CsvProblem) return { ok: false, problem: e.message }
    throw e
  }
  if (rows.length === 0) return { ok: false, problem: 'The file is empty' }
  const head = rows[0].fields
  if (head.length !== ING_HEADINGS.length || head.some((h, i) => h.trim() !== ING_HEADINGS[i])) {
    return { ok: false, problem: `This isn't an ING transactions export: its first line should be ${ING_HEADINGS.join(',')}` }
  }

  const read: IngRow[] = []
  for (const r of rows.slice(1)) {
    const at = `Line ${r.line}`
    if (r.fields.length !== 5) return { ok: false, problem: `${at} has ${r.fields.length} fields; each of ING's rows has 5` }
    const [dateText, description, credit, debit, balance] = r.fields.map((f, i) => (i === 1 ? f : f.trim()))
    const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateText)
    const date = d ? `${d[3]}-${d[2]}-${d[1]}` : ''
    if (!isDate(date)) return { ok: false, problem: `${at}: the date should be a real day written DD/MM/YYYY` }
    if ((credit === '') === (debit === '')) return { ok: false, problem: `${at} should have a Credit or a Debit, not ${credit === '' ? 'neither' : 'both'}` }
    let cents: number
    if (credit !== '') {
      const c = figureCents(credit)
      if (c === null || c < 0) return { ok: false, problem: `${at}: Credit should be an amount with two decimals, like 1234.56` }
      cents = c
    } else {
      const c = figureCents(debit)
      if (c === null || c > 0 || !debit.startsWith('-')) return { ok: false, problem: `${at}: Debit should be a negative amount with two decimals, like -45.20` }
      cents = c
    }
    const balanceCents = figureCents(balance)
    if (balanceCents === null) return { ok: false, problem: `${at}: Balance should be an amount with two decimals, like 1520.75 or -12.00` }
    read.push({ date, description, cents, balanceCents, line: r.line })
  }
  return { ok: true, rows: read }
}

/** What an import would do: the preview (design §4). */
export interface ImportPlan {
  /** The new transactions, oldest first, as they'd be stored. */
  toAdd: Transaction[]
  /** Rows already imported into this account (an overlapping export): skipped, so nothing counts twice (D31). */
  already: number
  /** Rows dated before tracking starts: skipped (D28). */
  beforeStart: number
  /**
   * The file's lines where the balance doesn't follow on from the row below
   * (the one before it in time): the balance before, plus this row's amount,
   * should be this row's balance. Not a refusal: it may mean the export is
   * missing a row, or the bank listed a day's rows in another order.
   */
  breaks: number[]
}

/** What makes two rows the same row: date, description, amount and balance (the account is the import's). */
const sameRow = (date: string, description: string, cents: number, balanceCents: number | null) => `${date}|${cents}|${balanceCents}|${description}`

/**
 * Works out what importing `rows` into `account` would add (design §4).
 *
 * A row is already imported when the account has one with the same date,
 * description, amount and balance. They're matched one for one: if the file
 * holds a row twice (two identical coffees, the balance the same both times
 * only if something else came between), and the account once, one is added.
 * `existing` is every transaction kept for the account, shown or not.
 * `now` stamps the new ones: their ID's time, and the import's (undo).
 */
export function planImport(rows: IngRow[], account: string, existing: Transaction[], trackingStart: string, now: string): ImportPlan {
  const have = new Map<string, number>()
  for (const t of existing) {
    if (t.account !== account || t.balanceCents === null) continue
    const k = sameRow(t.date, t.description, t.cents, t.balanceCents)
    have.set(k, (have.get(k) ?? 0) + 1)
  }

  const added: Transaction[] = []
  let already = 0
  let beforeStart = 0
  for (const r of rows) {
    if (r.date < trackingStart) {
      beforeStart++
      continue
    }
    const k = sameRow(r.date, r.description, r.cents, r.balanceCents)
    const n = have.get(k) ?? 0
    if (n > 0) {
      have.set(k, n - 1)
      already++
      continue
    }
    added.push({
      id: newId(),
      changed: now,
      date: r.date,
      description: r.description,
      cents: r.cents,
      account,
      balanceCents: r.balanceCents,
      imported: now,
      kind: 'unsorted',
      line: null,
      sortedBy: null,
    })
  }

  // ING lists newest first; RJPACC keeps them oldest first. Sorting by date
  // keeps each day's rows in the bank's order, reversed (the sort is stable).
  const toAdd = added.reverse().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  const breaks: number[] = []
  for (let i = 0; i + 1 < rows.length; i++) {
    const newer = rows[i]
    const older = rows[i + 1]
    if (older.balanceCents + newer.cents !== newer.balanceCents) breaks.push(newer.line)
  }
  return { toAdd, already, beforeStart, breaks }
}
