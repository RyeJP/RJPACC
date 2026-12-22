// Step 13: the rate and levy what-ifs (src/engine/whatifs.ts), by hand: the
// cases neither made-up workbook has. Once settled, a rate change is worked
// out on the balance as scheduled today over the months left, and added to
// the bank's own repayment (log §27); before, exactly the workbook (tested
// against Excel in whatifs-workbook.test.ts).
import { describe, expect, it } from 'vitest'
import { PLANS, pmt, runBudget, scheduledToday, whatIfFigures, type BudgetInputs } from '../src/engine'
import { monthsUntil, repaymentAt } from '../src/engine/whatifs'
import { NO_WHAT_IFS, type WhatIfs } from '../src/engine/types'
import { budgetInputs } from '../src/workbook/budget-inputs'
import { madeUp } from './helpers/made-up'

const base = (): BudgetInputs => structuredClone(budgetInputs(madeUp().workbook))
const withWhatIfs = (inputs: BudgetInputs, w: Partial<Omit<WhatIfs, 'levy'>> & { levy?: Partial<WhatIfs['levy']> }): BudgetInputs => ({
  ...inputs,
  whatIfs: { ...NO_WHAT_IFS, ...inputs.whatIfs, ...w, levy: { ...NO_WHAT_IFS.levy, ...inputs.whatIfs?.levy, ...w.levy } },
})
const figures = (inputs: BudgetInputs, today = '2027-01-10') => whatIfFigures(inputs, runBudget(inputs), today)
const SETTLEMENT = { date: '2027-03-15', loan: 450_000, cashKept: 12_000, rate: 0.06, repayment: 2_900 }

describe('a rate change before settlement', () => {
  it('a blank row shows nothing; "no change" is always there', () => {
    const w = figures(withWhatIfs(base(), { rateChanges: [null, null, null, null, null, null, null] }))
    expect(w.rates.filter((r) => r.repayment !== null)).toHaveLength(1)
    expect(w.rates[3]).toMatchObject({ change: 0, today: true })
    expect(w.rates[0]).toEqual({ change: null, today: false, rate: null, repayment: null, surplus: null })
  })

  it("a rate that would go below 0 is 0, and the loan's then paid evenly", () => {
    const inputs = withWhatIfs(base(), { rateChanges: [-0.5, null, null, null, null, null, null] })
    const f = runBudget(inputs)
    const row = whatIfFigures(inputs, f, '2027-01-10').rates[0]
    expect(row.rate).toBe(0)
    expect(row.repayment).toBeCloseTo(f.purchase.loan / (inputs.purchase.termYears! * 12), 9)
  })

  it('with no loan term, the repayment is 0, as Excel\'s IFERROR gives', () => {
    const inputs = withWhatIfs(base(), { rateChanges: [0.01, null, null, null, null, null, null] })
    inputs.purchase.termYears = null
    const row = figures(inputs).rates[0]
    expect(row.repayment).toBe(0)
    expect(repaymentAt(0, 0, 1000)).toBe(0)
    expect(repaymentAt(0.05, 0, 1000)).toBe(0)
  })
})

describe('a rate change once settled', () => {
  const settled = (): BudgetInputs => ({ ...withWhatIfs(base(), { rateChanges: [-0.01, null, null, 0.01, 0.02, null, null] }), settlement: SETTLEMENT })
  const TODAY = '2028-03-20'

  it("works on today's scheduled balance over the months left, from the bank's repayment", () => {
    const inputs = settled()
    const f = runBudget(inputs)
    const w = whatIfFigures(inputs, f, TODAY)
    const now = scheduledToday(f.schedule, TODAY)!
    expect(now.repayments).toBe(12)
    expect(w.base).toEqual({ ok: true, settled: true, balance: now.balance, months: 300 - 12, rate: 0.06, repayment: 2_900 })
    // No change is exactly today's budget.
    expect(w.rates[3].repayment).toBe(2_900)
    PLANS.forEach((p) => expect(w.rates[3].surplus![p]).toBeCloseTo(f.cashFlow[p].leftBeforeTransfers, 9))
    // +1 point: the bank's repayment, plus what the new rate adds on what's owed now.
    const plus = w.rates[4]
    expect(plus.rate).toBeCloseTo(0.07, 12)
    const added = pmt(0.07 / 12, 288, now.balance) - pmt(0.06 / 12, 288, now.balance)
    expect(plus.repayment).toBeCloseTo(2_900 + added, 9)
    PLANS.forEach((p) => expect(plus.surplus![p]).toBeCloseTo(f.cashFlow[p].leftBeforeTransfers - added, 9))
    // −1 point takes off.
    expect(w.rates[0].repayment!).toBeLessThan(2_900)
  })

  it('before the first repayment, from the loan at settlement over the whole term', () => {
    const w = figures(settled(), '2027-03-20')
    expect(w.base).toMatchObject({ ok: true, balance: 450_000, months: 300 })
  })

  it('says so when the schedule is paid off, or has no term', () => {
    const inputs = settled()
    expect(figures(inputs, '2060-01-01').base).toEqual({ ok: false, why: 'paid-off' })
    expect(figures(inputs, '2060-01-01').rates.every((r) => r.repayment === null)).toBe(true)
    inputs.purchase.termYears = null
    expect(figures(inputs, TODAY).base).toEqual({ ok: false, why: 'no-term' })
  })
})

describe('cash kept at settlement', () => {
  it('marks a loan over the limit, and cash kept the gift and savings can\'t cover', () => {
    const inputs = withWhatIfs(base(), { cashKept: [0, 10_000_000, null, null, null] })
    const f = runBudget(inputs)
    const [none, lots, blank] = whatIfFigures(inputs, f, '2027-01-10').cashKept
    expect(none).toMatchObject({ overLimit: false, shortOfCash: false })
    // Keeping more than there is: no deposit, so the loan is the whole price, over the limit.
    expect(lots).toMatchObject({ loan: inputs.purchase.price, overLimit: true, shortOfCash: true })
    expect(blank).toEqual({ cashKept: null, loan: null, repayment: null, surplus: null, overLimit: false, shortOfCash: false })
  })

  it('a blank limit flags nothing', () => {
    const inputs = withWhatIfs(base(), { cashKept: [10_000_000, null, null, null, null] })
    inputs.purchase.loanLimit = null
    expect(figures(inputs).cashKept[0].overLimit).toBe(false)
  })
})

describe('a special levy', () => {
  it('counts the months until due from this month: 0 once it has come', () => {
    expect(monthsUntil('2027-10', '2027-01-31')).toBe(9)
    expect(monthsUntil('2027-01', '2027-01-31')).toBe(0)
    expect(monthsUntil('2026-11', '2027-01-31')).toBe(0)
    expect(monthsUntil(null, '2027-01-31')).toBe(0)
  })

  it("saves the levy line's tracking-plan amount each month until it's due", () => {
    const inputs = withWhatIfs(base(), { levy: { saved: 1000, dueMonth: '2027-07', instalments: 4, amounts: [500, 10_000, null, null, null, null] } })
    const f = runBudget(inputs)
    const levy = whatIfFigures(inputs, f, '2027-01-10').levy
    const line = f.lines.find((l) => l.line.id === 'Spending!33')!
    expect(levy.provision).toBe(line.monthly[inputs.settings.trackingPlan])
    expect(levy.monthsUntilDue).toBe(6)
    expect(levy.expected).toBeCloseTo(1000 + 6 * levy.provision, 9)
    // A levy the savings cover costs nothing a month.
    expect(levy.rows[0]).toMatchObject({ unfunded: 0, perMonth: 0 })
    PLANS.forEach((p) => expect(levy.rows[0].surplus![p]).toBe(f.cashFlow[p].leftBeforeTransfers))
    expect(levy.rows[1].perMonth).toBeCloseTo((10_000 - levy.expected) / 4, 9)
    expect(levy.rows[2].surplus).toBeNull()
  })

  it('with no line, or one gone, saves nothing a month; blank instalments are one payment', () => {
    const inputs = withWhatIfs(base(), { levy: { line: 'gone', saved: null, dueMonth: '2027-07', instalments: null, amounts: [3000, null, null, null, null, null] } })
    const levy = figures(inputs).levy
    expect(levy.provision).toBe(0)
    expect(levy.expected).toBe(0)
    expect(levy.rows[0].perMonth).toBe(3000)
  })
})
