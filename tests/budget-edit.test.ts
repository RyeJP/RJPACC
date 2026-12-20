// Editing the budget (step 5): removing records and the removed list (D52),
// adding the partner, the import's removals, and amounts as typed (D55).
// Made-up names and figures only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addPartner, addRecord, cantRemove, changeRecord, emptyBudget, importInto, parseBudget, removeRecord, serialize } from '../src/data/budget-file'
import type { BudgetFile } from '../src/data/types'
import { amountText, dollars, money, parseAmount } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-02-03T10:00:00.000Z'
const T2 = '2027-03-04T11:00:00.000Z'

function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}

const readBack = (b: BudgetFile) => {
  const parsed = parseBudget(serialize(b))
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

describe('removing a record (D52)', () => {
  it('takes it out and puts it on the removed list with its list and time', () => {
    const b = madeUp()
    const line = b.lines[3]
    const after = removeRecord(b, 'lines', line.id, T1)
    expect(after.lines).toHaveLength(b.lines.length - 1)
    expect(after.lines.some((l) => l.id === line.id)).toBe(false)
    expect(after.removed.at(-1)).toEqual({ id: line.id, list: 'lines', changed: T1 })
    // Nothing else changes.
    expect(after.incomes).toBe(b.incomes)
    expect(after.lines.filter((l) => l.id !== line.id)).toEqual(b.lines.filter((l) => l.id !== line.id))
  })

  it('an income too', () => {
    const b = madeUp()
    const after = removeRecord(b, 'incomes', b.incomes[0].id, T1)
    expect(after.incomes).toEqual([])
    expect(after.removed.at(-1)).toEqual({ id: b.incomes[0].id, list: 'incomes', changed: T1 })
  })

  it('reads back from the file unchanged, and the text stays the same on the next save', () => {
    const start = madeUp()
    const b = removeRecord(start, 'lines', start.lines[0].id, T1)
    const back = readBack(b)
    expect(back).toEqual(b)
    expect(serialize(back)).toBe(serialize(b))
  })

  it('a file from before step 5, with no removed list, still reads (as nothing removed)', () => {
    const { removed: _, ...old } = madeUp()
    const parsed = parseBudget(JSON.stringify(old))
    expect(parsed.ok && parsed.file.removed).toEqual([])
  })

  it('a removed list that isn\'t right is refused, saying where', () => {
    const b = madeUp()
    const bad = { ...b, removed: [{ id: 'x', list: 'budgets', changed: T1 }] }
    const parsed = parseBudget(JSON.stringify(bad))
    expect(parsed.ok).toBe(false)
    expect(!parsed.ok && parsed.problem).toContain('removed[0] › list')
  })

  it('an unknown ID fails', () => {
    expect(() => removeRecord(madeUp(), 'lines', 'no-such-line', T1)).toThrow('no-such-line')
  })
})

describe('people (D16, D24)', () => {
  it('a partner is added with a new ID, after Riley; never a third person', () => {
    const b = addPartner(madeUp(), '  Sam  ', T1)
    expect(b.people.map((p) => p.name)).toEqual(['Riley', 'Sam'])
    expect(b.people[1].id).not.toBe('riley')
    expect(b.people[1].changed).toBe(T1)
    expect(readBack(b).people).toEqual(b.people)
    expect(() => addPartner(b, 'Alex', T1)).toThrow('two people at most')
    expect(() => addPartner(madeUp(), '   ', T1)).toThrow('A name is needed')
  })

  it("renaming changes only that person's name and time", () => {
    const b = addPartner(madeUp(), 'Sam', T1)
    const after = changeRecord(b, 'people', b.people[1].id, { name: 'Sammy' }, T2)
    expect(after.people[1]).toEqual({ ...b.people[1], name: 'Sammy', changed: T2 })
    expect(after.people[0]).toBe(b.people[0])
  })

  it("Riley can't be removed", () => {
    const b = madeUp()
    expect(cantRemove(b, 'people', 'riley')).toContain("Riley can't be removed")
    expect(() => removeRecord(b, 'people', 'riley', T1)).toThrow("Riley can't be removed")
  })

  it('a partner who owns lines, income or accounts waits until they own nothing', () => {
    let b = addPartner(madeUp(), 'Sam', T1)
    const sam = b.people[1].id
    expect(cantRemove(b, 'people', sam)).toBeNull()
    b = addRecord(b, 'lines', { name: 'Gym', group: 'living', owner: sam, frequency: 'monthly', normal: 40, frugal: null, emergency: 0, firstDue: null }, T1)
    b = addRecord(b, 'incomes', { owner: sam, frequency: 'fortnightly', amount: 2000 }, T1)
    expect(cantRemove(b, 'people', sam)).toContain('Sam still owns 2 things')
    expect(() => removeRecord(b, 'people', sam, T1)).toThrow('Sam still owns 2 things')

    const line = b.lines.find((l) => l.owner === sam)!
    b = changeRecord(b, 'lines', line.id, { owner: 'shared' }, T2)
    b = removeRecord(b, 'incomes', b.incomes.find((i) => i.owner === sam)!.id, T2)
    expect(cantRemove(b, 'people', sam)).toBeNull()
    const after = removeRecord(b, 'people', sam, T2)
    expect(after.people.map((p) => p.name)).toEqual(['Riley'])
    expect(after.removed.at(-1)).toEqual({ id: sam, list: 'people', changed: T2 })
    expect(readBack(after)).toEqual(after)
  })

  it('a record copied from another gets its own ID and time', () => {
    const b = madeUp()
    const copy = { ...b.lines[0], name: 'A made-up copy' }
    const after = addRecord(b, 'lines', copy, T1)
    expect(after.lines.at(-1)!.id).not.toBe(b.lines[0].id)
    expect(after.lines.at(-1)!.changed).toBe(T1)
    expect(readBack(after)).toEqual(after)
  })

  it('a record added is written ID and time first, as a file read back has it', () => {
    const b = addRecord(madeUp(), 'lines', { name: 'Gym', group: 'living', owner: 'shared', frequency: 'monthly', normal: 40, frugal: null, emergency: 0, firstDue: null }, T1)
    expect(Object.keys(b.lines.at(-1)!).slice(0, 2)).toEqual(['id', 'changed'])
    expect(serialize(readBack(b))).toBe(serialize(b))
  })
})

describe("the import's removals (D50, D52)", () => {
  it("lines and income it replaces without keeping their ID, and the old reserve entries, go on the removed list; kept ones don't", () => {
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
    if (!r.ok) throw new Error(r.problem)
    let b = madeUp()
    const renamed = b.lines[0]
    b = changeRecord(b, 'lines', renamed.id, { name: 'A made-up name no workbook has' }, T1)
    const after = importInto(b, r.read, T2)
    const removedIds = after.removed.map((x) => x.id)
    // The renamed line has no same-named line in the workbook: it goes, and the workbook's line comes in new.
    expect(after.removed).toContainEqual({ id: renamed.id, list: 'lines', changed: T2 })
    // Every other line kept its ID, so none of them is on the list.
    for (const l of after.lines) expect(removedIds).not.toContain(l.id)
    // Riley's income kept its ID.
    expect(removedIds).not.toContain(b.incomes[0].id)
    // The reserve entries all come in new; the old ones are removed.
    for (const m of b.reserve) expect(after.removed).toContainEqual({ id: m.id, list: 'reserve', changed: T2 })
    expect(readBack(after)).toEqual(after)
  })
})

describe('amounts as typed (parseAmount)', () => {
  it.each([
    ['1200', 1200],
    ['1,200', 1200],
    ['$1,200.50', 1200.5],
    [' 45.5 ', 45.5],
    ['0', 0],
    ['.75', 0.75],
    ['12,345,678.9', 12345678.9],
    ['33.3333', 33.3333],
  ])('%j reads as %d', (text, value) => {
    expect(parseAmount(text)).toEqual({ ok: true, value })
  })

  it('blank is null: an override that follows Normal', () => {
    expect(parseAmount('')).toEqual({ ok: true, value: null })
    expect(parseAmount('   ')).toEqual({ ok: true, value: null })
  })

  it.each(['abc', '12a', '1.2.3', '1,20', '$', '12 34'])('%j is refused', (text) => {
    expect(parseAmount(text).ok).toBe(false)
  })

  it('a figure too big for a budget is refused, never saved as nothing', () => {
    expect(parseAmount('999,999,999')).toEqual({ ok: true, value: 999999999 })
    expect(parseAmount('1000000000').ok).toBe(false)
    const r = parseAmount('9'.repeat(400))
    expect(!r.ok && r.problem).toContain('up to 999,999,999')
  })

  it('a minus is refused, saying why', () => {
    const r = parseAmount('-50')
    expect(!r.ok && r.problem).toContain('below zero')
  })

  it('an amount put back in its box reads back the same', () => {
    for (const n of [0, 5, 1200, 1200.5, 45.05, 33.3333, 1234.56]) {
      const text = amountText(n)
      expect(parseAmount(text)).toEqual({ ok: true, value: n })
    }
    expect(amountText(1200.5)).toBe('1200.50')
    expect(amountText(null)).toBe('')
  })
})

describe('figures on screen (D55)', () => {
  it('tables to the cent, with a real minus sign', () => {
    expect(money(2150.4)).toBe('2,150.40')
    expect(money(-310)).toBe('−310.00')
    expect(money(-0.001)).toBe('0.00')
  })

  it('headline figures in whole dollars', () => {
    expect(dollars(930.4)).toBe('$930')
    expect(dollars(1505.5)).toBe('$1,506')
    expect(dollars(-1250.2)).toBe('−$1,250')
    expect(dollars(-0.4)).toBe('$0')
  })
})
