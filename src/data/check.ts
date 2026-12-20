// Reading a data file field by field, checking each is what it should be.
//
// A data file can be edited by hand in Notepad, damaged, or written by a newer
// RJPACC. Rather than guess, RJPACC refuses a file that isn't right and says
// where (budget.json › lines[3] › normal), and never saves over it (design §6).
// The messages name fields, never their contents.

/** What's wrong with a data file, in words for the screen. */
export class FileProblem extends Error {}

export type Obj = Record<string, unknown>

export function obj(v: unknown, where: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new FileProblem(`${where} should be a group of fields`)
  return v as Obj
}

export function list(o: Obj, key: string, where: string): unknown[] {
  const v = o[key]
  if (!Array.isArray(v)) throw new FileProblem(`${where} › ${key} should be a list`)
  return v
}

export function str(o: Obj, key: string, where: string): string {
  const v = o[key]
  if (typeof v !== 'string') throw new FileProblem(`${where} › ${key} should be text`)
  return v
}

export function num(o: Obj, key: string, where: string): number {
  const v = o[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new FileProblem(`${where} › ${key} should be a number`)
  return v
}

export function numOrNull(o: Obj, key: string, where: string): number | null {
  return o[key] === null ? null : num(o, key, where)
}

/** A whole number from min to max. */
export function whole(o: Obj, key: string, where: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  const v = num(o, key, where)
  if (!Number.isInteger(v) || v < min || v > max) throw new FileProblem(`${where} › ${key} should be a whole number from ${min}${max < Number.MAX_SAFE_INTEGER ? ` to ${max}` : ' up'}`)
  return v
}

export function bool(o: Obj, key: string, where: string): boolean {
  const v = o[key]
  if (typeof v !== 'boolean') throw new FileProblem(`${where} › ${key} should be true or false`)
  return v
}

export function oneOf<T extends string>(o: Obj, key: string, where: string, choices: readonly T[]): T {
  const v = o[key]
  if (typeof v !== 'string' || !(choices as readonly string[]).includes(v)) {
    throw new FileProblem(`${where} › ${key} should be one of: ${choices.join(', ')}`)
  }
  return v as T
}

/** Whether text is a real calendar date written YYYY-MM-DD. */
export function isDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

export function date(o: Obj, key: string, where: string): string {
  const v = o[key]
  if (!isDate(v)) throw new FileProblem(`${where} › ${key} should be a date (YYYY-MM-DD)`)
  return v
}

export function dateOrNull(o: Obj, key: string, where: string): string | null {
  return o[key] === null ? null : date(o, key, where)
}

/** A record's permanent ID and last-changed time (D13). */
export function stamps(o: Obj, where: string): { id: string; changed: string } {
  const id = str(o, 'id', where)
  if (id === '') throw new FileProblem(`${where} › id is empty`)
  const changed = str(o, 'changed', where)
  if (Number.isNaN(Date.parse(changed))) throw new FileProblem(`${where} › changed should be a time`)
  return { id, changed }
}

/** Fails if two records in one list share an ID. */
export function uniqueIds(records: { id: string }[], where: string): void {
  const seen = new Set<string>()
  records.forEach((r, i) => {
    if (seen.has(r.id)) throw new FileProblem(`${where}[${i}] has the same id as an earlier one`)
    seen.add(r.id)
  })
}

/** Each element of a list, read by `read` with its place in the list for messages. */
export function each<T>(o: Obj, key: string, where: string, read: (item: Obj, at: string) => T): T[] {
  const out = list(o, key, where).map((item, i) => {
    const at = `${where} › ${key}[${i}]`
    return read(obj(item, at), at)
  })
  return out
}

/** Each field of a group of fields keyed by ID (a closed month's lines, by line ID), read by `read`. */
export function entries<T>(o: Obj, key: string, where: string, read: (item: Obj, at: string) => T): Record<string, T> {
  const group = obj(o[key], `${where} › ${key}`)
  return Object.fromEntries(
    Object.entries(group).map(([id, item]) => {
      const at = `${where} › ${key} › ${id}`
      return [id, read(obj(item, at), at)]
    }),
  )
}

/** Whether text is a month written YYYY-MM. */
export function isMonth(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
}

/** The file's format number: refuses one from a newer RJPACC (or an unknown one). */
export function format(o: Obj, where: string, known: number): number {
  const v = o.format
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new FileProblem(`${where} has no format number, so it may not be an RJPACC file`)
  if (v > known) throw new FileProblem(`${where} was saved by a newer RJPACC (format ${v}; this one reads format ${known})`)
  return v
}

export type Parsed<T> = { ok: true; file: T } | { ok: false; problem: string }

/** Parses text as JSON and hands it to `read`, turning any problem into words. */
export function parseWith<T>(text: string, name: string, read: (raw: Obj) => T): Parsed<T> {
  let raw: unknown
  try {
    // Some Windows editors put a byte-order mark at the start of a file saved as UTF-8: not part of the JSON.
    raw = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    return { ok: false, problem: `${name} isn't readable: it isn't complete, valid JSON` }
  }
  try {
    return { ok: true, file: read(obj(raw, name)) }
  } catch (e) {
    if (e instanceof FileProblem) return { ok: false, problem: e.message }
    throw e
  }
}
