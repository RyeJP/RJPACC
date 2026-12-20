// Step 6: reading ING's CSV export, and working out what an import adds
// (design §4; D28, D31). The two made-up exports (tests\fixtures\made-up-ing-*.csv)
// are in ING's exact format (log §5), every name and figure invented: January's
// runs 28 Dec 2026 to 20 Jan 2027, February's 13 Jan to 5 Feb, so they overlap.
import { describe, expect, it } from 'vitest'
import { figureCents, planImport, readCsv, readIngExport, type IngRow } from '../src/data/ing-csv'
import { addImported, allTransactions, type Years } from '../src/data/transactions'
import { emptyYear } from '../src/data/transactions-file'
import { MADE_UP_ING } from './helpers/made-up'

const T0 = '2027-02-06T09:00:00.000Z'
const T1 = '2027-02-07T09:00:00.000Z'
const { jan: JAN, feb: FEB } = MADE_UP_ING
const HEAD = 'Date,Description,Credit,Debit,Balance\n'

function rows(text: string): IngRow[] {
  const r = readIngExport(text)
  if (!r.ok) throw new Error(r.problem)
  return r.rows
}

describe('reading CSV', () => {
  it('reads quoted fields with commas, doubled quotes and line breaks', () => {
    expect(readCsv('a,"b, c","say ""hi""","two\nlines",e\n').map((r) => r.fields)).toEqual([['a', 'b, c', 'say "hi"', 'two\nlines', 'e']])
  })

  it('takes LF or CRLF, skips blank lines and a byte-order mark, and numbers each row by its line', () => {
    const r = readCsv('﻿a,b\r\n\r\nc,"d\ne"\nf,g')
    expect(r).toEqual([
      { fields: ['a', 'b'], line: 1 },
      { fields: ['c', 'd\ne'], line: 3 },
      { fields: ['f', 'g'], line: 5 },
    ])
  })

  it('keeps empty fields, and fails on a quote never closed', () => {
    expect(readCsv('a,,c\n').map((r) => r.fields)).toEqual([['a', '', 'c']])
    expect(() => readCsv('a,"b\n')).toThrow("Line 1 opens a quote (\") that's never closed")
  })
})

describe("ING's export", () => {
  it('reads every row of the made-up export: dates, descriptions, amounts and balances', () => {
    const r = rows(JAN)
    expect(r).toHaveLength(14)
    // Newest first, as ING writes it.
    expect(r[0]).toEqual({ date: '2027-01-20', description: 'PRETEND CAFE - Visa Purchase - Receipt 100006', cents: -29, balanceCents: 169203, line: 2 })
    expect(r[4]).toMatchObject({ date: '2027-01-12', description: 'THE "QUOTED" SHOP, NORTH - Visa Purchase - Receipt 100004', cents: -2999, balanceCents: -10578 })
    expect(r[3]).toMatchObject({ description: 'EXAMPLE CO PAYROLL', cents: 210000 })
    expect(r.at(-1)).toMatchObject({ date: '2026-12-28', line: 15 })
  })

  it('works out cents from the digits, never a decimal multiplied', () => {
    expect(figureCents('0.29')).toBe(29)
    expect(0.29 * 100).not.toBe(29)
    expect(figureCents('1234.56')).toBe(123456)
    expect(figureCents('-45.20')).toBe(-4520)
    expect(figureCents('-0.07')).toBe(-7)
    for (const bad of ['1.2', '1.234', '1,234.56', '$5.00', '', '.50', '5.', '1e3']) expect(figureCents(bad)).toBeNull()
  })

  it.each([
    ['', 'The file is empty'],
    ['Date,Description,Amount,Balance\n', "This isn't an ING transactions export: its first line should be Date,Description,Credit,Debit,Balance"],
    [`${HEAD}20/01/2027,X,,-1.00\n`, 'Line 2 has 4 fields; each of ING\'s rows has 5'],
    [`${HEAD}2027-01-20,X,,-1.00,5.00\n`, 'Line 2: the date should be a real day written DD/MM/YYYY'],
    [`${HEAD}31/02/2027,X,,-1.00,5.00\n`, 'Line 2: the date should be a real day written DD/MM/YYYY'],
    [`${HEAD}20/01/2027,X,1.00,-1.00,5.00\n`, 'Line 2 should have a Credit or a Debit, not both'],
    [`${HEAD}20/01/2027,X,,,5.00\n`, 'Line 2 should have a Credit or a Debit, not neither'],
    [`${HEAD}20/01/2027,X,,1.00,5.00\n`, 'Line 2: Debit should be a negative amount with two decimals, like -45.20'],
    [`${HEAD}20/01/2027,X,-1.00,,5.00\n`, 'Line 2: Credit should be an amount with two decimals, like 1234.56'],
    [`${HEAD}20/01/2027,X,1.5,,5.00\n`, 'Line 2: Credit should be an amount with two decimals, like 1234.56'],
    [`${HEAD}20/01/2027,X,1.00,,\n`, 'Line 2: Balance should be an amount with two decimals, like 1520.75 or -12.00'],
    [`${HEAD}20/01/2027,"X,1.00,,5.00\n`, "Line 2 opens a quote (\") that's never closed"],
  ])('refuses the whole file when a row isn\'t right: %j', (text, problem) => {
    expect(readIngExport(text)).toEqual({ ok: false, problem })
  })

  it('names the line a bad row is on, counting quoted line breaks', () => {
    const text = `${HEAD}20/01/2027,"TWO\nLINES",,-1.00,5.00\n19/01/2027,X,,-1.00\n`
    expect(readIngExport(text)).toEqual({ ok: false, problem: "Line 4 has 4 fields; each of ING's rows has 5" })
  })

  it('takes a heading line saved with a byte-order mark and CRLF endings', () => {
    expect(rows(`﻿${JAN.replace(/\n/g, '\r\n')}`)).toEqual(rows(JAN))
  })
})

describe('what an import adds', () => {
  const ACC = 'acc-orange'
  const years = (...ys: number[]): Years => Object.fromEntries(ys.map((y) => [y, emptyYear(y)]))

  it('skips rows before tracking starts (D28) and adds the rest, oldest first, unsorted, with the import\'s time', () => {
    const plan = planImport(rows(JAN), ACC, [], '2027-01-01', T0)
    expect(plan.beforeStart).toBe(2)
    expect(plan.already).toBe(0)
    expect(plan.toAdd).toHaveLength(12)
    expect(plan.toAdd.map((t) => t.date)).toEqual([...plan.toAdd.map((t) => t.date)].sort())
    expect(plan.toAdd[0]).toMatchObject({ date: '2027-01-02', cents: -450, account: ACC, balanceCents: 244320, imported: T0, changed: T0, kind: 'unsorted', line: null })
    // A day's rows keep the bank's order, oldest first: coffee, refund, coffee.
    expect(plan.toAdd.slice(0, 3).map((t) => t.cents)).toEqual([-450, 450, -450])
    expect(new Set(plan.toAdd.map((t) => t.id)).size).toBe(12)
  })

  it('importing the same file again adds nothing (D31)', () => {
    const first = planImport(rows(JAN), ACC, [], '2027-01-01', T0)
    const again = planImport(rows(JAN), ACC, first.toAdd, '2027-01-01', T1)
    expect(again).toMatchObject({ toAdd: [], already: 12, beforeStart: 2 })
  })

  it('an overlapping export adds only its new rows', () => {
    const jan = planImport(rows(JAN), ACC, [], '2027-01-01', T0)
    const kept = allTransactions(addImported(years(2027), jan.toAdd))
    const feb = planImport(rows(FEB), ACC, kept, '2027-01-01', T1)
    expect(feb.already).toBe(4)
    expect(feb.toAdd.map((t) => t.date)).toEqual(['2027-01-27', '2027-02-01', '2027-02-03', '2027-02-05'])
    // Together: every row once.
    expect(kept.length + feb.toAdd.length).toBe(16)
  })

  it('keeps two genuine identical rows (the same date, description, amount and balance), matching them one for one', () => {
    const r = rows(JAN)
    const coffees = r.filter((x) => x.description.startsWith('PRETEND CAFE - Visa Purchase - Receipt 100002'))
    expect(coffees).toHaveLength(2)
    expect(coffees[0].balanceCents).toBe(coffees[1].balanceCents)
    const once = planImport(rows(JAN), ACC, [], '2027-01-01', T0).toAdd.filter((t) => t.description === coffees[0].description)
    expect(once).toHaveLength(2)
    // With one already kept, the other is still new.
    const plan = planImport(r, ACC, [once[0]], '2027-01-01', T1)
    expect(plan.already).toBe(1)
    expect(plan.toAdd.filter((t) => t.description === coffees[0].description)).toHaveLength(1)
  })

  it('recognises rows only in the same account, and never against a typed-in one (no balance)', () => {
    const jan = planImport(rows(JAN), ACC, [], '2027-01-01', T0).toAdd
    expect(planImport(rows(JAN), 'acc-other', jan, '2027-01-01', T1).toAdd).toHaveLength(12)
    const typed = jan.map((t) => ({ ...t, balanceCents: null, imported: null }))
    expect(planImport(rows(JAN), ACC, typed, '2027-01-01', T1).toAdd).toHaveLength(12)
  })

  it('with tracking from December, splits the rows into their years', () => {
    const plan = planImport(rows(JAN), ACC, [], '2026-12-01', T0)
    expect(plan.beforeStart).toBe(0)
    const ys = addImported(years(2026, 2027), plan.toAdd)
    expect(ys[2026].transactions.map((t) => t.date)).toEqual(['2026-12-28', '2026-12-30'])
    expect(ys[2027].transactions).toHaveLength(12)
  })

  it('notes where the balances don\'t follow on, and finds none in a whole export', () => {
    expect(planImport(rows(JAN), ACC, [], '2027-01-01', T0).breaks).toEqual([])
    expect(planImport(rows(FEB), ACC, [], '2027-01-01', T0).breaks).toEqual([])
    // Take out one row: the row above it no longer follows on.
    const lines = JAN.split('\n')
    const missing = [...lines.slice(0, 4), ...lines.slice(5)].join('\n')
    expect(planImport(rows(missing), ACC, [], '2027-01-01', T0).breaks).toEqual([4])
  })
})
