// Step 8: budget vs actual worked out by hand on small made-up budgets
// (src/engine/actuals.ts, src/data/actuals.ts; D66–D69): bills planned in
// their due months, what counts as actual, a person's view, months marked
// complete keeping their plan, year to date, and the file's new parts.
// Every name and figure is made up.
import { describe, expect, it } from 'vitest'
import { closeMonth, closedIn, comparison, monthActual, planFor, reopenMonth, yearSoFar } from '../src/data/actuals'
import { addRecord, changeRecord, changeSettings, emptyBudget, parseBudget, removeLine, serialize } from '../src/data/budget-file'
import { emptyYear, parseYear, serializeYear } from '../src/data/transactions-file'
import type { BudgetFile, StoredLine, Transaction } from '../src/data/types'
import { lineInMonth, type ActualRow, type Comparison } from '../src/engine'
import type { BudgetLine } from '../src/engine/types'

const T0 = '2027-01-01T00:00:00.000Z'
const T1 = '2027-03-01T00:00:00.000Z'
const SHARED_ACC = 'acc-shared'
const MY_ACC = 'acc-mine'
const PARTNER_ACC = 'acc-partner'
const PARTNER = 'partner-1'

const line = (over: Partial<BudgetLine> = {}): BudgetLine => ({ id: 'l', name: 'Made-up', group: 'living', owner: 'shared', frequency: 'monthly', normal: 120, frugal: null, emergency: null, ...over })

describe('a line planned in a month (D67)', () => {
  const months = (l: BudgetLine, firstDue: number | null, plan: 'normal' | 'frugal' = 'normal') => Array.from({ length: 12 }, (_, i) => lineInMonth(l, plan, i + 1, firstDue))
  it('a quarterly bill from February: in full in Feb, May, Aug, Nov', () => {
    expect(months(line({ frequency: 'quarterly', normal: 300 }), 2)).toEqual([0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0])
  })
  it('a quarterly bill from November falls in the same months', () => {
    expect(months(line({ frequency: 'quarterly', normal: 300 }), 11)).toEqual([0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0])
  })
  it('an annual bill: in its month only', () => {
    expect(months(line({ frequency: 'annual', normal: 900 }), 11)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 900, 0])
  })
  it('without a first due month, the monthly average, as the workbook', () => {
    expect(months(line({ frequency: 'quarterly', normal: 300 }), null)).toEqual(Array(12).fill(100))
    expect(months(line({ frequency: 'annual', normal: 900 }), null)).toEqual(Array(12).fill(75))
  })
  it('weekly and fortnightly lines are always the average, a first due month or not', () => {
    expect(lineInMonth(line({ frequency: 'weekly', normal: 30 }), 'normal', 3, 3)).toBeCloseTo((30 * 52) / 12, 12)
    expect(lineInMonth(line({ frequency: 'fortnightly', normal: 60 }), 'normal', 3, null)).toBeCloseTo((60 * 26) / 12, 12)
  })
  it("the plan's override: a paused bill is 0 even in its due month", () => {
    expect(months(line({ frequency: 'annual', normal: 900, frugal: 0 }), 4, 'frugal')).toEqual(Array(12).fill(0))
    expect(months(line({ frequency: 'annual', normal: 900, frugal: 600 }), 4, 'frugal')[3]).toBe(600)
  })
})

/** A small made-up budget: Riley's pay, a partner, three accounts, a few lines. */
function budget(): BudgetFile {
  let b = emptyBudget('2027-01-01', T0)
  b = addRecord(b, 'people', { name: 'Partner' }, T0)
  b = { ...b, people: b.people.map((p) => (p.name === 'Partner' ? { ...p, id: PARTNER } : p)) }
  b = changeSettings(b, { trackingPlan: 'frugal' }, T0)
  const stored = (id: string, over: Partial<StoredLine>): StoredLine => ({ ...line({ id, ...over }), changed: T0, firstDue: null, ...over })
  return {
    ...b,
    incomes: [
      { id: 'pay-riley', changed: T0, owner: 'riley', frequency: 'monthly', amount: 4000 },
      { id: 'pay-partner', changed: T0, owner: PARTNER, frequency: 'monthly', amount: 3000 },
    ],
    lines: [
      stored('food', { name: 'Food', normal: 600, frugal: 500 }),
      stored('hobby', { name: 'Hobby', owner: PARTNER, normal: 80 }),
      stored('insurance', { name: 'Insurance', group: 'home', frequency: 'annual', normal: 1200, firstDue: 3 }),
      stored('stream-a', { name: 'Stream A', group: 'subscriptions', normal: 15 }),
      stored('stream-b', { name: 'Stream B', group: 'subscriptions', frequency: 'annual', normal: 120 }),
    ],
    accounts: [
      { id: SHARED_ACC, changed: T0, name: 'Joint', owner: 'shared', kind: 'everyday', imported: false },
      { id: MY_ACC, changed: T0, name: 'Mine', owner: 'riley', kind: 'everyday', imported: false },
      { id: PARTNER_ACC, changed: T0, name: 'Theirs', owner: PARTNER, kind: 'everyday', imported: false },
    ],
    purchase: { ...b.purchase, price: 400000, rate: 0.06, termYears: 30, loanLimit: 400000, gift: 0, savings: 100000, cashToKeep: 20000, costs: { legal: 0, inspections: 0, moving: 0, transferDuty: 0, lenderCharges: 0, registration: 0, adjustments: 0 } },
  }
}

let n = 0
const tx = (date: string, cents: number, kind: Transaction['kind'], over: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`,
  changed: T0,
  date,
  description: `Made-up ${n}`,
  cents,
  account: SHARED_ACC,
  balanceCents: null,
  imported: null,
  kind,
  line: null,
  sortedBy: null,
  ...over,
})
const spend = (date: string, cents: number, lineId: string, over: Partial<Transaction> = {}) => tx(date, cents, 'spending', { line: lineId, ...over })
const rowOf = (c: Comparison, key: string): ActualRow | undefined => c.rows.find((r) => r.key === key)

describe("what counts as a month's actual", () => {
  const b = budget()
  const list = [
    spend('2027-03-02', -12000, 'food'),
    spend('2027-03-09', -4550, 'food'),
    spend('2027-03-10', 1000, 'food'), // a refund
    spend('2027-04-01', -9900, 'food'), // another month
    tx('2027-03-15', 400000, 'income', { account: MY_ACC }),
    tx('2027-03-15', 300000, 'income', { account: PARTNER_ACC }),
    tx('2027-03-20', 25000, 'irregular-income', { account: MY_ACC }),
    tx('2027-03-01', -239000, 'mortgage'),
    tx('2027-03-05', -50000, 'not-spending'),
    tx('2027-03-06', -3300, 'unsorted', { account: PARTNER_ACC }),
    tx('2027-03-07', 1100, 'unsorted'),
  ]

  it('the household: everything but Not spending, refunds taken off, in dollars', () => {
    const a = monthActual(list, '2027-03', b, 'household')
    expect(a.lines).toEqual({ food: 155.5 })
    expect(a.pay).toBe(7000)
    expect(a.irregular).toBe(250)
    expect(a.mortgage).toBe(2390)
    expect(a.unsorted).toBe(22) // 33.00 out less 11.00 in
  })

  it("a person: pay, irregular income and Not sorted from their own and Shared accounts; spending by line from any account", () => {
    const a = monthActual(list, '2027-03', b, { person: 'riley' })
    expect(a.pay).toBe(4000)
    expect(a.irregular).toBe(250)
    expect(a.unsorted).toBe(-11) // only the Shared account's 11.00 in
    expect(a.lines).toEqual({ food: 155.5 })
  })

  it('the rows, as the Actuals sheet orders them (subscriptions among the living costs), with ahead positive when good', () => {
    const c = comparison(b, list, '2027-03', 'household')
    expect(c.rows.map((r) => r.key)).toEqual(['pay', 'irregular', 'mortgage', 'food', 'hobby', 'subscriptions', 'insurance', 'unsorted'])
    expect(rowOf(c, 'pay')).toMatchObject({ plan: 7000, actual: 7000, ahead: 0, moneyIn: true })
    expect(rowOf(c, 'irregular')).toMatchObject({ plan: 0, actual: 250, ahead: 250 })
    expect(rowOf(c, 'food')).toMatchObject({ plan: 500, actual: 155.5, ahead: 344.5, moneyIn: false }) // Frugal's 500
    expect(rowOf(c, 'insurance')).toMatchObject({ plan: 1200, actual: 0 }) // due in March
    expect(rowOf(c, 'subscriptions')!.plan).toBeCloseTo(15 + 10, 9) // Stream B has no due month: its average
    expect(rowOf(c, 'unsorted')).toMatchObject({ plan: 0, actual: 22, ahead: -22 })
    const mortgage = rowOf(c, 'mortgage')!
    expect(mortgage.actual).toBe(2390)
    // Left before transfers: money in less money out, planned and actual.
    const out = (pick: (r: ActualRow) => number) => c.rows.filter((r) => !r.moneyIn).reduce((s, r) => s + pick(r), 0)
    expect(c.total.plan).toBeCloseTo(7000 - out((r) => r.plan), 9)
    expect(c.total.actual).toBeCloseTo(7250 - out((r) => r.actual), 9)
    expect(c.total.ahead).toBeCloseTo(c.total.actual - c.total.plan, 9)
  })

  it("a person's view: their lines and Shared ones, their pay, no mortgage (D40)", () => {
    const c = comparison(b, list, '2027-03', { person: 'riley' })
    expect(c.rows.map((r) => r.key)).toEqual(['pay', 'irregular', 'food', 'subscriptions', 'insurance', 'unsorted'])
    expect(rowOf(c, 'pay')!.plan).toBe(4000)
    const partner = comparison(b, list, '2027-03', { person: PARTNER })
    expect(partner.rows.map((r) => r.key)).toContain('hobby')
    expect(rowOf(partner, 'pay')).toMatchObject({ plan: 3000, actual: 3000 })
  })

  it('an annual bill outside its month plans nothing', () => {
    expect(rowOf(comparison(b, list, '2027-04', 'household'), 'insurance')!.plan).toBe(0)
  })
})

describe('a month marked complete (D68)', () => {
  const list = [spend('2027-02-03', -45000, 'food'), spend('2027-03-03', -52000, 'food'), spend('2027-12-03', -10000, 'food'), spend('2028-01-03', -20000, 'food')]

  it('keeps its plan when the budget changes, a line goes, or the tracking plan changes', () => {
    let b = closeMonth(budget(), '2027-02', T1)
    expect(b.months).toHaveLength(1)
    expect(b.months[0]).toMatchObject({ month: '2027-02', plan: 'frugal' })
    const before = comparison(b, list, '2027-02', 'household')
    b = changeRecord(b, 'lines', 'food', { frugal: 900 }, T1)
    b = removeLine(b, 'hobby', T1)
    b = changeSettings(b, { trackingPlan: 'emergency' }, T1)
    expect(comparison(b, list, '2027-02', 'household')).toEqual(before)
    expect(planFor(b, '2027-02').plan).toBe('frugal')
    // A month not marked complete follows the budget as it is.
    expect(planFor(b, '2027-03').plan).toBe('emergency')
    expect(rowOf(comparison(b, list, '2027-03', 'household'), 'food')!.plan).toBe(600)
  })

  it('a line added since shows with what was spent on it, planned at 0', () => {
    let b = closeMonth(budget(), '2027-02', T1)
    b = addRecord(b, 'lines', { name: 'New line', group: 'living', owner: 'shared', frequency: 'monthly', normal: 50, frugal: null, emergency: null, firstDue: null }, T1)
    const added = b.lines.at(-1)!.id
    const c = comparison(b, [spend('2027-02-10', -2000, added)], '2027-02', 'household')
    expect(rowOf(c, added)).toMatchObject({ name: 'New line', plan: 0, actual: 20 })
  })

  it('marking it not complete lets go of its plan, onto the removed list', () => {
    const closed = closeMonth(budget(), '2027-02', T1)
    const b = reopenMonth(closed, '2027-02', T1)
    expect(b.months).toEqual([])
    expect(b.removed).toContainEqual({ id: closed.months[0].id, list: 'months', changed: T1 })
    expect(() => reopenMonth(b, '2027-02', T1)).toThrow("isn't marked complete")
    expect(() => closeMonth(closed, '2027-02', T1)).toThrow('already marked complete')
  })

  it("year to date adds up only that year's complete months, each against its own plan", () => {
    let b = budget()
    for (const m of ['2027-02', '2027-03', '2027-12', '2028-01']) b = closeMonth(b, m, T1)
    const ytd = yearSoFar(b, list, '2027', 'household')
    expect(ytd.months.map((m) => m.month)).toEqual(['2027-02', '2027-03', '2027-12'])
    expect(rowOf(ytd.total, 'food')).toMatchObject({ plan: 1500, actual: 1070, ahead: 430 })
    expect(yearSoFar(b, list, '2028', 'household').months.map((m) => m.month)).toEqual(['2028-01'])
    // A month before tracking starts doesn't count.
    expect(closedIn(changeSettings(b, { trackingStart: '2027-03-01' }, T1), '2027')).toEqual(['2027-03', '2027-12'])
  })
})

describe('the file (D47, D52, D66, D68)', () => {
  it('reads the months marked complete back unchanged', () => {
    const b = closeMonth(closeMonth(budget(), '2027-02', T1), '2027-03', T1)
    expect(parseBudget(serialize(b))).toEqual({ ok: true, file: b })
  })

  it('a file from before step 8 has none marked complete', () => {
    const o = JSON.parse(serialize(budget()))
    delete o.months
    const parsed = parseBudget(JSON.stringify(o))
    expect(parsed.ok && parsed.file.months).toEqual([])
  })

  it('refuses a month marked twice, a month that isn\'t one, and a plan that isn\'t one of the three', () => {
    const b = closeMonth(closeMonth(budget(), '2027-02', T1), '2027-03', T1)
    const o = JSON.parse(serialize(b))
    const twice = structuredClone(o)
    twice.months[1].month = '2027-02'
    expect(parseBudget(JSON.stringify(twice))).toMatchObject({ ok: false, problem: 'budget.json › months[1] is a month already marked complete' })
    const notMonth = structuredClone(o)
    notMonth.months[0].month = '2027-13'
    expect(parseBudget(JSON.stringify(notMonth))).toMatchObject({ ok: false, problem: 'budget.json › months[0] › month should be a month (YYYY-MM)' })
    const plan = structuredClone(o)
    plan.months[0].plan = 'lavish'
    expect(parseBudget(JSON.stringify(plan))).toMatchObject({ ok: false })
    const amount = structuredClone(o)
    amount.months[0].lines.food.amount = 'lots'
    expect(parseBudget(JSON.stringify(amount))).toMatchObject({ ok: false, problem: 'budget.json › months[0] › lines › food › amount should be a number' })
  })

  it('takes Mortgage as what a transaction is, and as a rule (D66)', () => {
    const year = { ...emptyYear(2027), transactions: [tx('2027-03-01', -239000, 'mortgage')] }
    expect(parseYear(serializeYear(year), 2027)).toEqual({ ok: true, file: year })
    const b = addRecord(budget(), 'rules', { words: 'MADE-UP LENDER', kind: 'mortgage', line: null }, T1)
    expect(parseBudget(serialize(b))).toEqual({ ok: true, file: b })
  })
})
