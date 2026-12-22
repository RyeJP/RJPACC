// Step 15b: the super projection (src/engine/superannuation.ts; log §30,
// D105, D107, D110). There's no workbook sheet for super, so the figures are
// worked by hand here, and held to Excel's FV (which Investing's tests already
// match to Excel) when the salary doesn't grow. Made-up figures only.
import { describe, expect, it } from 'vitest'
import { ageIn, fv, monthlyReturn, superProjection, todaysDollars, type SuperProjection } from '../src/engine'
import { monthsBetween } from '../src/engine/loan'
import { NEW_SUPER_SETTINGS, type SuperSettings } from '../src/engine/types'

const TODAY = '2027-03-10'
/** Born June 1990, 67 in June 2057; $80,000 at 12%, nothing else. */
const BASE: SuperSettings = { ...NEW_SUPER_SETTINGS, born: '1990-06', salary: 80_000 }
const START = { date: '2027-03-15', amount: 50_000 }

function ok(x: SuperProjection): Extract<SuperProjection, { ok: true }> {
  if (!x.ok) throw new Error(`no projection: ${x.why}`)
  return x
}

describe('the projection, month by month', () => {
  it('a year at 0%: the employer’s 12% less the 15% contributions tax, each month', () => {
    const x = ok(superProjection(BASE, START, TODAY, 0))
    // $80,000 × 12% = $9,600 a year, less 15%: $8,160.
    expect(x.months[0]).toEqual({ month: '2027-03', balance: 50_000, todays: 50_000 })
    expect(x.months[12].month).toBe('2028-03')
    expect(x.months[12].balance).toBeCloseTo(58_160, 9)
    expect(x.firstMonth).toEqual({ employer: 800, salarySacrifice: 0, tax: 120, afterTax: 0, fees: 0 })
  })

  it('salary sacrifice is taxed as the employer’s; your own after-tax contributions aren’t; fees come out', () => {
    const s = { ...BASE, salarySacrifice: 2_400, afterTax: 1_200, fees: 600 }
    const x = ok(superProjection(s, START, TODAY, 0))
    // Each month: (800 + 200) × 0.85 + 100 − 50 = 900.
    expect(x.months[1].balance).toBeCloseTo(50_900, 9)
    expect(x.months[12].balance).toBeCloseTo(50_000 + 12 * 900, 9)
    expect(x.firstMonth).toEqual({ employer: 800, salarySacrifice: 200, tax: 150, afterTax: 100, fees: 50 })
  })

  it('with no salary growth it is exactly Excel’s FV: at 7%, 0% and −2% a year', () => {
    const s = { ...BASE, salarySacrifice: 2_400, afterTax: 1_200, fees: 600 }
    const n = monthsBetween('2027-03', '2057-06')
    expect(n).toBe(363)
    for (const r of [0.07, 0, -0.02]) {
      const x = ok(superProjection({ ...s, annualReturn: r }, START, TODAY, 0))
      expect(x.months).toHaveLength(n + 1)
      const excel = fv(monthlyReturn(r), n, -900, -50_000)
      expect(Math.abs(x.atRetirement.balance - excel)).toBeLessThan(1e-6 * excel)
    }
  })

  it('the salary rises by its growth every 12 months from the start', () => {
    // $60,000 at 10%, rising 5% a year, 0% return, from nothing.
    const s = { ...BASE, salary: 60_000, employerRate: 0.1, salaryGrowth: 0.05 }
    const x = ok(superProjection(s, { date: '2027-03-15', amount: 0 }, TODAY, 0))
    // Year 1: 12 × $500 × 0.85 = $5,100. Year 2: 12 × $525 × 0.85 = $5,355.
    expect(x.months[12].balance).toBeCloseTo(5_100, 9)
    expect(x.months[24].balance).toBeCloseTo(10_455, 9)
    // The first month's figures are the first year's salary.
    expect(x.firstMonth.employer).toBe(500)
  })

  it('fees never take the balance below nothing', () => {
    const s = { ...BASE, salary: null, fees: 12_000 }
    const x = ok(superProjection(s, { date: '2027-03-15', amount: 100 }, TODAY, 0))
    expect(x.months[1].balance).toBe(0)
    expect(x.months[2].balance).toBe(0)
    expect(x.rows[0].fees).toBe(100)
  })

  it('blanks count as 0: no salary, rate or return leaves the balance as it is', () => {
    const s: SuperSettings = { ...NEW_SUPER_SETTINGS, born: '1990-06', employerRate: null }
    const x = ok(superProjection(s, START, TODAY, null))
    expect(x.atRetirement).toEqual({ balance: 50_000, todays: 50_000 })
  })
})

describe('to retirement', () => {
  it('ends in the month the person turns the retirement age', () => {
    const x = ok(superProjection(BASE, START, TODAY, 0))
    expect(x.retireMonth).toBe('2057-06')
    expect(x.months.at(-1)!.month).toBe('2057-06')
    expect(ageIn('1990-06', '2057-05')).toBe(66)
    expect(ageIn('1990-06', '2057-06')).toBe(67)
    // At 60 instead: seven years sooner.
    expect(ok(superProjection({ ...BASE, retireAge: 60 }, START, TODAY, 0)).retireMonth).toBe('2050-06')
  })

  it('a few months from retirement: just those months', () => {
    const s = { ...BASE, born: '1960-02' }
    const x = ok(superProjection(s, { date: '2026-11-10', amount: 300_000 }, TODAY, 0))
    expect(x.months.map((m) => m.month)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(x.rows).toHaveLength(1)
    expect(x.rows[0]).toMatchObject({ age: 67, month: '2027-02' })
  })

  it('already at the retirement age by the balance’s month: no projection, said why', () => {
    const s = { ...BASE, born: '1960-02' }
    expect(superProjection(s, { date: '2027-02-01', amount: 300_000 }, TODAY, 0)).toEqual({ ok: false, why: 'retired', retireMonth: '2027-02' })
    expect(superProjection(s, { date: '2027-03-01', amount: 300_000 }, TODAY, 0)).toMatchObject({ ok: false, why: 'retired' })
  })

  it('a balance dated before the month of birth: none, as one of them is mistyped', () => {
    expect(superProjection({ ...BASE, born: '2027-04' }, START, TODAY, 0)).toEqual({ ok: false, why: 'before-born', retireMonth: '2094-04' })
    // Born the balance's own month: fine.
    expect(superProjection({ ...BASE, born: '2027-03' }, START, TODAY, 0).ok).toBe(true)
  })

  it('without a month of birth or a retirement age, none either', () => {
    expect(superProjection({ ...BASE, born: null }, START, TODAY, 0)).toEqual({ ok: false, why: 'no-born', retireMonth: null })
    expect(superProjection({ ...BASE, retireAge: null }, START, TODAY, 0)).toEqual({ ok: false, why: 'no-retire-age', retireMonth: null })
  })
})

describe('year by year', () => {
  it('one row per birthday, the first covering the months to it, the last at retirement', () => {
    const s = { ...BASE, salarySacrifice: 2_400, afterTax: 1_200, fees: 600 }
    const x = ok(superProjection(s, START, TODAY, 0))
    // Born in June: 37 in June 2027 (April, May and June from the March balance), to 67 in June 2057.
    expect(x.rows).toHaveLength(31)
    expect(x.rows[0]).toMatchObject({ age: 37, month: '2027-06', growth: 0, balance: 50_000 + 3 * 900 })
    expect(x.rows[0].paidIn).toBeCloseTo(3 * 950, 9)
    expect(x.rows[0].fees).toBeCloseTo(150, 9)
    expect(x.rows[1].paidIn).toBeCloseTo(12 * 950, 9)
    expect(x.rows.at(-1)).toMatchObject({ age: 67, month: '2057-06' })
    expect(x.rows.at(-1)!.balance).toBe(x.atRetirement.balance)
  })

  it('the rows add up: start + paid in + growth − fees = the balance at retirement', () => {
    const s = { ...BASE, annualReturn: 0.065, salaryGrowth: 0.03, salarySacrifice: 2_000, fees: 450 }
    const x = ok(superProjection(s, START, TODAY, 0.025))
    const total = x.rows.reduce((sum, r) => sum + r.paidIn + r.growth - r.fees, START.amount)
    expect(total).toBeCloseTo(x.atRetirement.balance, 6)
  })
})

describe("today's dollars", () => {
  it('a figure n months from today ÷ (1 + inflation)^(n ÷ 12)', () => {
    const x = ok(superProjection({ ...BASE, annualReturn: 0.07 }, START, TODAY, 0.025))
    // From March 2027 to June 2057: 363 months.
    expect(x.atRetirement.todays).toBeCloseTo(x.atRetirement.balance / 1.025 ** (363 / 12), 6)
    for (const r of x.rows) expect(r.todays).toBeCloseTo(r.balance / 1.025 ** (monthsBetween('2027-03', r.month) / 12), 6)
    // This month's figure is already in today's dollars.
    expect(todaysDollars(1_000, '2027-03', TODAY, 0.025)).toBe(1_000)
  })

  it('at 0% (or blank) they are the figures then', () => {
    for (const i of [0, null]) {
      const x = ok(superProjection({ ...BASE, annualReturn: 0.07 }, START, TODAY, i))
      expect(x.atRetirement.todays).toBe(x.atRetirement.balance)
    }
  })

  it('a balance from before this month: the projection starts there, and that balance is worth more in today’s dollars', () => {
    const x = ok(superProjection(BASE, { date: '2025-01-31', amount: 40_000 }, TODAY, 0.025))
    expect(x.months[0].month).toBe('2025-01')
    // 26 months before March 2027.
    expect(x.months[0].todays).toBeCloseTo(40_000 * 1.025 ** (26 / 12), 6)
    expect(x.rows[0]).toMatchObject({ age: 35, month: '2025-06' })
  })
})
