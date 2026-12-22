// Step 1: the made-up workbooks (tests/fixtures), made by
// scripts/made-up-workbook/make.ts from inputs.json and recalculated by Excel
// (design §9, D10). The tests never read Riley's real workbook: the script's
// own leak check does that when the files are made.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { strFromU8 } from 'fflate'
import { describe, expect, it } from 'vitest'
import {
  bigLiterals,
  cellsFor,
  cleanParts,
  isTemplateLimit,
  leaks,
  numbersIn,
  type InputsFile,
  type ToReplace,
} from '../scripts/made-up-workbook/make'
import { isExcelError, readWorkbook, splitRef } from '../src/workbook/xlsx'
import { madeUp, type Variant } from './helpers/made-up'
import { tinyXlsx } from './helpers/tiny-xlsx'

const root = resolve(import.meta.dirname, '..')
const inputs: InputsFile = JSON.parse(readFileSync(join(root, 'scripts/made-up-workbook/inputs.json'), 'utf8'))

/** How many formulas the template has: Riley's workbook as read on 2026-12-20 (log §12). */
const TEMPLATE_FORMULAS = 6844

describe.each(['base', 'ready'] as Variant[])('the made-up workbook (%s)', (variant) => {
  const wb = madeUp(variant)
  const cells = Object.values(wb.workbook.sheets).flatMap((s) => Object.values(s))
  const formulas = cells.filter((c) => c.formula !== undefined)

  it('holds every made-up input from inputs.json', () => {
    for (const [ref, want] of Object.entries(cellsFor(inputs, variant))) {
      const { sheet, address } = splitRef(ref)
      const cell = wb.workbook.sheets[sheet][address]
      if (want === null) expect(cell?.value, ref).toBeUndefined()
      else if (typeof want === 'string' && want.startsWith('=')) expect(`=${cell?.formula}`, ref).toBe(want)
      else if (typeof want === 'number') expect(cell?.value, ref).toBeCloseTo(want, 9)
      else expect(cell?.value, ref).toBe(want)
    }
  })

  it("has every one of the template's formulas, each with Excel's result and none an error", () => {
    expect(formulas).toHaveLength(TEMPLATE_FORMULAS)
    expect(formulas.filter((c) => c.value === undefined)).toEqual([])
    expect(formulas.filter((c) => isExcelError(c.value))).toEqual([])
  })

  it('is a believable budget: funded, with the cash flow adding up', () => {
    expect(wb.result('Purchase!B29')).toBe('Funded')
    // Supermarket: $165 a week is 165 × 52 ÷ 12 a month.
    expect(wb.figure('Spending!F5')).toBeCloseTo((165 * 52) / 12, 9)
    for (const col of ['B', 'C', 'D']) {
      const left = wb.figure(`Summary!${col}10`)
      expect(left, `${col}: left before transfers`).toBeCloseTo(wb.figure(`Summary!${col}5`) - wb.figure(`Summary!${col}9`), 9)
      expect(left, `${col}: something left each month`).toBeGreaterThan(0)
    }
    expect(wb.figure('Actuals!D3')).toBe(4) // January to April closed
    expect(wb.figure('Bills!D47')).toBe(396) // home contents cover, left unscheduled
    expect(wb.result('NetWorth!I10')).toBe('') // May is missing a balance
  })

  it('says who made it, and nothing about who saved it or where', () => {
    const parts = wb.workbook.parts
    expect(strFromU8(parts['docProps/core.xml'])).toContain('<dc:creator>RJPACC test fixture</dc:creator>')
    expect(strFromU8(parts['docProps/core.xml'])).not.toMatch(/lastModifiedBy/)
    expect(strFromU8(parts['docProps/app.xml'])).not.toMatch(/Company|Manager/)
    expect(strFromU8(parts['xl/workbook.xml'])).not.toMatch(/absPath|[A-Za-z]:\\/)
  })
})

describe('the two variants', () => {
  it('Build reserve: the top-up takes what is above the buffer; no ETFs or extra repayments', () => {
    const wb = madeUp('base')
    expect(wb.result('Summary!B30')).toBe('Build reserve')
    expect(wb.figure('Summary!C13')).toBeCloseTo(wb.figure('Summary!C12'), 9)
    for (const ref of ['Summary!B15', 'Summary!C15', 'Summary!B16', 'Summary!C16']) expect(wb.figure(ref), ref).toBe(0)
  })

  it('Ready: no top-up; ETFs up to the target, then extra repayments (never in the Emergency plan)', () => {
    const wb = madeUp('ready')
    expect(wb.result('Summary!B30')).toBe('Ready')
    expect(wb.figure('Summary!C13')).toBe(0)
    expect(wb.figure('Summary!C15')).toBeCloseTo(600, 9) // Frugal: the full ETF target
    expect(wb.figure('Summary!C16')).toBeCloseTo(wb.figure('Summary!C12') - 600, 9)
    expect(wb.figure('Summary!D15')).toBe(0)
    expect(wb.figure('Summary!D16')).toBe(0)
  })

  it("differ only in the reserve ledger, Redraw's three overrides (step 12) and Investing's inputs (step 15)", () => {
    const set = ['Redraw!B5', 'Redraw!B9', 'Redraw!B15', 'Investing!B5', 'Investing!B6', 'Investing!B7']
    expect(Object.keys(inputs.ready).every((ref) => ref.startsWith('Reserve!') || set.includes(ref))).toBe(true)
    expect(set.every((ref) => ref in inputs.ready)).toBe(true)
  })
})

// The leak check itself, on tiny workbooks standing in for a real one.
describe('the leak check', () => {
  const real = readWorkbook(
    tinyXlsx({
      S: `<row r="1"><c r="A1"><v>1234.5</v></c><c r="B1" t="inlineStr"><is><t>Harp lessons</t></is></c>
          <c r="C1" t="inlineStr"><is><t>Weekly</t></is></c><c r="D1"><v>0</v></c><c r="E1"><v>2027</v></c></row>
          <row r="2"><c r="A2" t="inlineStr"><is><t>Enter 1 to 30 years.</t></is></c></row>`,
    }),
  )
  const personal: ToReplace[] = [
    { ref: 'S!A1', why: 'input', value: 1234.5 },
    { ref: 'S!B1', why: 'name', value: 'Harp lessons' },
    { ref: 'S!C1', why: 'input', value: 'Weekly' },
    { ref: 'S!D1', why: 'input', value: 0 },
    { ref: 'S!E1', why: 'input', value: 2027 },
  ]
  const rules: InputsFile = { sameAsReal: { 'S!E1': 'the year' }, base: {}, ready: {} }
  const check = (sheetData: string, words: string[] = []) => leaks(readWorkbook(tinyXlsx({ S: sheetData })), real, personal, rules, words)
  const row = (cells: string) => `<row r="1">${cells}</row><row r="2"><c r="A2" t="inlineStr"><is><t>Enter 1 to 30 years.</t></is></c></row>`
  const clean = '<c r="A1"><v>987.65</v></c><c r="B1" t="inlineStr"><is><t>Swimming</t></is></c><c r="C1" t="inlineStr"><is><t>Weekly</t></is></c><c r="D1"><v>0</v></c><c r="E1"><v>2027</v></c>'

  it('passes a made-up file; zero, list choices and listed exceptions may stay the same', () => {
    expect(check(row(clean))).toEqual([])
  })

  it('finds a real input left in its cell', () => {
    expect(check(row(clean.replace('987.65', '1234.5')))).toContain('S!A1: still its real value')
  })

  it('finds a real figure anywhere else, in a result or a formula, whatever its sign', () => {
    expect(check(row(`${clean}<c r="F1"><f>A1*2</f><v>-1234.5</v></c>`))).toContain('S!F1: a real figure')
    expect(check(row(`${clean}<c r="F1"><f>MIN(A1,1234.5)</f><v>1</v></c>`))).toContain('S!F1: a real figure')
  })

  it('finds a real name, in any case, but not as part of another word', () => {
    expect(check(row(`${clean}<c r="F1" t="inlineStr"><is><t>HARP LESSONS this week</t></is></c>`))).toContain('S!F1: a real name or note')
    expect(check(row(`${clean}<c r="F1" t="inlineStr"><is><t>Sharp lessonsplan</t></is></c>`))).toEqual([])
  })

  it('finds a real figure outside the cells: in a chart, an attribute, a rule', () => {
    const made = (chart: string) =>
      leaks(readWorkbook(tinyXlsx({ S: row(clean) }, [], { 'xl/charts/chart1.xml': chart })), real, personal, rules, [])
    expect(made('<c:chart><c:v>1234.5</c:v></c:chart>')).toContain('xl/charts/chart1.xml <c:v>: a real figure')
    expect(made('<c:chart><cfvo type="num" val="1234.5"/></c:chart>')).toContain('xl/charts/chart1.xml val="…": a real figure')
    expect(made('<c:chart><c:f>MAX(0,1234.5)</c:f></c:chart>')).toContain('xl/charts/chart1.xml <c:f>: a real figure')
    expect(made('<c:chart xr:uid="{00001234-0005}"><c:v>987.65</c:v></c:chart>')).toEqual([])
  })

  it("refuses a file inside the workbook it can't read", () => {
    const made = readWorkbook(tinyXlsx({ S: row(clean) }, [], { 'xl/printerSettings/printerSettings1.bin': new Uint8Array([1, 2]) }))
    expect(leaks(made, real, personal, rules, [])).toEqual(["xl/printerSettings/printerSettings1.bin: a file the leak check can't read"])
  })

  it("finds the Office user's name", () => {
    expect(check(row(`${clean}<c r="F1" t="inlineStr"><is><t>Saved by Pat Example</t></is></c>`), ['Pat Example'])).toContain(
      'S!F1: a real name or note',
    )
  })
})

describe("the leak check's rules", () => {
  it('reads figures as written in notes, formulas and stored results, but not cell references', () => {
    expect(numbersIn('Maximum price $612,000. Rows 21–26')).toEqual([612000, 21, 26])
    expect(numbersIn('6.1400000000000003E-2')[0]).toBeCloseTo(0.0614, 12)
    expect(numbersIn('SUM(Schedule!C5:C364)*2')).toEqual([2])
    // A comma between arguments isn't a thousands comma.
    expect(numbersIn('MAX(0,612000)')).toEqual([0, 612000])
    expect(numbersIn('IF(B5>1,612,0)', { commas: false })).toEqual([1, 612, 0])
  })

  it('finds figures written into a formula, not references or small constants', () => {
    expect(bigLiterals('IF(OR(B8<1,B8>30,B5>612000),"Check","OK")')).toEqual([612000])
    expect(bigLiterals('SUM(C5:C364)/12+"1000"')).toEqual([])
  })

  it("knows the template's own limits from a real figure", () => {
    for (const n of [100000000, 1000000, 360, 120, 2000, 2100]) expect(isTemplateLimit(n), String(n)).toBe(true)
    for (const n of [612000, 450000, 5000]) expect(isTemplateLimit(n), String(n)).toBe(false)
  })

  it("takes out who saved the file and where Excel saved it", () => {
    const xml = (s: string) => new TextEncoder().encode(s)
    const parts = cleanParts({
      'docProps/core.xml': xml('<cp:coreProperties><dc:creator>Pat</dc:creator><cp:lastModifiedBy>Pat</cp:lastModifiedBy></cp:coreProperties>'),
      'docProps/app.xml': xml('<Properties><Company>Example Pty Ltd</Company></Properties>'),
      'xl/workbook.xml': xml(
        '<workbook><mc:AlternateContent xmlns:mc="m"><mc:Choice Requires="x15"><x15ac:absPath url="C:\\Users\\pat\\" xmlns:x15ac="x"/></mc:Choice></mc:AlternateContent><sheets/></workbook>',
      ),
    })
    const all = Object.values(parts).map((p) => strFromU8(p)).join('')
    expect(all).not.toMatch(/Pat|Example|absPath|Users/)
    expect(strFromU8(parts['xl/workbook.xml'])).toBe('<workbook><sheets/></workbook>')
  })
})
