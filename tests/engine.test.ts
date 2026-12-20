// Step 2: the engine (src/engine/) on small made-up budgets worked out by
// hand, for what the made-up workbooks don't reach: every frequency, the
// funding check's other answers, a paused reserve, a partner and owners
// (D24, D30, D40). engine-workbook.test.ts checks the rest against Excel.
import { describe, expect, it } from 'vitest'
import { periods, planAmount, pmt, runBudget, type BudgetInputs, type BudgetLine } from '../src/engine'
import { purchase } from '../src/engine/purchase'
import { monthsToTarget } from '../src/engine/reserve'

const line = (l: Partial<BudgetLine> & Pick<BudgetLine, 'id' | 'group' | 'owner' | 'frequency' | 'normal'>): BudgetLine => ({
  name: `Test line ${l.id}`,
  frugal: null,
  emergency: null,
  ...l,
})

/** A made-up household: Riley and a partner, four lines, a funded purchase, an empty reserve ledger. */
function household(): BudgetInputs {
  return {
    people: [
      { id: 'riley', name: 'Riley' },
      { id: 'p2', name: 'Partner' },
    ],
    incomes: [
      { id: 'i1', owner: 'riley', frequency: 'monthly', amount: 6000 },
      { id: 'i2', owner: 'p2', frequency: 'fortnightly', amount: 1200 },
    ],
    lines: [
      line({ id: '1', group: 'living', owner: 'shared', frequency: 'weekly', normal: 100, frugal: 80 }),
      line({ id: '2', group: 'living', owner: 'riley', frequency: 'monthly', normal: 200, frugal: 0, emergency: 0 }),
      line({ id: '3', group: 'home', owner: 'shared', frequency: 'quarterly', normal: 300 }),
      line({ id: '4', group: 'subscriptions', owner: 'p2', frequency: 'monthly', normal: 15, emergency: 0 }),
    ],
    settings: { cashBuffer: 500, etfTarget: 400, extraLoanTarget: 200, trackingPlan: 'frugal', reserveMonths: 3, maxPrice: 500000 },
    purchase: {
      price: 400000,
      rate: 0.06,
      termYears: 30,
      loanLimit: 360000,
      costs: { legal: 1000, inspections: 1000, moving: 1000, transferDuty: 1000, lenderCharges: 1000, registration: 1000, adjustments: 1000 },
      gift: 0,
      savings: 60000,
      cashToKeep: 10000,
    },
    reserve: [],
  }
}

// Worked by hand for household():
const LINE_1 = (100 * 52) / 12 // weekly $100: 433.33 a month; Frugal $80: 346.67
const REPAYMENT = 2140.395374795342 // $357,000 at 6% over 30 years (see the PMT test)
const EMERGENCY_TOTAL = LINE_1 + 0 + 0 + REPAYMENT + 100 // living, Riley's line paused, subscription paused, loan, home

describe('a line in each plan', () => {
  it('a blank override follows Normal; zero pauses the cost', () => {
    const l = line({ id: 'x', group: 'living', owner: 'shared', frequency: 'monthly', normal: 50, frugal: null, emergency: 0 })
    expect(planAmount(l, 'normal')).toBe(50)
    expect(planAmount(l, 'frugal')).toBe(50)
    expect(planAmount(l, 'emergency')).toBe(0)
  })

  it('every frequency as a monthly average: amount × times a year ÷ 12', () => {
    const budget = household()
    budget.lines = (['weekly', 'fortnightly', 'monthly', 'quarterly', 'annual'] as const).map((frequency, i) =>
      line({ id: String(i), group: 'living', owner: 'shared', frequency, normal: 1200 }),
    )
    const monthlies = runBudget(budget).lines.map((l) => l.monthly.normal)
    expect(monthlies).toEqual([5200, 2600, 1200, 400, 100])
  })

  it('a monthly figure as weekly, fortnightly and annual', () => {
    expect(periods(1300)).toEqual({ weekly: 300, fortnightly: 600, monthly: 1300, annual: 15600 })
  })
})

describe('income per person (D24)', () => {
  it('weekly, fortnightly and monthly pay as monthly averages, added up for the household', () => {
    const budget = household()
    budget.incomes = [
      { id: 'a', owner: 'riley', frequency: 'weekly', amount: 1000 },
      { id: 'b', owner: 'riley', frequency: 'fortnightly', amount: 2000 },
      { id: 'c', owner: 'p2', frequency: 'monthly', amount: 3000 },
    ]
    const f = runBudget(budget)
    expect(f.views.people.riley.income).toBeCloseTo((1000 * 52) / 12 + (2000 * 26) / 12, 9)
    expect(f.views.people.p2.income).toBe(3000)
    expect(f.cashFlow.normal.pay).toBeCloseTo(f.views.people.riley.income + f.views.people.p2.income, 9)
  })
})

describe('owners and views (D30, D40)', () => {
  const f = runBudget(household())

  it('the household counts every line', () => {
    expect(f.views.household.groups.living.normal).toBeCloseTo(LINE_1 + 200, 9)
    expect(f.views.household.groups.living.frugal).toBeCloseTo((80 * 52) / 12, 9)
    expect(f.views.household.groups.home.normal).toBe(100)
    expect(f.views.household.groups.subscriptions).toEqual({ normal: 15, frugal: 15, emergency: 0 })
    expect(f.views.household.income).toBe(6000 + 2600)
  })

  it("each person's view is their own lines and income plus Shared", () => {
    expect(f.views.people.riley.groups.living.normal).toBeCloseTo(LINE_1 + 200, 9)
    expect(f.views.people.riley.groups.subscriptions.normal).toBe(0)
    expect(f.views.people.riley.income).toBe(6000)
    expect(f.views.people.p2.groups.living.normal).toBeCloseTo(LINE_1, 9)
    expect(f.views.people.p2.groups.subscriptions.normal).toBe(15)
    expect(f.views.people.p2.income).toBe(2600)
  })

  it('the totals add up: household = each person’s view, less Shared counted twice', () => {
    const shared = runBudget({ ...household(), people: [], incomes: [], lines: household().lines.filter((l) => l.owner === 'shared') })
    for (const plan of ['normal', 'frugal', 'emergency'] as const) {
      const both = f.views.people.riley.spending[plan] + f.views.people.p2.spending[plan] - shared.views.household.spending[plan]
      expect(f.views.household.spending[plan], plan).toBeCloseTo(both, 9)
    }
  })

  it('a view of someone with nothing of their own shows only Shared', () => {
    const budget = household()
    budget.people.push({ id: 'p3', name: 'Nobody' })
    expect(runBudget(budget).views.people.p3.spending.normal).toBeCloseTo(LINE_1 + 100, 9)
  })

  it('a person can’t have the ID that marks Shared', () => {
    const budget = household()
    budget.people.push({ id: 'shared', name: 'Mixed up' })
    expect(() => runBudget(budget)).toThrow('shared')
  })
})

describe('the loan repayment (PMT)', () => {
  it("matches Excel's PMT for a known loan", () => {
    // =-PMT(6%/12, 360, 300000) in Excel: 1798.65157545827
    expect(pmt(0.06 / 12, 360, 300000)).toBeCloseTo(1798.65157545827, 8)
    expect(pmt(0.005, 360, 357000)).toBeCloseTo(REPAYMENT, 8)
  })

  it('at a rate of 0, the loan divided evenly', () => {
    expect(pmt(0, 120, 60000)).toBe(500)
    expect(purchase({ ...household().purchase, rate: 0 }, 500000).repayment).toBeCloseTo(357000 / 30 / 12, 9)
  })

  it('no repayment for a term outside 1 to 30 years', () => {
    expect(purchase({ ...household().purchase, termYears: 31 }, 500000).repayment).toBe(0)
    expect(purchase({ ...household().purchase, termYears: 0.5 }, 500000).repayment).toBe(0)
  })
})

describe('the purchase and its funding check (D20)', () => {
  const base = household().purchase

  it('works out the deposit, loan and cash kept', () => {
    const p = purchase(base, 500000)
    expect(p.costs).toBe(7000)
    expect(p.deposit).toBe(60000 - 7000 - 10000)
    expect(p.loan).toBe(357000)
    expect(p.lvr).toBeCloseTo(357000 / 400000, 12)
    expect(p.cashAfterSettlement).toBe(10000)
    expect(p.limitRemaining).toBe(3000)
    expect(p.status).toBe('Funded')
  })

  it('Check inputs: a blank, a term over 30, a rate over 100%, a price over the maximum', () => {
    expect(purchase({ ...base, gift: null }, 500000).status).toBe('Check inputs')
    expect(purchase({ ...base, termYears: 31 }, 500000).status).toBe('Check inputs')
    expect(purchase({ ...base, rate: 1.5 }, 500000).status).toBe('Check inputs')
    expect(purchase(base, 399999).status).toBe('Check inputs')
    expect(purchase(base, 400000).status).toBe('Funded')
  })

  it('a blank cost counts as nothing, not as a missing input', () => {
    expect(purchase({ ...base, costs: { ...base.costs, moving: null } }, 500000)).toMatchObject({ costs: 6000, status: 'Funded' })
  })

  it('Shortfall: a loan over the limit, or less cash kept than asked', () => {
    expect(purchase({ ...base, loanLimit: 350000 }, 500000)).toMatchObject({ status: 'Shortfall', fundingGap: 7000 })
    // Savings of 15,000 cover the costs but leave only 8,000 of the 10,000 to keep, and no deposit.
    expect(purchase({ ...base, savings: 15000, loanLimit: 500000 }, 500000)).toMatchObject({
      deposit: 0,
      loan: 400000,
      cashAfterSettlement: 8000,
      fundingGap: 2000,
      status: 'Shortfall',
    })
  })

  it('within half a cent of no gap still counts as Funded', () => {
    expect(purchase({ ...base, loanLimit: 356999.996 }, 500000).status).toBe('Funded')
    expect(purchase({ ...base, loanLimit: 356999.99 }, 500000).status).toBe('Shortfall')
  })
})

describe('the money order', () => {
  it('Ready: ETFs to their target, then the extra repayment; never in the Emergency plan', () => {
    const f = runBudget(household())
    expect(f.reserve.target).toBeCloseTo(3 * EMERGENCY_TOTAL, 6)
    expect(f.reserve.remaining).toBe(0) // the 10,000 kept already covers 3 months
    expect(f.investmentCheck).toBe('Ready')
    const n = f.cashFlow.normal
    expect(n.pay).toBe(8600)
    expect(n.total).toBeCloseTo(LINE_1 + 200 + 15 + REPAYMENT + 100, 6)
    expect(n.reserveTopUp).toBe(0)
    expect(n.etf).toBe(400)
    expect(n.extraRepayment).toBe(200)
    expect(n.cashLeft).toBeCloseTo(n.leftBeforeTransfers - 600, 9)
    expect(n.etfPerYear).toBe(4800)
    const e = f.cashFlow.emergency
    expect([e.etfLimit, e.etf, e.extraRepayment]).toEqual([0, 0, 0])
    expect(e.cashLeft).toBe(e.leftBeforeTransfers)
    expect(f.reserve.monthsToTarget).toEqual({ normal: 0, frugal: 0, emergency: 0 })
    expect(f.reserve.etfAfterTarget).toEqual({ normal: 400, frugal: 400, emergency: 0 })
  })

  it('Build reserve: the top-up is the smaller of what the reserve needs and what is above the buffer; no ETFs yet', () => {
    const budget = household()
    budget.settings.reserveMonths = 6
    const f = runBudget(budget)
    expect(f.investmentCheck).toBe('Build reserve')
    expect(f.reserve.remaining).toBeCloseTo(6 * EMERGENCY_TOTAL - 10000, 6) // about 6,042
    const n = f.cashFlow.normal
    expect(n.aboveBuffer).toBeCloseTo(8600 - (LINE_1 + 200 + 15 + REPAYMENT + 100) - 500, 6) // about 5,211
    expect(n.reserveTopUp).toBe(n.aboveBuffer)
    expect(n.etf).toBe(0)
    expect(n.extraRepayment).toBe(0)
    expect(f.reserve.monthsToTarget.normal).toBe(2) // 6,042 ÷ 5,211, rounded up
    expect(f.reserve.etfAfterTarget.normal).toBe(400) // what ETFs will get once it's full

    budget.settings.reserveMonths = 5 // now needs about 3,369: less than is above the buffer
    const g = runBudget(budget)
    expect(g.cashFlow.normal.reserveTopUp).toBeCloseTo(g.reserve.remaining, 9)
    expect(g.reserve.monthsToTarget.normal).toBe(1)
  })

  it('reserve movements: the running balance, and months to target rounded up', () => {
    const budget = household()
    budget.settings.reserveMonths = 6
    budget.reserve = [
      { id: 'a', date: '2027-01', what: '', cashIn: 500, cashOut: 0 },
      { id: 'b', date: '2027-02-14', what: 'Car repair', cashIn: 0, cashOut: 200 },
    ]
    const f = runBudget(budget)
    expect(f.reserve.runningBalance).toEqual([10500, 10300])
    expect(f.reserve.balance).toBe(10300)
    expect(f.reserve.monthsCovered).toBeCloseTo(10300 / EMERGENCY_TOTAL, 9)
    expect(monthsToTarget(1000, 300)).toBe(4)
    expect(monthsToTarget(900, 300)).toBe(3)
  })

  it('Paused: nothing above the buffer, so the reserve gets nothing', () => {
    const budget = household()
    budget.settings.reserveMonths = 6
    budget.incomes = [{ id: 'i', owner: 'riley', frequency: 'monthly', amount: 3000 }]
    const f = runBudget(budget)
    expect(f.cashFlow.normal.aboveBuffer).toBe(0) // 3,000 less about 2,889 leaves less than the 500 buffer
    expect(f.cashFlow.normal.reserveTopUp).toBe(0)
    expect(f.reserve.monthsToTarget.normal).toBe('Paused')
    expect(f.cashFlow.normal.freeAboveBuffer).toBeLessThan(0)
  })

  it('Funding gap: no top-up, no ETFs, no extra repayment, whatever the reserve holds', () => {
    const budget = household()
    budget.purchase.loanLimit = 300000
    const f = runBudget(budget)
    expect(f.purchase.status).toBe('Shortfall')
    expect(f.investmentCheck).toBe('Funding gap')
    for (const plan of ['normal', 'frugal', 'emergency'] as const) {
      const c = f.cashFlow[plan]
      expect([c.reserveTopUp, c.etf, c.extraRepayment], plan).toEqual([0, 0, 0])
      expect(f.reserve.etfAfterTarget[plan], plan).toBe(0)
    }
  })

  it('the Periods table follows the tracking plan', () => {
    const f = runBudget(household())
    expect(f.periods.plan).toBe('frugal')
    expect(f.periods.lines.map((l) => l.periods.monthly)).toEqual([(80 * 52) / 12, 0, 100])
    expect(f.periods.lines[0].periods.weekly).toBeCloseTo(80, 9)
    expect(f.periods.subscriptions.annual).toBe(180)
  })
})
