// Step 10: the emergency reserve's ledger in budget.json (D74, D75): dates that
// are a day or a whole month, read from the workbook and from a budget.json of
// before step 10; adding, changing and removing entries, with their checks;
// the order it's counted in; a month's top-up for budget vs actual; and the
// money order's rows in budget vs actual (D73, D76). Every figure is made up.
import { describe, expect, it } from 'vitest'
import { closeMonth, comparison, monthActual, planFor, transfersFor, yearSoFar } from '../src/data/actuals'
import { emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { addEntry, changeEntry, entryProblem, ledgerRows, removeEntry, topUpIn, type EntryFields } from '../src/data/reserve'
import { emptyYear, parseYear, serializeYear } from '../src/data/transactions-file'
import type { BudgetFile, StoredMovement, Transaction } from '../src/data/types'
import { ledgerOrder, runBudget, yearToDate } from '../src/engine'
import { ledgerDate } from '../src/workbook/budget-inputs'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-03-01T09:00:00.000Z'
const TODAY = '2027-03-15'

const entry = (id: string, date: string, cashIn: number, cashOut = 0, what = ''): StoredMovement => ({ id, changed: T0, date, what, cashIn, cashOut })

/** A made-up household: pay 6,000, one living line, a funded purchase, a reserve of 4 months; tracking Normal. */
function budget(reserve: StoredMovement[] = []): BudgetFile {
  const b = emptyBudget('2027-01-01', T0)
  return {
    ...b,
    incomes: [{ id: 'pay', changed: T0, owner: 'riley', frequency: 'monthly', amount: 6000 }],
    lines: [{ id: 'food', changed: T0, name: 'Made-up food', group: 'living', owner: 'shared', frequency: 'monthly', normal: 800, frugal: null, emergency: null, firstDue: null }],
    accounts: [{ id: 'acc', changed: T0, name: 'Made-up Everyday', owner: 'shared', kind: 'everyday', imported: false }],
    settings: { ...b.settings, cashBuffer: 300, etfTarget: 500, extraLoanTarget: 400, reserveMonths: 4, maxPrice: 600000 },
    purchase: {
      ...b.purchase,
      price: 400000,
      rate: 0.06,
      termYears: 30,
      loanLimit: 400000,
      costs: { legal: 0, inspections: 0, moving: 0, transferDuty: 0, lenderCharges: 0, registration: 0, adjustments: 0 },
      gift: 0,
      savings: 100000,
      cashToKeep: 10000,
    },
    reserve,
  }
}

const tx = (id: string, date: string, cents: number, kind: Transaction['kind']): Transaction => ({
  id,
  changed: T0,
  date,
  description: `MADE-UP ${id}`,
  cents,
  account: 'acc',
  balanceCents: null,
  imported: null,
  kind,
  line: null,
  sortedBy: null,
})

const read = (b: unknown): BudgetFile => {
  const parsed = parseBudget(JSON.stringify(b))
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const problemOf = (b: unknown): string => {
  const parsed = parseBudget(JSON.stringify(b))
  if (parsed.ok) throw new Error('read without a problem')
  return parsed.problem
}

describe("a reserve entry's date (D75)", () => {
  it('reads the workbook\'s "Date or period": a day, or a month in words or YYYY-MM', () => {
    expect(ledgerDate('2027-03-15')).toBe('2027-03-15')
    expect(ledgerDate('Jan 2027')).toBe('2027-01')
    expect(ledgerDate(' january 2027 ')).toBe('2027-01')
    expect(ledgerDate('Sept 2027')).toBe('2027-09')
    expect(ledgerDate('Mar-2027')).toBe('2027-03')
    expect(ledgerDate('Mar. 2027')).toBe('2027-03')
    expect(ledgerDate('2027-11')).toBe('2027-11')
    for (const odd of ['', 'Car rego', 'Ja 2027', 'Jan', '2027', '2027-02-30', '2027-13', 'Marchy 2027', '15/03/2027']) expect(ledgerDate(odd), odd).toBeNull()
  })

  it('counts in date order: a whole month before its days, the same date in the order made', () => {
    const list = [entry('a', '2027-03-15', 1), entry('b', '2027-03', 2), entry('c', '2027-02-28', 3), entry('d', '2027-03-15', 4), entry('e', '2027-01', 5)]
    expect(ledgerOrder(list).map((e) => e.id)).toEqual(['e', 'c', 'b', 'a', 'd'])
    // The engine's running balance follows the same order.
    const b = budget(list)
    expect(toInputs(b).reserve.map((r) => r.id)).toEqual(['e', 'c', 'b', 'a', 'd'])
    const f = runBudget(toInputs(b))
    expect(ledgerRows(b, f.reserve.opening).map((r) => r.balance)).toEqual(f.reserve.runningBalance)
    expect(f.reserve.runningBalance.at(-1)).toBeCloseTo(f.reserve.opening + 15, 9)
  })
})

describe('budget.json from before step 10', () => {
  it('reads the old label as a day, a month, or (anything else) tracking start\'s month with the label as what it was', () => {
    const old = JSON.parse(serialize(budget()))
    old.settings.trackingStart = '2027-02-01'
    old.reserve = [
      { id: 'r1', changed: T0, label: '2027-01-20', cashIn: 500, cashOut: 0 },
      { id: 'r2', changed: T0, label: 'Feb 2027', cashIn: 400, cashOut: 0 },
      { id: 'r3', changed: T0, label: ' Car rego ', cashIn: 0, cashOut: 150 },
    ]
    const b = read(old)
    expect(b.reserve.map(({ id, date, what }) => ({ id, date, what }))).toEqual([
      { id: 'r1', date: '2027-01-20', what: '' },
      { id: 'r2', date: '2027-02', what: '' },
      { id: 'r3', date: '2027-02', what: 'Car rego' },
    ])
    // Saved again, it's the new shape.
    const again = JSON.parse(serialize(b))
    expect(again.reserve[0]).toEqual({ id: 'r1', changed: T0, date: '2027-01-20', what: '', cashIn: 500, cashOut: 0 })
    expect(read(again)).toEqual(b)
  })

  it('refuses an entry without a date or a label, or with a date that isn\'t one', () => {
    const b = JSON.parse(serialize(budget([entry('r', '2027-01', 100)])))
    expect(problemOf({ ...b, reserve: [{ ...b.reserve[0], date: '2027-02-30' }] })).toBe('budget.json › reserve[0] › date should be a date (YYYY-MM-DD) or a month (YYYY-MM)')
    const { date: _, ...noDate } = b.reserve[0]
    expect(problemOf({ ...b, reserve: [noDate] })).toContain('reserve[0] › date should be')
    const { what: __, ...noWhat } = b.reserve[0]
    expect(problemOf({ ...b, reserve: [noWhat] })).toContain('reserve[0] › what')
  })

  it("a month marked complete before step 10 kept no transfers: it's compared with today's (D76); one marked since keeps its own", () => {
    const b = closeMonth(budget(), '2027-01', T0)
    expect(b.months[0].transfers).toEqual({ reserveTopUp: expect.any(Number), etf: 0, extraRepayment: 0 })
    const kept = b.months[0].transfers!
    expect(kept.reserveTopUp).toBeGreaterThan(0)
    // Kept as it was, whatever the budget does next.
    // A buffer that leaves less above it than the reserve needs: today's top-up drops.
    const changed = { ...b, settings: { ...b.settings, cashBuffer: 3000 } }
    expect(planFor(changed, '2027-01').transfers).toEqual(kept)
    expect(planFor(changed, '2027-02').transfers!.reserveTopUp).not.toBeCloseTo(kept.reserveTopUp, 2)
    // Read back with and without them.
    expect(read(JSON.parse(serialize(b))).months[0].transfers).toEqual(kept)
    const before = JSON.parse(serialize(changed))
    delete before.months[0].transfers
    const old = read(before)
    expect(old.months[0].transfers).toBeUndefined()
    expect(planFor(old, '2027-01').transfers).toEqual(planFor(old, '2027-02').transfers)
    const bad = JSON.parse(serialize(b))
    bad.months[0].transfers.etf = 'none'
    expect(problemOf(bad)).toBe('budget.json › months[0] › transfers › etf should be a number')
  })
})

describe('the workbook import', () => {
  it("gives an entry it couldn't date tracking start's month (D75)", () => {
    const b = { ...emptyBudget('2027-01-01', T0) }
    const moved = { ...b, settings: { ...b.settings, trackingStart: '2027-04-10' } }
    const inputs = { ...toInputs(budget()), reserve: [{ id: 'Reserve!21', date: '', what: 'Car rego', cashIn: 0, cashOut: 150 }, { id: 'Reserve!22', date: '2027-01', what: '', cashIn: 900, cashOut: 0 }] }
    const imported = importInto(moved, { inputs, firstDue: {} }, T1)
    expect(imported.reserve.map(({ date, what }) => [date, what])).toEqual([
      ['2027-04', 'Car rego'],
      ['2027-01', ''],
    ])
  })
})

describe('adding, changing and removing entries', () => {
  const topUp: EntryFields = { date: '2027-03-15', what: ' Top-up ', cashIn: 630, cashOut: 0 }

  it('checks each entry: a real day or month, not after today, an amount, whole cents', () => {
    expect(entryProblem(topUp, TODAY)).toBeNull()
    expect(entryProblem({ ...topUp, date: '2027-03' }, TODAY)).toBeNull()
    expect(entryProblem({ ...topUp, date: '2026-11-14' }, TODAY)).toBeNull()
    expect(entryProblem({ ...topUp, date: '2027-03-16' }, TODAY)).toBe('Not after today: the ledger holds money that has already moved')
    expect(entryProblem({ ...topUp, date: '2027-04' }, TODAY)).toBe('Not after today: the ledger holds money that has already moved')
    expect(entryProblem({ ...topUp, date: '2027-02-30' }, TODAY)).toBe('A date, or a month and year, is needed')
    expect(entryProblem({ ...topUp, date: '' }, TODAY)).toBe('A date, or a month and year, is needed')
    expect(entryProblem({ ...topUp, cashIn: 0 }, TODAY)).toBe('An amount is needed')
    expect(entryProblem({ ...topUp, cashIn: -5 }, TODAY)).toBe('An amount can’t be below zero')
    expect(entryProblem({ ...topUp, cashIn: 10.005 }, TODAY)).toBe('Dollars and cents: at most two decimals')
    expect(entryProblem({ ...topUp, what: 'x'.repeat(81) }, TODAY)).toBe('What it was, in 80 letters or fewer')
    // A workbook row may hold both.
    expect(entryProblem({ ...topUp, cashOut: 350 }, TODAY)).toBeNull()
  })

  it('adds, changes and removes, each with its time; a removal goes on the removed list (D52)', () => {
    let b = addEntry(budget(), topUp, TODAY, T1)
    const added = b.reserve[0]
    expect(added).toMatchObject({ changed: T1, date: '2027-03-15', what: 'Top-up', cashIn: 630, cashOut: 0 })
    expect(added.id).not.toBe('')
    b = changeEntry(b, added.id, { date: '2027-02', what: 'Car repair', cashIn: 0, cashOut: 820 }, TODAY, T0)
    expect(b.reserve).toEqual([{ id: added.id, changed: T0, date: '2027-02', what: 'Car repair', cashIn: 0, cashOut: 820 }])
    b = removeEntry(b, added.id, T1)
    expect(b.reserve).toEqual([])
    expect(b.removed.at(-1)).toEqual({ id: added.id, list: 'reserve', changed: T1 })
    expect(() => addEntry(budget(), { ...topUp, date: '2027-04-01' }, TODAY, T1)).toThrow('Not after today')
    expect(() => changeEntry(budget([entry('r', '2027-01', 1)]), 'r', { ...topUp, cashIn: 0 }, TODAY, T1)).toThrow('An amount is needed')
  })

  it('moves the balance, the months covered and the investment check', () => {
    const before = runBudget(toInputs(budget()))
    expect(before.investmentCheck).toBe('Build reserve')
    const after = runBudget(toInputs(addEntry(budget(), { ...topUp, cashIn: Math.ceil(before.reserve.remaining * 100) / 100 }, TODAY, T1)))
    expect(after.reserve.balance - before.reserve.target).toBeGreaterThanOrEqual(0)
    expect(after.reserve.balance - before.reserve.target).toBeLessThan(0.01)
    expect(after.investmentCheck).toBe('Ready')
    expect(after.cashFlow.normal.etf).toBeGreaterThan(0)
  })
})

describe("budget vs actual's money order rows (D73, D74)", () => {
  const b = budget([entry('jan', '2027-01', 900), entry('feb1', '2027-02-03', 300), entry('feb2', '2027-02-20', 200, 150), entry('feb3', '2027-02-25', 0, 400)])
  const list = [
    tx('pay', '2027-02-15', 600000, 'income'),
    tx('etf', '2027-02-16', -50000, 'etf'),
    tx('etf-back', '2027-02-17', 5000, 'etf'),
    tx('extra', '2027-02-18', -40000, 'extra-repayment'),
    tx('other', '2027-03-18', -99900, 'extra-repayment'),
  ]

  it("the top-up is the ledger's cash in that month, a withdrawal left out", () => {
    expect(topUpIn(b, '2027-01')).toBe(900)
    expect(topUpIn(b, '2027-02')).toBe(500)
    expect(topUpIn(b, '2027-03')).toBe(0)
    expect(monthActual(list, '2027-02', b, 'household')).toMatchObject({ reserveTopUp: 500, etf: 450, extraRepayment: 400, pay: 6000 })
  })

  it('compares them with the tracking plan, and leaves cash left after transfers', () => {
    const c = comparison(b, list, '2027-02', 'household')
    const flow = runBudget(toInputs(b)).cashFlow.normal
    expect(c.transfers.map((r) => [r.key, r.plan, r.actual])).toEqual([
      ['reserve', flow.reserveTopUp, 500],
      ['etf', flow.etf, 450],
      ['extra', flow.extraRepayment, 400],
    ])
    expect(c.transfers.every((r) => r.moneyIn)).toBe(true)
    expect(c.transfers[1].ahead).toBeCloseTo(450 - flow.etf, 9)
    expect(c.cashLeft!.actual).toBeCloseTo(c.total.actual - 1350, 9)
    expect(c.cashLeft!.plan).toBeCloseTo(c.total.plan - flow.reserveTopUp - flow.etf - flow.extraRepayment, 9)
    // The plan's cash left is Summary's (row 17) when the month plans the monthly averages.
    expect(c.cashLeft!.plan).toBeCloseTo(flow.cashLeft, 9)
    // ETFs and extra repayments aren't spending: Left before transfers is pay less spending.
    expect(c.total.actual).toBe(6000)
  })

  it("a month's planned transfers are the money order as the month began: its own top-up doesn't move them (D76)", () => {
    // A reserve of 12 months: further from its target than one month's top-up.
    const b0 = budget()
    const start = { ...b0, settings: { ...b0.settings, reserveMonths: 12 } }
    const f = runBudget(toInputs(start))
    const flow = f.cashFlow.normal
    expect(f.reserve.remaining).toBeGreaterThan(flow.reserveTopUp)
    // May's planned top-up, then May's top-up recorded as planned: May still went to plan.
    const may = transfersFor(start, '2027-05')
    const done = addEntry(start, { date: '2027-05-03', what: '', cashIn: Math.round(may.reserveTopUp * 100) / 100, cashOut: 0 }, '2027-05-10', T1)
    expect(transfersFor(done, '2027-05')).toEqual(may)
    expect(comparison(done, [], '2027-05', 'household').transfers[0].ahead).toBeCloseTo(0, 2)
    // A top-up that fills the reserve: May was still Build reserve; June is Ready, with ETFs planned.
    const full = addEntry(start, { date: '2027-05-03', what: '', cashIn: Math.ceil(f.reserve.remaining * 100) / 100, cashOut: 0 }, '2027-05-10', T1)
    expect(transfersFor(full, '2027-05')).toEqual(may)
    expect(transfersFor(full, '2027-06')).toMatchObject({ reserveTopUp: 0, etf: flow.etfLimit < 500 ? flow.etfLimit : 500 })
    // A whole month's entry counts as in that month: not before it.
    const monthOnly = addEntry(start, { date: '2027-05', what: '', cashIn: 100, cashOut: 0 }, '2027-05-10', T1)
    expect(transfersFor(monthOnly, '2027-05')).toEqual(may)
  })

  it("a person's view has none (D40); the year to date adds them up", () => {
    const person = comparison(b, list, '2027-02', { person: 'riley' })
    expect(person.transfers).toEqual([])
    expect(person.cashLeft).toBeNull()
    const closed = closeMonth(closeMonth(b, '2027-01', T1), '2027-02', T1)
    const ytd = yearSoFar(closed, list, '2027', 'household').total
    expect(ytd.transfers.map((r) => r.actual)).toEqual([1400, 450, 400])
    expect(ytd.cashLeft!.actual).toBeCloseTo(ytd.total.actual - 2250, 9)
    expect(yearSoFar(closed, list, '2027', { person: 'riley' }).total.transfers).toEqual([])
    expect(yearToDate([]).transfers.map((r) => r.actual)).toEqual([0, 0, 0])
  })

  it('ETF contribution and Extra repayment are kept in a year file and in a rule', () => {
    const year = { ...emptyYear(2027), transactions: list }
    const back = parseYear(serializeYear(year), 2027)
    expect(back.ok && back.file.transactions.map((t) => t.kind)).toEqual(['income', 'etf', 'etf', 'extra-repayment', 'extra-repayment'])
    const withRule = { ...b, rules: [{ id: 'rule', changed: T0, words: 'MADE-UP BROKER', kind: 'etf' as const, line: null }] }
    expect(read(JSON.parse(serialize(withRule))).rules[0].kind).toBe('etf')
  })
})
