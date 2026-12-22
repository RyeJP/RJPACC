// Step 15: ETF projections and ETFs first or loan first (src/engine/investing.ts),
// by hand: the cases neither made-up workbook has. Once settled it starts
// from today (D100): what's owed as scheduled today, at the schedule's
// repayment, with the newest month-end's ETFs; before, exactly the workbook
// (tested against Excel in investing-workbook.test.ts).
import { describe, expect, it } from 'vitest'
import { etfOrLoan, fv, investingFigures, monthlyReturn, monthOf, periodEnds, projections, runBudget, scheduledToday, type BudgetInputs } from '../src/engine'
import { NO_LOAN_WHAT_IF, NO_NET_WORTH, type MonthEnd } from '../src/engine/types'
import { budgetInputs } from '../src/workbook/budget-inputs'
import { madeUp } from './helpers/made-up'

const base = (): BudgetInputs => structuredClone(budgetInputs(madeUp().workbook))
const figures = (inputs: BudgetInputs, today = '2027-01-10') => investingFigures(inputs, runBudget(inputs), today)
const SETTLEMENT = { date: '2027-03-15', loan: 450_000, cashKept: 12_000, rate: 0.06, repayment: 2_900 }
const monthEnd = (month: string, etfs: number | null): MonthEnd => ({ id: month, month, property: null, loan: null, cash: null, etfs, super: null, otherDebts: null })

describe("Excel's FV and the monthly return", () => {
  it('grows the opening amount and each month-end payment', () => {
    // 1% a month for a year: 1,000 grows to 1,126.83, and 100 a month to 1,268.25.
    expect(fv(0.01, 12, -100, -1000)).toBeCloseTo(2395.075331, 6)
  })

  it('at 0% is the opening amount plus the payments', () => {
    expect(fv(0, 60, -450, -2500)).toBe(2500 + 60 * 450)
  })

  it('the monthly return compounds to the annual one', () => {
    expect(monthlyReturn(0.1268250301319698)).toBeCloseTo(0.01, 12)
    expect((1 + monthlyReturn(0.0625)) ** 12 - 1).toBeCloseTo(0.0625, 12)
    expect(monthlyReturn(0)).toBe(0)
  })
})

describe('the projections', () => {
  it('a negative return loses: worth less than paid in, growth below 0', () => {
    const [five] = projections(1000, monthlyReturn(-0.5), 100, 0, 0)
    expect(five.paidIn).toBe(6000)
    expect(five.worth).toBeLessThan(7000)
    expect(five.growth).toBeCloseTo(five.worth - 7000, 9)
    expect(five.growth).toBeLessThan(0)
  })

  it('with both boxes blank, as 0: the opening ETFs, unchanged', () => {
    const inputs = base()
    inputs.investing = { annualReturn: null, monthly: null }
    const x = figures(inputs)
    expect(x.annualReturn).toBe(0)
    expect(x.monthly).toBe(0)
    for (const p of x.projections) expect(p).toMatchObject({ paidIn: 0, growth: 0, worth: inputs.netWorth!.settlement.etfs })
  })

  it("the plan's columns are the tracking plan's: the Emergency plan never invests", () => {
    const inputs = base()
    inputs.settings.trackingPlan = 'emergency'
    const x = figures(inputs)
    expect([x.planNow, x.onceFunded]).toEqual([0, 0])
    const opening = inputs.netWorth!.settlement.etfs!
    for (const p of x.projections) expect([p.planNow, p.onceFunded]).toEqual([p.planNow, p.planNow].map(() => fv(x.monthlyReturn, p.years * 12, 0, -opening)))
  })
})

describe('ETFs first or loan first, by hand', () => {
  it("with no loan, both sides are the same and nothing's paid off", () => {
    const c = etfOrLoan({ balance: 0, rate: 0.06, repayment: 0 }, 500, monthlyReturn(0.05), 200)
    for (const r of c.rows) {
      expect(r.etfFirst).toEqual(r.loanFirst)
      expect(r.advantage).toBe(0)
    }
    expect(c.paidOff).toEqual({ loanFirst: null, etfFirst: null })
  })

  it("invests the final month's unused cash, then the whole outlay", () => {
    // 1,100 owed at 0%, a 300 repayment and 200 more, no return. Loan first
    // pays 500, 500, then 100 and invests 400. ETFs first pays 300 a month,
    // 200 in month 4, investing 200 a month and then 300.
    const c = etfOrLoan({ balance: 1100, rate: 0, repayment: 300 }, 0, 0, 200)
    const m = (n: number) => c.months[n - 1]
    expect([1, 2, 3].map((n) => m(n).loanFirstPaid)).toEqual([500, 500, 100])
    expect([1, 2, 3, 4].map((n) => m(n).loanFirstValue)).toEqual([0, 0, 400, 900])
    expect([1, 2, 3, 4].map((n) => m(n).etfFirstDebt)).toEqual([800, 500, 200, 0])
    expect([1, 2, 3, 4].map((n) => m(n).etfFirstValue)).toEqual([200, 400, 600, 900])
    expect(c.paidOff).toEqual({ loanFirst: 3, etfFirst: 4 })
    // From then on both invest the same 500 a month: no return, no interest, so neither is ahead.
    // After 5 years each has put in 60 × 500, of which 1,100 paid the loan.
    expect(c.rows[0].advantage).toBe(0)
    expect(c.rows[0].etfFirst.etfs).toBe(60 * 500 - 1100)
  })

  it('a loan not paid off within 30 years', () => {
    const c = etfOrLoan({ balance: 1_000_000, rate: 0.1, repayment: 8_400 }, 0, 0, 0)
    expect(c.paidOff).toEqual({ loanFirst: null, etfFirst: null })
  })
})

describe('once settled, from today (D100)', () => {
  const settled = (): BudgetInputs => ({ ...base(), settlement: SETTLEMENT })
  const TODAY = '2028-03-20'

  it("starts from what's owed as scheduled today, at the bank's repayment", () => {
    const inputs = settled()
    const f = runBudget(inputs)
    const x = investingFigures(inputs, f, TODAY)
    const now = scheduledToday(f.schedule, TODAY)!
    expect(now.repayments).toBe(12)
    // March's repayment (the 15th) is made by the 20th: month 1 is April's.
    expect(x.loan).toEqual({ ok: true, settled: true, loan: { balance: now.balance, rate: 0.06, repayment: 2_900 }, firstMonth: '2028-04' })
    expect(x.from).toBe('2028-03')
    expect(x.firstMonth).toBe('2028-04')
    const outlay = 2_900 + inputs.investing!.monthly!
    expect(x.comparison!.months[0].loanFirstDebt).toBeCloseTo(now.balance * 1.005 - outlay, 9)
    expect(x.comparison!.months[0].etfFirstDebt).toBeCloseTo(now.balance * 1.005 - 2_900, 9)
  })

  it("pays the lender's minimum when one is typed on the Loan page", () => {
    const inputs = { ...settled(), loanWhatIf: { ...NO_LOAN_WHAT_IF, lenderMinimum: 3_100 } }
    const x = figures(inputs, TODAY)
    expect(x.loan.ok && x.loan.loan.repayment).toBe(3_100)
  })

  it('before the first repayment, from the loan at settlement', () => {
    const x = figures(settled(), '2027-03-20')
    expect(x.loan).toMatchObject({ ok: true, loan: { balance: 450_000 } })
  })

  it('says so when the loan is paid off, or has no term, and still projects the ETFs', () => {
    const inputs = settled()
    const paid = figures(inputs, '2060-01-01')
    expect(paid.loan).toEqual({ ok: false, why: 'paid-off' })
    expect(paid.comparison).toBeNull()
    expect(paid.projections).toHaveLength(4)
    inputs.purchase.termYears = null
    expect(figures(inputs, TODAY).loan).toEqual({ ok: false, why: 'no-term' })
  })

  it("starts from the newest month-end's ETFs up to this month, blanks skipped", () => {
    const inputs = settled()
    inputs.netWorth = { ...inputs.netWorth!, monthEnds: [monthEnd('2027-05', 3000), monthEnd('2027-09', 4200), monthEnd('2027-10', null), monthEnd('2028-04', 9999)] }
    const x = figures(inputs, TODAY)
    expect(x.etfs).toEqual({ from: 'month-end', amount: 4200, month: '2027-09' })
    expect(x.projections[0].worth).toBeCloseTo(fv(x.monthlyReturn, 60, -x.monthly, -4200), 9)
    expect(x.comparison!.months[0].loanFirstValue).toBeCloseTo(4200 * (1 + x.monthlyReturn) + 0, 6)
  })

  it("falls back to the settlement row's ETFs, and a blank one is 0", () => {
    const inputs = settled()
    inputs.netWorth = { ...inputs.netWorth!, monthEnds: [monthEnd('2027-05', null)] }
    expect(figures(inputs, TODAY).etfs).toEqual({ from: 'settlement', amount: inputs.netWorth.settlement.etfs, blank: false })
    inputs.netWorth = NO_NET_WORTH
    expect(figures(inputs, TODAY).etfs).toEqual({ from: 'settlement', amount: 0, blank: true })
  })

  it("before settlement, a month-end's ETFs aren't used: the opening ETF value is the workbook's", () => {
    const inputs = base()
    inputs.netWorth = { ...inputs.netWorth!, monthEnds: [monthEnd('2026-12', 7777)] }
    expect(figures(inputs).etfs).toMatchObject({ from: 'settlement', amount: inputs.netWorth.settlement.etfs })
    expect(figures(inputs).from).toBeNull()
  })

  it("month 1 is the next repayment's month: this month's while its day hasn't come", () => {
    const before = figures(settled(), '2028-03-10')
    expect(before.firstMonth).toBe('2028-03')
    expect(before.loan.ok && before.loan.loan.balance).toBe(scheduledToday(runBudget(settled()).schedule, '2028-03-10')!.balance)
    // Paid off: nothing to compare, and the projections count from next month.
    expect(figures(settled(), '2060-01-01').firstMonth).toBe('2060-02')
    expect(figures(base()).firstMonth).toBeNull()
  })

  it('dates each period by its last month, month 1 being the first', () => {
    // 60 repayments from April 2028 end in March 2033.
    expect(periodEnds('2028-04', 5)).toBe('2033-03')
    expect(periodEnds('2028-04', 30)).toBe('2058-03')
    expect(monthOf('2028-04', 1)).toBe('2028-04')
  })
})
