// The made-up workbooks (tests/fixtures), for the tests that check RJPACC's
// maths against Excel's own answers (step 1, design §9, D10).
//
//   const wb = madeUp()               // made-up-budget.xlsx: the check says Build reserve
//   const ready = madeUp('ready')     // made-up-budget-ready.xlsx: the check says Ready
//   wb.input('Spending!C5')           // a typed-in value (undefined if left blank)
//   wb.result('Summary!B15')          // what Excel worked out for a formula cell
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cellAt, isExcelError, readWorkbook, type CellValue, type Workbook } from '../../src/workbook/xlsx'

const fixtures = resolve(import.meta.dirname, '..', 'fixtures')
export const MADE_UP_FILES = {
  base: join(fixtures, 'made-up-budget.xlsx'),
  ready: join(fixtures, 'made-up-budget-ready.xlsx'),
}
export type Variant = keyof typeof MADE_UP_FILES

/**
 * The made-up ING exports (step 6), in ING's exact format, every name and
 * figure invented: January's runs 28 Dec 2026 to 20 Jan 2027, February's
 * 13 Jan to 5 Feb, so they overlap. Made by a script, kept as they are.
 * March's (step 7, written by hand the same way) runs 3 Feb to 8 Mar,
 * overlapping February's by two rows: a fee rebated the next day, a fee not
 * rebated, a second store of the made-up grocer, a café and its refund.
 */
export const MADE_UP_ING = {
  jan: readFileSync(join(fixtures, 'made-up-ing-jan.csv'), 'utf8'),
  feb: readFileSync(join(fixtures, 'made-up-ing-feb.csv'), 'utf8'),
  mar: readFileSync(join(fixtures, 'made-up-ing-mar.csv'), 'utf8'),
}

export interface MadeUp {
  workbook: Workbook
  /** A typed-in cell's value; undefined if blank. Fails on a formula cell. */
  input(ref: string): CellValue | undefined
  /** Excel's stored result of a formula cell. Fails on a typed-in cell or a missing result. */
  result(ref: string): CellValue
  /** Like result, for a figure: fails if it isn't a number. */
  figure(ref: string): number
}

const cache = new Map<Variant, MadeUp>()

export function madeUp(variant: Variant = 'base'): MadeUp {
  const known = cache.get(variant)
  if (known) return known
  const workbook = readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES[variant])))
  const result = (ref: string): CellValue => {
    const cell = cellAt(workbook, ref)
    if (cell?.formula === undefined) throw new Error(`${ref} isn't a formula`)
    if (cell.value === undefined) throw new Error(`${ref} has no stored result`)
    return cell.value
  }
  const made: MadeUp = {
    workbook,
    input(ref) {
      const cell = cellAt(workbook, ref)
      if (cell?.formula !== undefined) throw new Error(`${ref} is a formula, not an input`)
      return cell?.value
    },
    result,
    figure(ref) {
      const v = result(ref)
      if (typeof v !== 'number' || isExcelError(v)) throw new Error(`${ref} isn't a figure: ${JSON.stringify(v)}`)
      return v
    },
  }
  cache.set(variant, made)
  return made
}
