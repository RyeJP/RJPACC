// Step 1: the workbook reader (src/workbook/xlsx.ts), on small workbooks
// built here, so each kind of cell Excel can write is checked on its own.
import { describe, expect, it } from 'vitest'
import { cellAt, columnName, columnNumber, readWorkbook, shiftFormula, splitRef } from '../src/workbook/xlsx'
import { tinyXlsx as workbook } from './helpers/tiny-xlsx'

describe('reading cells', () => {
  const wb = readWorkbook(
    workbook(
      {
        'Budget & plan': `<row r="1">
          <c r="A1"><v>42.5</v></c>
          <c r="B1" t="s"><v>0</v></c>
          <c r="C1" t="s"><v>1</v></c>
          <c r="D1" t="inlineStr"><is><t xml:space="preserve"> Rent &amp; rates </t></is></c>
          <c r="E1" t="b"><v>1</v></c>
          <c r="F1" t="e"><v>#DIV/0!</v></c>
          <c r="G1" s="3"/>
        </row><row r="2">
          <c r="A2"><f>A1*2</f><v>85</v></c>
          <c r="B2" t="str"><f>IF(A1&gt;0,"Funded","Gap")</f><v>Funded</v></c>
          <c r="C2"><f>A1/0</f></c>
          <c r="D2" t="e"><f>NA()</f><v>#N/A</v></c>
          <c r="E2"><v>6.1400000000000003E-2</v></c>
        </row>`,
        Second: '<row r="1"><c r="A1" t="inlineStr"><is><t>Line 1_x000D_</t></is></c></row>',
      },
      ['<t>Bread and milk</t>', '<r><t>Rich </t></r><r><rPr><b/></rPr><t>text</t></r><rPh><t>guide</t></rPh>'],
    ),
  )
  const at = (ref: string) => cellAt(wb, ref)

  it('lists the sheets in tab order', () => {
    expect(wb.sheetNames).toEqual(['Budget & plan', 'Second'])
  })

  it('reads numbers, shared and inline text, booleans and errors', () => {
    expect(at("'Budget & plan'!A1")?.value).toBe(42.5)
    expect(at("'Budget & plan'!B1")?.value).toBe('Bread and milk')
    expect(at("'Budget & plan'!C1")?.value).toBe('Rich text') // formatted runs joined, the phonetic guide left out
    expect(at("'Budget & plan'!D1")?.value).toBe(' Rent & rates ')
    expect(at("'Budget & plan'!E1")?.value).toBe(true)
    expect(at("'Budget & plan'!F1")?.value).toEqual({ error: '#DIV/0!' })
    expect(at("'Budget & plan'!E2")?.value).toBeCloseTo(0.0614, 12)
    expect(at('Second!A1')?.value).toBe('Line 1\r')
  })

  it("reads a formula and Excel's stored result", () => {
    expect(at("'Budget & plan'!A2")).toEqual({ formula: 'A1*2', value: 85, style: 0 })
    expect(at("'Budget & plan'!B2")?.formula).toBe('IF(A1>0,"Funded","Gap")')
    expect(at("'Budget & plan'!B2")?.value).toBe('Funded')
    expect(at("'Budget & plan'!D2")?.value).toEqual({ error: '#N/A' })
  })

  it('leaves out a result Excel never worked out, and empty cells', () => {
    expect(at("'Budget & plan'!C2")).toEqual({ formula: 'A1/0', style: 0 })
    expect(at("'Budget & plan'!G1")).toBeUndefined()
    expect(at("'Budget & plan'!Z9")).toBeUndefined()
  })

  it('refuses a sheet that does not exist', () => {
    expect(() => at('Nowhere!A1')).toThrow('No sheet "Nowhere"')
  })
})

describe('shared formulas', () => {
  it('gives each cell of a shared block its own formula, as Excel fills down', () => {
    const wb = readWorkbook(
      workbook({
        S: `<row r="5"><c r="C5"><f t="shared" ref="C5:C7" si="0">B5*$B$1+Guide!A5/12</f><v>1</v></c></row>
            <row r="6"><c r="C6"><f t="shared" si="0"/><v>2</v></c></row>
            <row r="7"><c r="C7"><f t="shared" si="0"/><v>3</v></c></row>`,
      }),
    )
    expect(cellAt(wb, 'S!C5')?.formula).toBe('B5*$B$1+Guide!A5/12')
    expect(cellAt(wb, 'S!C7')?.formula).toBe('B7*$B$1+Guide!A7/12')
    expect(cellAt(wb, 'S!C7')?.value).toBe(3)
  })

  it('moves references across and down, but not text, $-fixed parts or function names', () => {
    expect(shiftFormula('SUM(A1:B2)+$C3+D$4+"A1"+LOG10(A1)', 'E5', 'F7')).toBe('SUM(B3:C4)+$C5+E$4+"A1"+LOG10(B3)')
    expect(shiftFormula("'My sheet'!A1+'It''s'!B2", 'A1', 'A2')).toBe("'My sheet'!A2+'It''s'!B3")
  })

  it('moves whole rows and whole columns too', () => {
    expect(shiftFormula('SUM(5:5)+SUM(B:B)+SUM($5:6)+SUM($B:C)+Guide!A:A', 'A1', 'B2')).toBe(
      'SUM(6:6)+SUM(C:C)+SUM($5:7)+SUM($B:D)+Guide!B:B',
    )
  })
})

describe('addresses', () => {
  it('turns column letters into numbers and back', () => {
    for (const [name, n] of [['A', 1], ['Z', 26], ['AA', 27], ['AZ', 52], ['XFD', 16384]] as const) {
      expect(columnNumber(name)).toBe(n)
      expect(columnName(n)).toBe(name)
    }
  })

  it('splits Sheet!A1, quoted or not', () => {
    expect(splitRef('Summary!$B$23')).toEqual({ sheet: 'Summary', address: 'B23' })
    expect(splitRef("'It''s mine'!c4")).toEqual({ sheet: "It's mine", address: 'C4' })
  })
})
