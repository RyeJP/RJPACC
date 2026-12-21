// Step 3: the data files (design §6; D13). budget.json and a year's
// transactions saved and read back unchanged; the engine working straight
// from the file; IDs and last-changed times; files that aren't right refused,
// saying where. Made-up figures only: the made-up workbook's inputs.
import { describe, expect, it } from 'vitest'
import { runBudget } from '../src/engine'
import { addRecord, changeRecord, changeSettings, emptyBudget, fromInputs, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore } from '../src/data/store'
import { emptyYear, parseYear, serializeYear } from '../src/data/transactions-file'
import type { BudgetFile, Transaction } from '../src/data/types'
import { budgetInputs } from '../src/workbook/budget-inputs'
import { madeUp } from './helpers/made-up'

const T0 = '2027-01-05T09:30:00.000Z'
const T1 = '2027-02-01T08:00:00.000Z'

function madeUpBudget(): BudgetFile {
  return fromInputs(budgetInputs(madeUp().workbook), '2027-01-05', T0)
}

/** The file's text with one change made to its JSON, for the refusal tests. */
function edited(change: (o: any) => void): string {
  const o = JSON.parse(serialize(madeUpBudget()))
  change(o)
  return JSON.stringify(o)
}

function refused(text: string): string {
  const parsed = parseBudget(text)
  if (parsed.ok) throw new Error('expected it to be refused')
  return parsed.problem
}

describe('budget.json', () => {
  it('a made-up budget saved and read back is the same', () => {
    const budget = madeUpBudget()
    const parsed = parseBudget(serialize(budget))
    expect(parsed).toEqual({ ok: true, file: budget })
    expect(budget.lines.length).toBeGreaterThan(10)
  })

  it('a new budget saved and read back is the same, starting the backup count today', () => {
    const budget = emptyBudget('2027-01-05', T0)
    expect(parseBudget(serialize(budget))).toEqual({ ok: true, file: budget })
    expect(budget.people.map((p) => p.name)).toEqual(['Riley'])
    expect(budget.settings).toMatchObject({ firstRun: '2027-01-05', lastBackup: null, backupDays: 30, trackingStart: '2027-01-01', theme: 'system' })
  })

  it('is plain JSON with two-space indents, readable in Notepad', () => {
    const text = serialize(emptyBudget('2027-01-05', T0))
    expect(text).toMatch(/^\{\n {2}"format": 1,\n/)
    expect(text.endsWith('}\n')).toBe(true)
  })

  it('the engine works straight from the file: the same figures as from the inputs it came from', () => {
    const inputs = budgetInputs(madeUp().workbook)
    const parsed = parseBudget(serialize(fromInputs(inputs, '2027-01-05', T0)))
    if (!parsed.ok) throw new Error(parsed.problem)
    const fromFile = toInputs(parsed.file)
    // The workbook has no settlement (step 11): the file says so as null.
    expect(fromFile).toEqual({ ...inputs, settlement: null })
    expect(runBudget(fromFile)).toEqual(runBudget(inputs))
  })

  it('every record has an ID and a last-changed time (D13), and IDs are unique', () => {
    const budget = madeUpBudget()
    const records = [...budget.people, ...budget.incomes, ...budget.lines, ...budget.accounts, ...budget.reserve, budget.settings, budget.purchase]
    for (const r of records) {
      expect(r.id).not.toBe('')
      expect(r.changed).toBe(T0)
    }
    for (const list of [budget.people, budget.incomes, budget.lines, budget.reserve]) {
      expect(new Set(list.map((r) => r.id)).size).toBe(list.length)
    }
  })

  it("a change moves only that record's time", () => {
    const budget = madeUpBudget()
    const line = budget.lines[3]
    const after = changeRecord(budget, 'lines', line.id, { normal: 123.45 }, T1)
    expect(after.lines[3]).toEqual({ ...line, normal: 123.45, changed: T1 })
    after.lines.forEach((l, i) => i !== 3 && expect(l).toBe(budget.lines[i]))
    expect(after.settings).toBe(budget.settings)
    expect(budget.lines[3].normal).toBe(line.normal) // the old one is untouched

    const s = changeSettings(budget, { backupDays: 14 }, T1)
    expect(s.settings).toEqual({ ...budget.settings, backupDays: 14, changed: T1 })
    expect(s.lines).toBe(budget.lines)

    expect(() => changeRecord(budget, 'lines', 'no-such-line', { normal: 1 }, T1)).toThrow('no-such-line')
  })

  it('an added record gets a new permanent ID', () => {
    const budget = emptyBudget('2027-01-05', T0)
    const a = addRecord(budget, 'accounts', { name: 'Everyday', owner: 'shared', kind: 'everyday', imported: true }, T1)
    const b = addRecord(a, 'accounts', { name: 'Savings', owner: 'riley', kind: 'savings', imported: false }, T1)
    expect(b.accounts).toHaveLength(2)
    expect(b.accounts[0].id).not.toBe(b.accounts[1].id)
    expect(b.accounts[0].id).toMatch(/^[0-9a-f-]{36}$/)
    expect(parseBudget(serialize(b))).toEqual({ ok: true, file: b })
  })
})

describe("a budget.json that isn't right is refused, saying where", () => {
  it('not JSON, or cut off part-way', () => {
    const text = serialize(madeUpBudget())
    expect(refused('')).toMatch("isn't complete, valid JSON")
    expect(refused(text.slice(0, text.length / 2))).toMatch("isn't complete, valid JSON")
    expect(refused('[1, 2]')).toBe('budget.json should be a group of fields')
  })

  it('a byte-order mark at the start (some Windows editors add one) is fine', () => {
    const budget = madeUpBudget()
    expect(parseBudget(String.fromCharCode(0xfeff) + serialize(budget))).toEqual({ ok: true, file: budget })
  })

  it('saved by a newer RJPACC, or not an RJPACC file at all', () => {
    expect(refused(edited((o) => (o.format = 2)))).toBe('budget.json was saved by a newer RJPACC (format 2; this one reads format 1)')
    expect(refused(edited((o) => delete o.format))).toMatch('no format number')
  })

  it('a field missing or the wrong kind', () => {
    expect(refused(edited((o) => (o.lines[3].normal = '12')))).toBe('budget.json › lines[3] › normal should be a number')
    expect(refused(edited((o) => delete o.lines[0].frugal))).toBe('budget.json › lines[0] › frugal should be a number')
    expect(refused(edited((o) => (o.lines[0].frequency = 'daily')))).toMatch('budget.json › lines[0] › frequency should be one of: weekly, fortnightly, monthly, quarterly, annual')
    expect(refused(edited((o) => (o.lines[0].firstDue = 13)))).toBe('budget.json › lines[0] › firstDue should be a whole number from 1 to 12')
    expect(refused(edited((o) => (o.settings.backupDays = 0)))).toBe('budget.json › settings › backupDays should be a whole number from 1 up')
    expect(refused(edited((o) => (o.settings.lastBackup = '2027-02-30')))).toBe('budget.json › settings › lastBackup should be a date (YYYY-MM-DD)')
    expect(refused(edited((o) => (o.settings.theme = 'blue')))).toMatch('budget.json › settings › theme should be one of')
    expect(refused(edited((o) => (o.purchase.costs.legal = 'a lot')))).toBe('budget.json › purchase › costs › legal should be a number')
    expect(refused(edited((o) => delete o.reserve))).toBe('budget.json › reserve should be a list')
  })

  it('IDs and times', () => {
    expect(refused(edited((o) => (o.lines[1].id = o.lines[0].id)))).toBe('budget.json › lines[1] has the same id as an earlier one')
    expect(refused(edited((o) => (o.lines[0].id = '')))).toBe('budget.json › lines[0] › id is empty')
    expect(refused(edited((o) => (o.lines[0].changed = 'last Tuesday')))).toBe('budget.json › lines[0] › changed should be a time')
  })

  it('owners are Shared or one of the people (D30)', () => {
    expect(refused(edited((o) => (o.lines[0].owner = 'someone-else')))).toBe('budget.json › lines[0] › owner isn\'t "shared" or one of the people')
    expect(refused(edited((o) => (o.people[0].id = 'shared')))).toMatch('budget.json › people[0] › id can\'t be "shared"')
    expect(refused(edited((o) => (o.people = [])))).toMatch('people is empty')
  })

  it("the messages name fields, never what's in them", () => {
    const problem = refused(edited((o) => (o.lines[0].normal = 'Secret figure 987.65')))
    expect(problem).not.toMatch(/Secret|987/)
  })
})

describe('opening the data (load.ts)', () => {
  it('the first run makes budget.json and saves it straight away', async () => {
    const store = memoryStore()
    const loaded = await loadBudget(store, '2027-01-05', T0)
    expect(loaded.budget?.settings.firstRun).toBe('2027-01-05')
    expect(parseBudget(store.files.get('budget.json')!)).toEqual({ ok: true, file: loaded.budget })
  })

  it('a saved budget opens as it was, and nothing is written', async () => {
    const budget = madeUpBudget()
    const store = memoryStore({ 'budget.json': serialize(budget) })
    const loaded = await loadBudget(store, '2027-03-01', T1)
    expect(loaded.budget).toEqual(budget)
    expect(store.writes).toEqual([])
  })

  it("a file that isn't right is reported and never written over", async () => {
    const text = serialize(madeUpBudget()).slice(0, 500)
    const store = memoryStore({ 'budget.json': text })
    const loaded = await loadBudget(store, '2027-03-01', T1, 'dark')
    expect(loaded).toEqual({ budget: null, problem: "budget.json isn't readable: it isn't complete, valid JSON" })
    expect(store.writes).toEqual([])
    expect(store.files.get('budget.json')).toBe(text)
  })

  it("a file that can't be opened is reported", async () => {
    const store = memoryStore()
    store.read = async () => {
      throw 'Access is denied. (os error 5)'
    }
    expect(await loadBudget(store, '2027-03-01', T1)).toEqual({ budget: null, problem: "RJPACC couldn't open budget.json: Access is denied. (os error 5)" })
  })

  it("a theme chosen before step 3 is carried into the file once (D34)", async () => {
    const store = memoryStore()
    const first = await loadBudget(store, '2027-01-05', T0, 'dark')
    expect(first.budget?.settings.theme).toBe('dark')
    // A later Light in the file isn't overwritten by an old Dark.
    const light = changeSettings(first.budget!, { theme: 'light' }, T1)
    store.files.set('budget.json', serialize(light))
    expect((await loadBudget(store, '2027-01-06', T1, 'dark')).budget?.settings.theme).toBe('light')
  })

  it("a first save that fails still opens, and says it isn't saved", async () => {
    const store = memoryStore()
    store.failNextWrite('There is not enough space on the disk. (os error 112)')
    const loaded = await loadBudget(store, '2027-01-05', T0)
    expect(loaded.budget).not.toBeNull()
    expect(loaded.budget && loaded.save).toEqual({ state: 'failed', problem: 'There is not enough space on the disk. (os error 112)' })
  })
})

describe('a year of transactions', () => {
  const t = (over: Partial<Transaction> = {}): Transaction => ({
    id: 't1',
    changed: T0,
    date: '2027-01-04',
    description: 'MADE-UP GROCER - Visa Purchase',
    cents: -4520,
    account: 'acc1',
    balanceCents: 123456,
    imported: T0,
    kind: 'unsorted',
    line: null,
    sortedBy: null,
    ...over,
  })

  it('saved and read back is the same', () => {
    const year = { ...emptyYear(2027), transactions: [t(), t({ id: 't2', cents: 250000, kind: 'income', balanceCents: null, imported: null }), t({ id: 't3', kind: 'spending', line: 'line-groceries' })] }
    expect(parseYear(serializeYear(year), 2027)).toEqual({ ok: true, file: year })
  })

  it("refuses cents that aren't whole, a date in another year, and spending without a line", () => {
    const text = (over: Partial<Transaction>) => serializeYear({ ...emptyYear(2027), transactions: [t(over)] })
    expect(parseYear(text({ cents: -45.2 }), 2027)).toMatchObject({ ok: false, problem: expect.stringContaining('cents should be a whole number') })
    expect(parseYear(text({ date: '2028-01-01' }), 2027)).toMatchObject({ ok: false, problem: "transactions-2027.json › transactions[0] › date isn't in 2027" })
    expect(parseYear(text({ kind: 'spending' }), 2027)).toMatchObject({ ok: false, problem: expect.stringContaining('line should be set for spending') })
    expect(parseYear(serializeYear(emptyYear(2028)), 2027)).toMatchObject({ ok: false, problem: 'transactions-2027.json › year should be 2027' })
  })
})
