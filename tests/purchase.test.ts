// The purchase and the settlement switch (step 11; D6, D18, D77–D80): the loan
// RJPACC counts with before and after settlement, in the engine (the mortgage
// in every plan, Periods, the reserve's opening balance and target, the
// investment check, budget vs actual's planned mortgage), and in budget.json
// (reading and writing it, its refusals, recording, changing and taking away
// the settlement, showing the page, the workbook import keeping it). Every
// figure is made up. The Purchase sheet's own figures are tested against Excel
// in engine-workbook.test.ts.
import { describe, expect, it } from 'vitest'
import { beforeFirstRepayment, beforeSettlement, closeMonth, planFor, transfersFor } from '../src/data/actuals'
import { emptyBudget, importInto, isEmpty, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import {
  changePurchase,
  changeSettlement,
  percentToRate,
  purchasePageShown,
  rateToPercent,
  settle,
  settlementProblem,
  showPurchasePage,
  unsettle,
  type SettlementFields,
} from '../src/data/purchase'
import type { BudgetFile } from '../src/data/types'
import { pmt, runBudget } from '../src/engine'
import { workedRepayment } from '../src/ui/SettlementDialog'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-03-01T09:00:00.000Z'
const TODAY = '2027-03-15'

/** A made-up household: pay 6,000, one living line, a funded purchase (a loan of 310,000), a reserve of 8 months; tracking Normal. */
function budget(): BudgetFile {
  const b = emptyBudget('2027-01-01', T0)
  return {
    ...b,
    incomes: [{ id: 'pay', changed: T0, owner: 'riley', frequency: 'monthly', amount: 6000 }],
    lines: [{ id: 'food', changed: T0, name: 'Made-up food', group: 'living', owner: 'shared', frequency: 'monthly', normal: 800, frugal: 600, emergency: 500, firstDue: null }],
    settings: { ...b.settings, cashBuffer: 300, etfTarget: 500, extraLoanTarget: 400, reserveMonths: 8, maxPrice: 600000 },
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
    reserve: [{ id: 'r1', changed: T0, date: '2027-02', what: '', cashIn: 1000, cashOut: 0 }],
  }
}

const SETTLED: SettlementFields = { date: '2027-02-14', loan: 305000, cashKept: 12500.5, rate: 0.0625, repayment: 1877.95 }

const figures = (b: BudgetFile) => runBudget(toInputs(b))

describe('the loan counted with (D18)', () => {
  it('before settlement: the estimates, as the workbook works them out', () => {
    const f = figures(budget())
    expect(f.purchase.status).toBe('Funded')
    expect(f.loan).toEqual({
      settled: false,
      date: null,
      balance: 310000,
      rate: 0.06,
      repayment: f.purchase.repayment,
      cashKept: 10000,
      funded: true,
    })
    expect(f.purchase.repayment).toBeCloseTo(pmt(0.005, 360, 310000), 9)
    expect(f.expenses.normal.mortgage).toBe(f.purchase.repayment)
    expect(f.reserve.opening).toBe(10000)
    // With no settlement at all, or a null one, the figures are the same.
    const { settlement: _, ...noField } = toInputs(budget())
    expect(runBudget(noField)).toEqual(f)
  })

  it("after settlement: the settlement's loan, rate, repayment and cash kept, everywhere they're used", () => {
    const before = figures(budget())
    const b = settle(budget(), SETTLED, TODAY, T1)
    const f = figures(b)
    expect(f.loan).toEqual({ settled: true, date: '2027-02-14', balance: 305000, rate: 0.0625, repayment: 1877.95, cashKept: 12500.5, funded: true })
    // The Purchase page's figures stay the estimates.
    expect(f.purchase).toEqual(before.purchase)
    for (const plan of ['normal', 'frugal', 'emergency'] as const) {
      expect(f.expenses[plan].mortgage).toBe(1877.95)
      expect(f.cashFlow[plan].leftBeforeTransfers).toBeCloseTo(6000 - (plan === 'normal' ? 800 : plan === 'frugal' ? 600 : 500) - 1877.95, 9)
    }
    expect(f.periods.mortgage.monthly).toBe(1877.95)
    // The reserve opens with the cash kept; its target is 8 months of Emergency spending, the new repayment included (D19).
    expect(f.reserve.opening).toBe(12500.5)
    expect(f.reserve.balance).toBeCloseTo(13500.5, 9)
    expect(f.reserve.target).toBeCloseTo(8 * (500 + 1877.95), 9)
    expect(f.reserve.runningBalance).toEqual([13500.5])
    expect(f.investmentCheck).toBe('Build reserve')
  })

  it('once settled, the funding check counts as done, whatever the estimates say (D80)', () => {
    const short = changePurchase(budget(), { loanLimit: 200000 }, T1)
    expect(figures(short).purchase.status).toBe('Shortfall')
    expect(figures(short).investmentCheck).toBe('Funding gap')
    expect(figures(short).cashFlow.normal.reserveTopUp).toBe(0)
    const f = figures(settle(short, SETTLED, TODAY, T1))
    expect(f.purchase.status).toBe('Shortfall')
    expect(f.loan.funded).toBe(true)
    expect(f.investmentCheck).toBe('Build reserve')
    expect(f.cashFlow.normal.reserveTopUp).toBeGreaterThan(0)
    // Blank estimates too.
    const blank = changePurchase(budget(), { price: null }, T1)
    expect(figures(blank).investmentCheck).toBe('Funding gap')
    expect(figures(settle(blank, SETTLED, TODAY, T1)).investmentCheck).toBe('Build reserve')
  })

  it("budget vs actual plans the settlement's repayment; a month already complete keeps its own", () => {
    const b = budget()
    const estimate = figures(b).purchase.repayment
    expect(planFor(b, '2027-03').mortgage).toBe(estimate)
    const s = settle(b, SETTLED, TODAY, T1)
    expect(planFor(s, '2027-03').mortgage).toBe(1877.95)
    // A month after settlement, marked complete with the estimate's repayment, keeps it (D68).
    const kept = { ...s, months: [{ id: 'mar', changed: T0, month: '2027-03', ...planFor(b, '2027-03') }] }
    expect(planFor(kept, '2027-03').mortgage).toBe(estimate)
  })

  it('up to the settlement month, no mortgage is planned (D82, D88); before settlement is recorded, every month plans the estimate', () => {
    const b = budget()
    const estimate = figures(b).purchase.repayment
    expect(['2026-12', '2027-01', '2027-02'].map((m) => planFor(b, m).mortgage)).toEqual([estimate, estimate, estimate])
    const s = settle(b, SETTLED, TODAY, T1)
    expect(beforeSettlement(s, '2027-01')).toBe(true)
    expect(beforeSettlement(s, '2027-02')).toBe(false)
    expect(beforeSettlement(b, '2027-01')).toBe(false)
    // Settled 14 Feb 2027: up to February, the settlement's month, it plans 0; the first repayment is March's (D88, Q25).
    expect(['2026-12', '2027-01', '2027-02', '2027-03'].map((m) => planFor(s, m).mortgage)).toEqual([0, 0, 0, 1877.95])
    expect(['2027-01', '2027-02', '2027-03'].map((m) => beforeFirstRepayment(s, m))).toEqual([true, true, false])
    expect(beforeFirstRepayment(b, '2027-02')).toBe(false)
    // The settlement's month plans the money order's reserve top-up and ETFs (D83 is only the months before it), and no extra repayment (D88).
    expect(planFor(s, '2027-02').transfers).toEqual({ ...transfersFor(s, '2027-02'), extraRepayment: 0 })
    // A settlement on a month's last day: its first repayment is still the next month.
    const late = settle(b, { ...SETTLED, date: '2027-01-31' }, TODAY, T1)
    expect(['2027-01', '2027-02'].map((m) => planFor(late, m).mortgage)).toEqual([0, 1877.95])
    // The month's pay and lines are as they were.
    const jan = planFor(s, '2027-01')
    const earlier = planFor({ ...s, purchase: { ...s.purchase, settlement: { ...s.purchase.settlement!, date: '2026-12-01' } } }, '2027-01')
    expect({ plan: jan.plan, pay: jan.pay, lines: jan.lines }).toEqual({ plan: earlier.plan, pay: earlier.pay, lines: earlier.lines })
    expect(earlier.transfers!.reserveTopUp).toBeGreaterThan(0)
    expect(jan.transfers).toEqual({ reserveTopUp: 0, etf: 0, extraRepayment: 0 })
  })

  it('reaches months marked complete before settlement was recorded, and no transfers are planned before it (D82, D83)', () => {
    const b = budget()
    const estimate = figures(b).purchase.repayment
    // January marked complete in January, before settlement could be recorded; it kept the estimate's repayment and an extra repayment.
    const closed = closeMonth(b, '2027-01', T0)
    const jan = closed.months[0]
    const withExtra = { ...closed, months: [{ ...jan, transfers: { reserveTopUp: 100, etf: 50, extraRepayment: 40 } }] }
    expect(planFor(withExtra, '2027-01').mortgage).toBe(estimate)
    const s = settle(withExtra, SETTLED, TODAY, T1)
    expect(planFor(s, '2027-01').mortgage).toBe(0)
    expect(planFor(s, '2027-01').transfers).toEqual({ reserveTopUp: 0, etf: 0, extraRepayment: 0 })
    // The settlement's month plans the money order's transfers but the extra repayment (D88); later months all of them.
    expect(planFor(s, '2027-02').transfers).toEqual({ ...transfersFor(s, '2027-02'), extraRepayment: 0 })
    expect(planFor(s, '2027-03').transfers).toEqual(transfersFor(s, '2027-03'))
    expect(transfersFor(s, '2027-02').reserveTopUp).toBeGreaterThan(0)
    expect(planFor(s, '2027-01').lines).toEqual(jan.lines)
    // What January kept is unchanged underneath: taking the settlement away gives it back.
    expect(s.months).toEqual(withExtra.months)
    expect(planFor(unsettle(s, T1), '2027-01').mortgage).toBe(estimate)
    // Marked complete after settling, it's the same.
    expect(planFor(closeMonth(settle(b, SETTLED, TODAY, T1), '2027-01', T1), '2027-01').mortgage).toBe(0)
    // The settlement's month marked complete before settling (with the repayment and an extra kept): no repayment, no extra, its top-up and ETFs as kept.
    const feb = closeMonth(b, '2027-02', T0)
    const febKept = { ...feb, months: [{ ...feb.months[0], transfers: { reserveTopUp: 100, etf: 50, extraRepayment: 40 } }] }
    const febSettled = settle(febKept, SETTLED, TODAY, T1)
    expect(planFor(febSettled, '2027-02').mortgage).toBe(0)
    expect(planFor(febSettled, '2027-02').transfers).toEqual({ reserveTopUp: 100, etf: 50, extraRepayment: 0 })
    expect(planFor(unsettle(febSettled, T1), '2027-02').mortgage).toBe(estimate)
  })
})

describe('the settlement in budget.json', () => {
  const roundTrip = (b: BudgetFile) => {
    const parsed = parseBudget(serialize(b))
    if (!parsed.ok) throw new Error(parsed.problem)
    return parsed.file
  }

  it('reads back as it was written, settled or not', () => {
    expect(roundTrip(budget()).purchase.settlement).toBeNull()
    const s = settle(budget(), SETTLED, TODAY, T1)
    expect(roundTrip(s)).toEqual(s)
    expect(serialize(roundTrip(s))).toBe(serialize(s))
    expect(s.purchase.settlement).toEqual({ ...SETTLED, showPage: false })
    expect(s.purchase.changed).toBe(T1)
  })

  it('a file from before step 11 has none: settlement has not happened (D80)', () => {
    const old = JSON.parse(serialize(budget()))
    delete old.purchase.settlement
    const parsed = parseBudget(JSON.stringify(old))
    expect(parsed.ok && parsed.file.purchase.settlement).toBeNull()
  })

  it.each([
    ['date', '2027-02-30', 'budget.json › purchase › settlement › date should be a date (YYYY-MM-DD)'],
    ['loan', -1, 'budget.json › purchase › settlement › loan can\'t be below zero'],
    ['cashKept', 'lots', 'budget.json › purchase › settlement › cashKept should be a number'],
    ['rate', 5.89, 'budget.json › purchase › settlement › rate should be a fraction from 0 to 1 (0.0589 is 5.89%)'],
    ['repayment', null, 'budget.json › purchase › settlement › repayment should be a number'],
    ['showPage', 'yes', 'budget.json › purchase › settlement › showPage should be true or false'],
  ])('refuses a settlement whose %s is wrong', (key, value, problem) => {
    const o = JSON.parse(serialize(settle(budget(), SETTLED, TODAY, T1)))
    o.purchase.settlement[key] = value
    expect(parseBudget(JSON.stringify(o))).toEqual({ ok: false, problem: expect.stringContaining(problem) })
  })

  it('refuses a settlement that is not a group of fields', () => {
    const o = JSON.parse(serialize(budget()))
    o.purchase.settlement = 'settled'
    expect(parseBudget(JSON.stringify(o))).toEqual({ ok: false, problem: expect.stringContaining('budget.json › purchase › settlement should be a group of fields') })
  })
})

describe('recording, changing and taking away the settlement (D78, D79)', () => {
  it.each<[string, Partial<SettlementFields>, string, string]>([
    ['no date', { date: '' }, 'date', 'The settlement date is needed'],
    ['a day that is not real', { date: '2027-02-29' }, 'date', 'The settlement date is needed'],
    ['a day after today', { date: '2027-03-16' }, 'date', 'Not after today: record settlement once it has happened'],
    ['a loan below zero', { loan: -5 }, 'loan', 'An amount from 0'],
    ['cash in part cents', { cashKept: 10.005 }, 'cashKept', 'Dollars and cents: at most two decimals'],
    ['a repayment in part cents', { repayment: 1877.951 }, 'repayment', 'Dollars and cents: at most two decimals'],
    ['a rate above 100%', { rate: 1.5 }, 'rate', 'A rate from 0 to 100%'],
    ['a rate below 0', { rate: -0.01 }, 'rate', 'A rate from 0 to 100%'],
    ['a loan with no repayment', { repayment: 0 }, 'repayment', 'The monthly repayment is needed for a loan'],
  ])('refuses %s, by its box', (_, change, field, problem) => {
    const f = { ...SETTLED, ...change }
    expect(settlementProblem(f, TODAY)).toEqual({ field, problem })
    expect(() => settle(budget(), f, TODAY, T1)).toThrow(problem)
  })

  it('takes today, no loan with no repayment, and a rate of 0', () => {
    expect(settlementProblem({ ...SETTLED, date: TODAY }, TODAY)).toBeNull()
    expect(settlementProblem({ ...SETTLED, loan: 0, repayment: 0 }, TODAY)).toBeNull()
    expect(settlementProblem({ ...SETTLED, rate: 0 }, TODAY)).toBeNull()
  })

  it('the Purchase page leaves the menu on settling, and can be shown and hidden again', () => {
    const b = budget()
    expect(purchasePageShown(b)).toBe(true)
    expect(purchasePageShown(null)).toBe(true)
    expect(() => showPurchasePage(b, true, T1)).toThrow('the Purchase page is shown until settlement')
    const s = settle(b, SETTLED, TODAY, T1)
    expect(purchasePageShown(s)).toBe(false)
    const shown = showPurchasePage(s, true, '2027-03-02T09:00:00.000Z')
    expect(purchasePageShown(shown)).toBe(true)
    expect(shown.purchase.changed).toBe('2027-03-02T09:00:00.000Z')
    expect(showPurchasePage(shown, true, 'later')).toBe(shown)
    expect(purchasePageShown(showPurchasePage(shown, false, T1))).toBe(false)
  })

  it('changing the figures keeps whether the page is shown; settling twice is refused', () => {
    const s = showPurchasePage(settle(budget(), SETTLED, TODAY, T1), true, T1)
    const changed = changeSettlement(s, { ...SETTLED, repayment: 1900 }, TODAY, '2027-03-03T09:00:00.000Z')
    expect(changed.purchase.settlement).toEqual({ ...SETTLED, repayment: 1900, showPage: true })
    expect(changed.purchase.changed).toBe('2027-03-03T09:00:00.000Z')
    expect(() => settle(s, SETTLED, TODAY, T1)).toThrow('settlement is already recorded')
    expect(() => changeSettlement(budget(), SETTLED, TODAY, T1)).toThrow("settlement hasn't been recorded")
  })

  it("taking it away gives back the estimates' figures and the page", () => {
    const b = budget()
    const back = unsettle(settle(b, SETTLED, TODAY, T1), '2027-03-04T09:00:00.000Z')
    expect(back.purchase.settlement).toBeNull()
    expect(back.purchase.changed).toBe('2027-03-04T09:00:00.000Z')
    expect(purchasePageShown(back)).toBe(true)
    expect(figures(back)).toEqual(figures(b))
    expect(unsettle(b, T1)).toBe(b)
  })

  it('a settlement is something an import would keep, so the budget is not empty', () => {
    const empty = emptyBudget('2027-01-01', T0)
    expect(isEmpty(empty)).toBe(true)
    expect(isEmpty(settle(empty, SETTLED, TODAY, T1))).toBe(false)
  })

  it("importing the workbook again replaces the estimates and keeps the settlement (D80)", () => {
    const s = showPurchasePage(settle(budget(), SETTLED, TODAY, T1), true, T1)
    const inputs = toInputs(budget())
    const imported = importInto(s, { inputs: { ...inputs, purchase: { ...inputs.purchase, price: 410000 } }, firstDue: {} }, '2027-03-05T09:00:00.000Z')
    expect(imported.purchase.price).toBe(410000)
    expect(imported.purchase.settlement).toEqual({ ...SETTLED, showPage: true })
    expect(imported.purchase.id).toBe(s.purchase.id)
  })
})

describe('changing the estimates', () => {
  it('changes one figure or one cost; a blank stays blank', () => {
    const b = budget()
    const c = changePurchase(b, { price: 420000, costs: { legal: 1500 } }, T1)
    expect(c.purchase.price).toBe(420000)
    expect(c.purchase.costs).toEqual({ ...b.purchase.costs, legal: 1500 })
    expect(c.purchase.changed).toBe(T1)
    expect(changePurchase(c, { gift: null }, T1).purchase.gift).toBeNull()
    expect(figures(changePurchase(c, { gift: null }, T1)).purchase.status).toBe('Check inputs')
  })

  it('keeps the settlement as it is', () => {
    const s = settle(budget(), SETTLED, TODAY, T1)
    expect(changePurchase(s, { price: 1 }, T1).purchase.settlement).toEqual(s.purchase.settlement)
  })

  it('refuses a figure below 0 or not a number', () => {
    expect(() => changePurchase(budget(), { price: -1 }, T1)).toThrow("the purchase's price should be blank or a number from 0")
    expect(() => changePurchase(budget(), { costs: { moving: Number.NaN } }, T1)).toThrow("the purchase's moving should be blank or a number from 0")
  })
})

describe('rates and the worked-out repayment', () => {
  it('a percentage as typed is the fraction kept, without a stray last digit, and back', () => {
    expect(percentToRate(5.89)).toBe(0.0589)
    expect(percentToRate(6.25)).toBe(0.0625)
    expect(rateToPercent(0.0589)).toBe(5.89)
    expect(rateToPercent(0.07)).toBe(7)
  })

  it('works the repayment out as the workbook does, to the cent; none without a term from 1 to 30', () => {
    expect(workedRepayment(310000, 0.06, 30)).toBe(Math.round(pmt(0.005, 360, 310000) * 100) / 100)
    expect(workedRepayment(120000, 0, 10)).toBe(1000)
    expect(workedRepayment(310000, 0.06, null)).toBeNull()
    expect(workedRepayment(310000, 0.06, 31)).toBeNull()
  })
})
