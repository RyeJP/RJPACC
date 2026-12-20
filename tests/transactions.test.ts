// Step 6: the transactions kept in the year files (src\data\transactions.ts):
// typed in (D5, D57), imported and undone (D58), tracking start (D56), the
// years opened, a removed line's transactions, search (D59), and the year
// files with their new fields read back unchanged.
import { describe, expect, it } from 'vitest'
import { loadYears } from '../src/data/load'
import { planImport, readIngExport } from '../src/data/ing-csv'
import { memoryStore } from '../src/data/store'
import {
  addImported,
  addTransaction,
  allTransactions,
  changeTransaction,
  changeWhat,
  hiddenBefore,
  inAccount,
  inMonth,
  latestImport,
  removeTransaction,
  search,
  shownTransactions,
  sortedTo,
  typedProblem,
  undoImport,
  unsortLine,
  yearsToLoad,
  type TypedFields,
  type Years,
} from '../src/data/transactions'
import { emptyYear, parseYear, serializeYear } from '../src/data/transactions-file'
import { centsText, toCents } from '../src/ui/money'
import { MADE_UP_ING } from './helpers/made-up'

const T0 = '2027-02-06T09:00:00.000Z'
const T1 = '2027-02-07T09:00:00.000Z'
const T2 = '2027-02-08T09:00:00.000Z'
const ACC = 'acc-orange'
const years = (...ys: number[]): Years => Object.fromEntries(ys.map((y) => [y, emptyYear(y)]))

function imported(text: string, start = '2027-01-01', now = T0, existing: Years = years(2026, 2027)) {
  const r = readIngExport(text)
  if (!r.ok) throw new Error(r.problem)
  return planImport(r.rows, ACC, allTransactions(existing), start, now).toAdd
}
const { jan: JAN, feb: FEB } = MADE_UP_ING

const coffee: TypedFields = { date: '2027-01-10', description: ' Cash coffee ', cents: -500, account: 'acc-cash', what: { kind: 'spending', line: 'line-eating-out' } }

describe('the years opened (D56)', () => {
  it("tracking start's year to this year", () => {
    expect(yearsToLoad('2027-01-01', '2026-12-20')).toEqual([2027])
    expect(yearsToLoad('2026-11-01', '2026-12-20')).toEqual([2026])
    expect(yearsToLoad('2026-11-01', '2028-03-01')).toEqual([2026, 2027, 2028])
  })

  it('and every year with a file, even before tracking starts', async () => {
    expect(yearsToLoad('2028-01-01', '2028-02-01', [2026, 2028])).toEqual([2026, 2028])
    const store = memoryStore({ 'transactions-2027.json': '', 'transactions-2025.json': '', 'transactions-2027.previous.json': '', 'budget.json': '' })
    expect(await store.years()).toEqual([2025, 2027])
  })

  it('opens each year: an empty year with no file yet, a file read back, and a file that isn\'t right refused on its own', async () => {
    const kept = { ...emptyYear(2027), transactions: addImported(years(2027), imported(JAN))[2027].transactions }
    const store = memoryStore({ 'transactions-2027.json': serializeYear(kept), 'transactions-2028.json': '{"format":1,"year":2028' })
    const got = await loadYears(store, [2026, 2027, 2028])
    expect(got[2026]).toEqual({ ok: true, file: emptyYear(2026) })
    expect(got[2027]).toEqual({ ok: true, file: kept })
    expect(got[2028]).toEqual({ ok: false, problem: "transactions-2028.json isn't readable: it isn't complete, valid JSON" })
    // Nothing was written: an empty year waits for something to be added.
    expect(store.writes).toEqual([])
  })
})

describe('typed in (D5, D57)', () => {
  it('adds one, in date order, with no balance or import time, trimmed', () => {
    const ys = addTransaction(addImported(years(2027), imported(JAN)), coffee, T1)
    const all = ys[2027].transactions
    const t = all.find((x) => x.account === 'acc-cash')!
    expect(t).toMatchObject({ changed: T1, date: '2027-01-10', description: 'Cash coffee', cents: -500, balanceCents: null, imported: null, kind: 'spending', line: 'line-eating-out' })
    expect(all.map((x) => x.date)).toEqual([...all.map((x) => x.date)].sort())
  })

  it("leaves the years it doesn't touch as they were (that's how App knows what to save)", () => {
    const before = years(2026, 2027)
    const after = addTransaction(before, coffee, T1)
    expect(after[2026]).toBe(before[2026])
    expect(after[2027]).not.toBe(before[2027])
  })

  it('refuses a date before tracking starts or after today, no description, no amount', () => {
    const p = (over: Partial<TypedFields>) => typedProblem({ ...coffee, ...over }, '2027-01-01', '2027-02-06')
    expect(p({})).toBeNull()
    expect(p({ date: '2026-12-31' })).toBe('The date is before tracking starts')
    expect(p({ date: '2027-02-07' })).toBe("The date is after today: transactions are what's happened")
    expect(p({ date: '2027-02-30' })).toBe('A date is needed')
    expect(p({ description: '  ' })).toBe('A description is needed')
    expect(p({ cents: 0 })).toBe('An amount is needed')
    expect(p({ account: '' })).toBe('An account is needed')
  })

  it('changes one, moving it to the other year when its date moves there', () => {
    const ys = addTransaction(years(2026, 2027), coffee, T0)
    const id = ys[2027].transactions[0].id
    const moved = changeTransaction(ys, id, { ...coffee, date: '2026-12-31', cents: 700, what: { kind: 'irregular-income' } }, T1)
    expect(moved[2027].transactions).toEqual([])
    expect(moved[2026].transactions[0]).toMatchObject({ id, changed: T1, date: '2026-12-31', cents: 700, kind: 'irregular-income', line: null })
  })

  it("can't move to a year that isn't open", () => {
    const ys = addTransaction(years(2027), coffee, T0)
    expect(() => changeTransaction(ys, ys[2027].transactions[0].id, { ...coffee, date: '2026-12-31' }, T1)).toThrow("transactions-2026.json isn't open")
    expect(() => addTransaction(years(2027), { ...coffee, date: '2028-01-01' }, T1)).toThrow("transactions-2028.json isn't open")
  })

  it('removes one, noting it on the removed list (D52)', () => {
    const ys = addTransaction(years(2027), coffee, T0)
    const id = ys[2027].transactions[0].id
    const gone = removeTransaction(ys, id, T1)
    expect(gone[2027].transactions).toEqual([])
    expect(gone[2027].removed).toEqual([{ id, changed: T1 }])
  })
})

describe('imported (D58)', () => {
  const ys = addImported(years(2027), imported(JAN))
  const first = ys[2027].transactions[0]

  it("refuses changes to the bank's fields, and removing one by itself", () => {
    expect(() => changeTransaction(ys, first.id, { ...coffee }, T1)).toThrow("An imported transaction's date, description, amount and account are the bank's")
    expect(() => removeTransaction(ys, first.id, T1)).toThrow("An imported transaction can't be removed by itself")
  })

  it('takes a change of what it is, and nothing else changes', () => {
    const sorted = changeWhat(ys, first.id, { kind: 'spending', line: 'line-eating-out' }, T1)
    expect(sorted[2027].transactions[0]).toEqual({ ...first, changed: T1, kind: 'spending', line: 'line-eating-out' })
    expect(changeWhat(sorted, first.id, { kind: 'not-spending' }, T2)[2027].transactions[0]).toMatchObject({ kind: 'not-spending', line: null })
  })

  it('the latest import, and undoing it: its rows go onto the removed lists, an earlier import stays', () => {
    const jan = addImported(years(2027), imported(JAN, '2027-01-01', T0))
    const both = addImported(jan, imported(FEB, '2027-01-01', T1, jan))
    expect(latestImport(both)).toEqual({ at: T1, count: 4, account: ACC })
    const undone = undoImport(both, T1, T2)
    expect(undone[2027].transactions).toEqual(jan[2027].transactions)
    expect(undone[2027].removed).toHaveLength(4)
    expect(undone[2027].removed.every((r) => r.changed === T2)).toBe(true)
    // Now January's is the latest; importing February again brings its rows back.
    expect(latestImport(undone)).toEqual({ at: T0, count: 12, account: ACC })
    expect(imported(FEB, '2027-01-01', T2, undone)).toHaveLength(4)
  })

  it('undoes an import that reached into two years', () => {
    const ys2 = addImported(years(2026, 2027), imported(JAN, '2026-12-01'))
    const undone = undoImport(ys2, T0, T1)
    expect(undone[2026].transactions).toEqual([])
    expect(undone[2027].transactions).toEqual([])
    expect(undone[2026].removed).toHaveLength(2)
    expect(latestImport(undone)).toBeNull()
  })
})

describe('tracking start, lines and accounts', () => {
  const ys = addTransaction(addImported(years(2026, 2027), imported(JAN, '2026-12-01')), coffee, T1)

  it('before tracking starts: kept, not shown, and counted as hidden (D56)', () => {
    expect(allTransactions(ys)).toHaveLength(15)
    expect(shownTransactions(ys, '2027-01-01')).toHaveLength(13)
    expect(hiddenBefore(ys, '2027-01-01')).toBe(2)
    expect(hiddenBefore(ys, '2026-12-01')).toBe(0)
  })

  it("a removed line's transactions go back to Not sorted", () => {
    expect(sortedTo(ys, 'line-eating-out')).toBe(1)
    const after = unsortLine(ys, 'line-eating-out', T2)
    expect(sortedTo(after, 'line-eating-out')).toBe(0)
    expect(after[2027].transactions.find((t) => t.account === 'acc-cash')).toMatchObject({ kind: 'unsorted', line: null, changed: T2 })
    expect(after[2026]).toBe(ys[2026])
  })

  it("counts an account's transactions (one with any can't be removed)", () => {
    expect(inAccount(ys, ACC)).toBe(14)
    expect(inAccount(ys, 'acc-cash')).toBe(1)
    expect(inAccount(ys, 'acc-none')).toBe(0)
  })
})

describe('a month, and search (D59)', () => {
  const ys = addImported(years(2027), [...imported(JAN), ...imported(FEB, '2027-01-01', T1, addImported(years(2027), imported(JAN)))])
  const shown = shownTransactions(ys, '2027-01-01')

  it("a month's, newest first", () => {
    const jan = inMonth(shown, '2027-01')
    expect(jan[0].date).toBe('2027-01-27')
    expect(jan.at(-1)!.date).toBe('2027-01-02')
    expect(inMonth(shown, '2027-02').map((t) => t.date)).toEqual(['2027-02-05', '2027-02-03', '2027-02-01'])
  })

  it('search looks through every month, any case, newest first; blank finds nothing', () => {
    expect(search(shown, 'fake streaming').map((t) => t.date)).toEqual(['2027-02-05', '2027-01-05'])
    expect(search(shown, '  PAYROLL ')).toHaveLength(2)
    expect(search(shown, '"quoted"')).toHaveLength(1)
    expect(search(shown, ' ')).toEqual([])
  })
})

describe('the year file', () => {
  it('saved and read back is the same, with import times and the removed list', () => {
    const typed = addTransaction(addImported(years(2027), imported(JAN)), coffee, T1)
    const extra = addTransaction(typed, { ...coffee, date: '2027-01-11' }, T1)
    const ys = removeTransaction(extra, extra[2027].transactions.find((t) => t.date === '2027-01-11')!.id, T2)
    const text = serializeYear(ys[2027])
    const back = parseYear(text, 2027)
    expect(back).toEqual({ ok: true, file: ys[2027] })
    // Field for field in the same order, so saving it again doesn't change the text.
    expect(back.ok && serializeYear(back.file)).toBe(text)
  })

  it('a file from before step 6 (no import times, no removed list, nothing on what sorted it) reads as typed in, nothing removed, not sorted by a rule', () => {
    const old = {
      format: 1,
      year: 2027,
      transactions: [{ id: 't1', changed: T0, date: '2027-01-04', description: 'X', cents: -100, account: 'a', balanceCents: null, kind: 'unsorted', line: null }],
    }
    expect(parseYear(JSON.stringify(old), 2027)).toEqual({ ok: true, file: { ...old, transactions: [{ ...old.transactions[0], imported: null, sortedBy: null }], removed: [] } })
  })

  it("refuses an import time that isn't a time, and a removed entry without its ID", () => {
    const f = { ...emptyYear(2027), transactions: [{ id: 't1', changed: T0, date: '2027-01-04', description: 'X', cents: -1, account: 'a', balanceCents: 5, imported: 'soon', kind: 'unsorted', line: null }] }
    expect(parseYear(JSON.stringify(f), 2027)).toMatchObject({ ok: false, problem: 'transactions-2027.json › transactions[0] › imported should be a time' })
    // Only as RJPACC writes it: the latest import is found by comparing them as text.
    for (const loose of ['2027', 'Jan 9 2027', '2027-01-09', '2027-01-09T10:00:00Z']) {
      const g = { ...f, transactions: [{ ...f.transactions[0], imported: loose }] }
      expect(parseYear(JSON.stringify(g), 2027)).toMatchObject({ ok: false })
    }
    expect(parseYear(JSON.stringify({ ...emptyYear(2027), removed: [{ changed: T0 }] }), 2027)).toMatchObject({ ok: false, problem: 'transactions-2027.json › removed[0] › id should be text' })
  })
})

describe('amounts typed in, as whole cents', () => {
  it('two decimals at most, right up to the largest amount; shown with + or −', () => {
    expect(toCents(12.5)).toBe(1250)
    expect(toCents(0.29)).toBe(29)
    expect(toCents(999_999_999.99)).toBe(99_999_999_999)
    expect(toCents(12.345)).toBeNull()
    expect(centsText(310000)).toBe('+3,100.00')
    expect(centsText(-8645)).toBe('−86.45')
  })
})
