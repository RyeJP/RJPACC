// Step 9: the bills calendar against Excel's own Bills sheet (D10). Each
// made-up workbook is imported as the app imports it (its lines, and each
// bill's first due month from Bills column C, with one annual bill left
// unscheduled, D37); then every Bills formula is compared with Excel's
// result, to half a cent: each row's amount each time (D) and its twelve
// months (E to P), each month's total (row 46) and the value still
// unscheduled (D47). Only the copied names, frequencies and year aren't.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { billsCalendar, type DatedLine } from '../src/engine'
import { importWorkbook } from '../src/workbook/import'
import { cellAt, columnName } from '../src/workbook/xlsx'
import { MADE_UP_FILES, madeUp } from './helpers/made-up'

/** Half a cent, as the plan asks (design §9). */
const CLOSE = 0.005
const FIRST_ROW = 5
const LAST_ROW = 45

describe.each(['base', 'ready'] as const)('the bills calendar on the made-up workbook (%s)', (variant) => {
  const wb = madeUp(variant)
  const r = importWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES[variant])))
  if (!r.ok) throw new Error(r.problem)
  const { inputs, firstDue } = r.read
  // The reader's IDs name each line's row ("Spending!21"), as Bills column A's formulas do.
  const lines: DatedLine[] = inputs.lines.map((l) => ({ ...l, firstDue: firstDue[l.id] ?? null }))
  const calendar = billsCalendar(lines, inputs.settings.trackingPlan)

  /** Formulas on Bills not compared, each with why. */
  const notCompared: Record<string, string> = { 'Bills!A4': 'the calendar year, copied from Summary' }
  for (let row = FIRST_ROW; row <= LAST_ROW; row++) {
    notCompared[`Bills!A${row}`] = "a line's name, copied from Spending or Subscriptions"
    notCompared[`Bills!B${row}`] = "a line's frequency, copied from Spending or Subscriptions"
  }

  // What each compared formula should hold.
  const expected = new Map<string, number>()
  for (let row = FIRST_ROW; row <= LAST_ROW; row++) {
    const source = /(Spending|Subscriptions)!A(\d+)/.exec(cellAt(wb.workbook, `Bills!A${row}`)?.formula ?? '')
    if (!source) throw new Error(`Bills!A${row} doesn't name its line`)
    const bill = calendar.bills.find((b) => b.line.id === `${source[1]}!${source[2]}`)
    expected.set(`Bills!D${row}`, bill?.each ?? 0)
    for (let m = 1; m <= 12; m++) expected.set(`Bills!${columnName(4 + m)}${row}`, bill?.months.includes(m) ? bill.each : 0)
  }
  for (let m = 1; m <= 12; m++) expected.set(`Bills!${columnName(4 + m)}46`, calendar.byMonth[m - 1])
  expected.set('Bills!D47', calendar.unscheduled.total)

  it("gives Excel's result for every Bills formula", () => {
    const wrong: string[] = []
    for (const [ref, want] of expected) {
      const excel = cellAt(wb.workbook, ref)?.value
      if (typeof excel !== 'number' || Math.abs(excel - want) > CLOSE) wrong.push(`${ref}: RJPACC ${want}, Excel ${JSON.stringify(excel)}`)
    }
    expect(wrong).toEqual([])
  })

  it('leaves no Bills formula unchecked but those listed', () => {
    const unchecked = Object.entries(wb.workbook.sheets.Bills)
      .filter(([address, cell]) => cell.formula !== undefined && !expected.has(`Bills!${address}`) && !(`Bills!${address}` in notCompared))
      .map(([address]) => address)
    expect(unchecked).toEqual([])
    for (const ref of [...Object.keys(notCompared), ...expected.keys()]) expect(cellAt(wb.workbook, ref)?.formula, ref).toBeDefined()
  })

  it('compares figures, not only blanks: scheduled bills, quarterly and annual, and one left unscheduled', () => {
    expect(calendar.bills.some((b) => b.frequency === 'quarterly' && b.firstDue !== null)).toBe(true)
    expect(calendar.bills.some((b) => b.frequency === 'annual' && b.firstDue !== null)).toBe(true)
    expect(calendar.unscheduled.bills.length).toBeGreaterThan(0)
    expect(calendar.unscheduled.total).toBeGreaterThan(0)
    expect(calendar.byMonth.filter((v) => v > 0).length).toBe(12)
    expect([...expected.values()].filter((v) => v > CLOSE).length).toBeGreaterThan(30)
  })

  it("adds up: the months' totals and what's unscheduled make the bills' year", () => {
    const year = calendar.bills.reduce((s, b) => s + b.perYear, 0)
    expect(calendar.scheduled + calendar.unscheduled.total).toBeCloseTo(year, 9)
  })
})
