// Importing the budget workbook (step 4; design §8; D49–D51), on the made-up
// workbooks only: what's read, how it goes into budget.json, that the engine
// then gives the workbook's own Summary figures, re-importing over a budget,
// the bill months, and the files that are refused.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, isEmpty, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { PLANS, SHARED } from '../src/engine/types'
import { readBudget } from '../src/workbook/budget-inputs'
import { fromWorkbook, importWorkbook, LAYOUT, type WorkbookImport } from '../src/workbook/import'
import { cellAt, readWorkbook, type Workbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES, madeUp, type Variant } from './helpers/made-up'

const TODAY = '2027-01-01'
const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-02-01T09:00:00.000Z'

/** A fresh copy of a made-up workbook, safe to change in a test. */
const fresh = (variant: Variant = 'base'): Workbook => readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES[variant])))
const bytesOf = (variant: Variant) => new Uint8Array(readFileSync(MADE_UP_FILES[variant]))

function read(wb: Workbook): WorkbookImport {
  const r = fromWorkbook(wb)
  if (!r.ok) throw new Error(r.problem)
  return r.read
}
function problemOf(wb: Workbook): string {
  const r = fromWorkbook(wb)
  if (r.ok) throw new Error('expected a refusal')
  return r.problem
}

/** The Bills sheet's bill months, worked out here independently: row by row, following each row's column A formula to its line. */
function billMonthsByHand(variant: Variant): Record<string, number> {
  const wb = madeUp(variant).workbook
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const found: Record<string, number> = {}
  for (let row = 5; row <= 45; row++) {
    const month = cellAt(wb, `Bills!C${row}`)?.value
    if (month === undefined) continue
    const source = /(Spending|Subscriptions)!A(\d+)/.exec(cellAt(wb, `Bills!A${row}`)!.formula!)!
    found[`${source[1]}!${source[2]}`] = months.indexOf(String(month)) + 1
  }
  return found
}

describe.each(['base', 'ready'] as const)('importing the made-up workbook (%s)', (variant) => {
  const made = madeUp(variant)
  const r = importWorkbook(bytesOf(variant))
  if (!r.ok) throw new Error(r.problem)
  const imp = r.read
  const file = importInto(emptyBudget(TODAY, T0), imp, T1)

  it("reads it with nothing odd, and the engine's Summary figures match the ones Excel stored", () => {
    expect(imp.problems).toEqual([])
    expect(imp.check).toEqual({ state: 'matches', compared: 49 })
  })

  it('brings in every line in the workbook\'s order, as the reader reads them, all Shared', () => {
    const lines = readBudget(made.workbook).inputs.lines
    expect(file.lines.map((l) => [l.name, l.group, l.frequency, l.normal, l.frugal, l.emergency])).toEqual(
      lines.map((l) => [l.name, l.group, l.frequency, l.normal, l.frugal, l.emergency]),
    )
    expect(new Set(file.lines.map((l) => l.owner))).toEqual(new Set([SHARED]))
    expect(file.lines.filter((l) => l.group === 'subscriptions').length).toBeGreaterThan(0)
    expect(file.lines.filter((l) => l.group === 'home').length).toBeGreaterThan(0)
  })

  it("gives every record a new permanent ID and the import's time", () => {
    const records = [...file.lines, ...file.incomes, ...file.reserve]
    const ids = records.map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/)
    for (const x of [...records, file.settings, file.purchase]) expect(x.changed).toBe(T1)
  })

  it("makes the net pay Riley's monthly income, and brings in the settings, purchase and reserve", () => {
    expect(file.incomes.map(({ owner, frequency, amount }) => ({ owner, frequency, amount }))).toEqual([
      { owner: 'riley', frequency: 'monthly', amount: made.input('Summary!B23') },
    ])
    const { settings, purchase, reserve } = imp.inputs
    expect(toInputs(file).settings).toEqual(settings)
    expect(toInputs(file).purchase).toEqual(purchase)
    expect(file.reserve.map(({ date, what, cashIn, cashOut }) => ({ date, what, cashIn, cashOut }))).toEqual(reserve.map(({ date, what, cashIn, cashOut }) => ({ date, what, cashIn, cashOut })))
    expect(file.reserve.length).toBeGreaterThan(0)
  })

  it("keeps the app's own settings as they were", () => {
    const before = emptyBudget(TODAY, T0).settings
    const { trackingStart, backupDays, theme, lastBackup, firstRun } = file.settings
    expect({ trackingStart, backupDays, theme, lastBackup, firstRun }).toEqual({
      trackingStart: before.trackingStart,
      backupDays: before.backupDays,
      theme: before.theme,
      lastBackup: before.lastBackup,
      firstRun: before.firstRun,
    })
  })

  it("takes each bill's first due month from the Bills sheet", () => {
    const byHand = billMonthsByHand(variant)
    expect(Object.keys(byHand).length).toBeGreaterThan(0)
    const readerIds = readBudget(made.workbook).inputs.lines.map((l) => l.id)
    // budget.json's lines are in the reader's order, so the two line up.
    const months = Object.fromEntries(file.lines.map((l, i) => [readerIds[i], l.firstDue]))
    for (const id of readerIds) expect(months[id], id).toBe(byHand[id] ?? null)
  })

  it('from the saved file, the engine gives every Summary figure Excel stored, to half a cent', () => {
    const parsed = parseBudget(serialize(file))
    if (!parsed.ok) throw new Error(parsed.problem)
    expect(parsed.file).toEqual(file)
    // The same text too: the next save after opening doesn't reorder the file.
    expect(serialize(parsed.file)).toBe(serialize(file))
    const f = runBudget(toInputs(parsed.file))
    const rows = { 5: 'pay', 9: 'total', 10: 'leftBeforeTransfers', 13: 'reserveTopUp', 15: 'etf', 16: 'extraRepayment', 17: 'cashLeft' } as const
    for (const [i, plan] of PLANS.entries()) {
      const col = 'BCD'[i]
      for (const [row, key] of Object.entries(rows)) expect(f.cashFlow[plan][key]).toBeCloseTo(made.figure(`Summary!${col}${row}`), 2)
    }
    expect(f.investmentCheck).toBe(made.result('Summary!B30'))
  })

  it("isn't empty once imported", () => {
    expect(isEmpty(emptyBudget(TODAY, T0))).toBe(true)
    expect(isEmpty(file)).toBe(false)
  })
})

describe('what counts as an empty budget (nothing an import would replace)', () => {
  const empty = emptyBudget(TODAY, T0)
  it.each<[string, (b: BudgetFile) => BudgetFile]>([
    ['a reserve entry', (b) => ({ ...b, reserve: [{ id: 'r', changed: T0, date: '2027-01', what: '', cashIn: 100, cashOut: 0 }] })],
    ['a plan setting', (b) => ({ ...b, settings: { ...b.settings, cashBuffer: 500 } })],
    ['another tracking plan', (b) => ({ ...b, settings: { ...b.settings, trackingPlan: 'frugal' } })],
    ['a purchase figure', (b) => ({ ...b, purchase: { ...b.purchase, price: 400000 } })],
    ['a settlement cost', (b) => ({ ...b, purchase: { ...b.purchase, costs: { ...b.purchase.costs, legal: 0 } } })],
  ])('%s makes it not empty', (_, change) => {
    expect(isEmpty(change(empty))).toBe(false)
  })

  it("the app's own settings and the accounts don't count", () => {
    const b: BudgetFile = {
      ...empty,
      settings: { ...empty.settings, theme: 'dark', lastBackup: '2027-01-02', backupDays: 7 },
      accounts: [{ id: 'a', name: 'Everyday', owner: SHARED, kind: 'everyday', imported: true, changed: T0 }],
    }
    expect(isEmpty(b)).toBe(true)
  })
})

describe('importing over a budget that already holds something (D50)', () => {
  const imp = read(fresh())
  const first = importInto(emptyBudget(TODAY, T0), imp, T0)
  const partnerLine = { ...first.lines[0], id: 'p-line', owner: 'sam', name: 'Sam\'s gym' }
  const before: BudgetFile = {
    ...first,
    people: [...first.people, { id: 'sam', name: 'Sam', changed: T0 }],
    incomes: [...first.incomes, { id: 'p-pay', owner: 'sam', frequency: 'fortnightly', amount: 1500, changed: T0 }],
    lines: [...first.lines, partnerLine],
    accounts: [{ id: 'acct', name: 'Everyday', owner: SHARED, kind: 'everyday', imported: true, changed: T0 }],
    settings: { ...first.settings, theme: 'dark', lastBackup: '2027-01-15', backupDays: 14 },
  }
  const after = importInto(before, imp, T1)

  it("replaces Shared and Riley's lines and income, and keeps the partner's", () => {
    expect(after.lines).toHaveLength(imp.inputs.lines.length + 1)
    expect(after.lines.at(-1)).toEqual(partnerLine)
    expect(after.lines.slice(0, -1).every((l) => l.changed === T1 && l.owner === SHARED)).toBe(true)
    expect(after.incomes.map((i) => i.owner)).toEqual(['riley', 'sam'])
    expect(after.incomes[1].id).toBe('p-pay')
  })

  it('a line with the same group and name keeps its ID, and so does Riley\'s income, so what points at them stays linked', () => {
    expect(after.lines.slice(0, -1).map((l) => l.id)).toEqual(first.lines.map((l) => l.id))
    expect(after.incomes[0].id).toBe(first.incomes[0].id)
  })

  it('a line renamed since, or one in another group, gets a new ID; each old ID is used once at most', () => {
    const renamed: BudgetFile = {
      ...first,
      lines: first.lines.map((l, i) => (i === 0 ? { ...l, name: `${l.name} (old)` } : i === 1 ? { ...l, group: l.group === 'home' ? 'living' : 'home' } : l)),
    }
    // Two of the same name in the workbook: only the first takes the old ID.
    const doubled = { ...imp, inputs: { ...imp.inputs, lines: [...imp.inputs.lines, { ...imp.inputs.lines[2], id: 'Spending!99' }] } }
    const again = importInto(renamed, doubled, T1)
    const ids = again.lines.map((l) => l.id)
    expect(ids[0]).not.toBe(first.lines[0].id)
    expect(ids[1]).not.toBe(first.lines[1].id)
    expect(ids[2]).toBe(first.lines[2].id)
    expect(ids.at(-1)).not.toBe(first.lines[2].id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps the people, the accounts and the app\'s own settings', () => {
    expect(after.people).toEqual(before.people)
    expect(after.accounts).toEqual(before.accounts)
    expect(after.settings).toMatchObject({ theme: 'dark', lastBackup: '2027-01-15', backupDays: 14, firstRun: TODAY })
    expect(after.purchase.id).toBe('purchase')
  })

  it('reads back as a good file', () => {
    const parsed = parseBudget(serialize(after))
    expect(parsed.ok).toBe(true)
  })
})

describe('files that are refused, with nothing changed', () => {
  it("something that isn't an .xlsx", () => {
    const r = importWorkbook(new TextEncoder().encode('Date,Description,Credit,Debit,Balance'))
    expect(r).toEqual({ ok: false, problem: expect.stringContaining("isn't an Excel workbook") })
  })

  it('a workbook without one of the sheets', () => {
    const wb = fresh()
    delete wb.sheets.Bills
    expect(problemOf(wb)).toContain('no Bills sheet')
  })

  it.each(Object.keys(LAYOUT))('a workbook whose %s has moved', (ref) => {
    const wb = fresh()
    const [sheet, address] = ref.split('!')
    wb.sheets[sheet][address] = { value: 'Something else', style: 0 }
    expect(problemOf(wb)).toContain(`${ref} should say "${LAYOUT[ref]}"`)
  })

  it('a label in another case or with spaces around it still counts', () => {
    const wb = fresh()
    wb.sheets.Summary.A23 = { value: '  NET PAY ', style: 0 }
    expect(fromWorkbook(wb).ok).toBe(true)
  })
})

describe("comparing with the workbook's stored figures", () => {
  it('says so when the workbook has none (never saved by Excel)', () => {
    const wb = fresh()
    for (const cell of Object.values(wb.sheets.Summary)) if (cell.formula !== undefined) delete cell.value
    expect(read(wb).check).toEqual({ state: 'no-results' })
  })

  it('names a figure that differs', () => {
    const wb = fresh()
    const cell = wb.sheets.Summary.C10
    cell.value = (cell.value as number) + 1
    const check = read(wb).check
    expect(check.state).toBe('differs')
    if (check.state !== 'differs') return
    expect(check.differences).toHaveLength(1)
    expect(check.differences[0]).toMatch(/^Summary!C10: RJPACC /)
  })

  it('names a stored figure that is missing, and an investment check that differs', () => {
    const wb = fresh()
    delete wb.sheets.Summary.D17.value
    wb.sheets.Summary.B30.value = 'Ready'
    const check = read(wb).check
    expect(check.state === 'differs' && check.differences).toEqual([
      'Summary!D17: the workbook has no stored figure',
      'Summary!B30: RJPACC "Build reserve", the workbook "Ready"',
    ])
  })
})

describe('bill months, read as the Bills sheet reads them', () => {
  const lineIds = new Set(readBudget(madeUp().workbook).inputs.lines.map((l) => l.id))
  /** Bills rows: one with a line, and one spare row with none. */
  const rows = { withLine: 0, spare: 0 }
  for (let row = 5; row <= 45; row++) {
    const source = /(Spending|Subscriptions)!A(\d+)/.exec(cellAt(madeUp().workbook, `Bills!A${row}`)!.formula!)!
    const has = lineIds.has(`${source[1]}!${source[2]}`)
    if (has && !rows.withLine && cellAt(madeUp().workbook, `Bills!C${row}`) === undefined) rows.withLine = row
    if (!has && !rows.spare) rows.spare = row
  }
  const lineAt = (row: number) => {
    const source = /(Spending|Subscriptions)!A(\d+)/.exec(cellAt(madeUp().workbook, `Bills!A${row}`)!.formula!)!
    return `${source[1]}!${source[2]}`
  }

  it('finds the rows it needs in the made-up workbook', () => {
    expect(rows.withLine).toBeGreaterThan(0)
    expect(rows.spare).toBeGreaterThan(0)
  })

  it('in any case', () => {
    const wb = fresh()
    wb.sheets.Bills[`C${rows.withLine}`] = { value: 'jUL', style: 0 }
    const r = read(wb)
    expect(r.firstDue[lineAt(rows.withLine)]).toBe(7)
    expect(r.problems).toEqual([])
  })

  it.each([
    ['a month spelled another way', 'Sept'],
    ['a month with a space after it', 'Mar '],
    ['a number', 3],
  ])('%s leaves the bill unscheduled, and is listed', (_, value) => {
    const wb = fresh()
    wb.sheets.Bills[`C${rows.withLine}`] = { value, style: 0 }
    const r = read(wb)
    expect(r.firstDue[lineAt(rows.withLine)]).toBeUndefined()
    expect(r.problems).toEqual([`Bills!C${rows.withLine}: not a month (Jan to Dec); the bill stays unscheduled`])
  })

  it('a month on a row with no bill is left out, and listed', () => {
    const wb = fresh()
    wb.sheets.Bills[`C${rows.spare}`] = { value: 'Jan', style: 0 }
    const r = read(wb)
    expect(r.problems).toEqual([`Bills!C${rows.spare}: a month on a row with no bill; left out`])
    expect(Object.keys(r.firstDue)).not.toContain(lineAt(rows.spare))
  })

  it('a formula where a month is chosen counts as its result, and is listed', () => {
    const wb = fresh()
    wb.sheets.Bills[`C${rows.withLine}`] = { value: 'Feb', formula: '"Feb"', style: 0 }
    const r = read(wb)
    expect(r.firstDue[lineAt(rows.withLine)]).toBe(2)
    expect(r.problems).toEqual([`Bills!C${rows.withLine}: a formula where a month is chosen; its result is used`])
  })
})
