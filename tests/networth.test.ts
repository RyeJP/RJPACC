// Step 14: net worth's maths (src/engine/networth.ts), worked by hand on
// made-up figures: the sheet's blank rules, the rows' order around
// settlement, the headline's rows, and the loan as scheduled at a month's end.
import { describe, expect, it } from 'vitest'
import { equity, loanSchedule, missingBalances, monthEndDay, netWorth, netWorthFigures, scheduledAtMonthEnd, type Loan } from '../src/engine'
import { NO_LOAN_WHAT_IF, type Balances, type MonthEnd } from '../src/engine/types'

const ALL: Balances = { property: 500_000, loan: 400_000, cash: 20_000, etfs: 5_000, super: 60_000, otherDebts: 2_000 }

const SETTLED: Loan = { settled: true, date: '2027-02-14', balance: 10_000, rate: 0.12, repayment: 1_000, cashKept: 8_000, funded: true }
const ESTIMATE: Loan = { settled: false, date: null, balance: 9_500, rate: 0.12, repayment: 900, cashKept: 7_000, funded: true }

const end = (id: string, month: string, b: Partial<Balances> = {}): MonthEnd => ({ id, month, ...ALL, ...b })

describe('equity and net worth, as the NetWorth sheet (H and I)', () => {
  it('equity is property less loan; net worth adds cash, ETFs and super, less other debts', () => {
    expect(equity(ALL)).toBe(100_000)
    expect(netWorth(ALL)).toBe(100_000 + 20_000 + 5_000 + 60_000 - 2_000)
  })

  it('0 is a balance and counts; a blank leaves the figure blank', () => {
    expect(netWorth({ ...ALL, etfs: 0, otherDebts: 0 })).toBe(180_000)
    expect(equity({ ...ALL, loan: 0 })).toBe(500_000)
    expect(equity({ ...ALL, property: null })).toBeNull()
    expect(netWorth({ ...ALL, property: null })).toBeNull()
    expect(equity({ ...ALL, super: null })).toBe(100_000)
    expect(netWorth({ ...ALL, super: null })).toBeNull()
    expect(missingBalances({ ...ALL, cash: null, otherDebts: null })).toEqual(['cash', 'otherDebts'])
  })

  it('a month-end is as at its last day', () => {
    expect(monthEndDay('2027-02')).toBe('2027-02-28')
    expect(monthEndDay('2028-02')).toBe('2028-02-29')
    expect(monthEndDay('2027-12')).toBe('2027-12-31')
  })
})

describe('the rows', () => {
  it('once settled: by day, the settlement among them, from the purchase price and the settlement', () => {
    const f = netWorthFigures({ settlement: { etfs: 1_000, super: 50_000, otherDebts: 0 }, monthEnds: [end('m', '2027-03'), end('f', '2027-02'), end('j', '2027-01')] }, SETTLED, 12_000)
    expect(f.rows.map((r) => r.id)).toEqual(['j', 'settlement', 'f', 'm'])
    const s = f.rows[1]
    expect(s).toMatchObject({ month: '2027-02', date: '2027-02-14', estimated: false })
    expect(s.balances).toEqual({ property: 12_000, loan: 10_000, cash: 8_000, etfs: 1_000, super: 50_000, otherDebts: 0 })
    expect(s.netWorth).toBe(2_000 + 8_000 + 1_000 + 50_000)
    expect(f.latest?.id).toBe('m')
    expect(f.previous?.id).toBe('f')
  })

  it('settled on a month’s last day: the settlement before that month-end', () => {
    const f = netWorthFigures({ settlement: { etfs: 0, super: 0, otherDebts: 0 }, monthEnds: [end('m', '2027-03')] }, { ...SETTLED, date: '2027-03-31' }, 1)
    expect(f.rows.map((r) => r.id)).toEqual(['settlement', 'm'])
  })

  it('before settlement: the estimate last, never the headline', () => {
    const f = netWorthFigures({ settlement: { etfs: 0, super: 0, otherDebts: 0 }, monthEnds: [end('j', '2027-01')] }, ESTIMATE, 12_000)
    expect(f.rows.map((r) => r.id)).toEqual(['j', 'settlement'])
    expect(f.rows[1]).toMatchObject({ estimated: true, month: null, date: null })
    expect(f.rows[1].netWorth).not.toBeNull()
    expect(f.latest?.id).toBe('j')
    expect(f.previous).toBeNull()
  })

  it('the headline skips a row missing a balance', () => {
    const f = netWorthFigures(
      { settlement: { etfs: null, super: null, otherDebts: null }, monthEnds: [end('j', '2027-01'), end('f', '2027-02', { cash: null }), end('m', '2027-03')] },
      SETTLED,
      12_000,
    )
    expect(f.rows.find((r) => r.id === 'settlement')?.netWorth).toBeNull()
    expect(f.latest?.id).toBe('m')
    expect(f.previous?.id).toBe('j')
  })

  it('no inputs: only the settlement row', () => {
    const f = netWorthFigures(undefined, ESTIMATE, null)
    expect(f.rows).toHaveLength(1)
    expect(f.latest).toBeNull()
  })
})

describe('the loan as scheduled at a month’s end (D96)', () => {
  // $10,000 at 12% (1% a month), the bank's $1,000 a month over a year; month 1 is March 2027.
  const s = loanSchedule(NO_LOAN_WHAT_IF, SETTLED, 1)

  it('after each repayment due by the month’s end', () => {
    expect(scheduledAtMonthEnd(s, '2027-02')).toBe(10_000)
    expect(scheduledAtMonthEnd(s, '2027-03')).toBeCloseTo(10_000 + 100 - 1_000, 8)
    expect(scheduledAtMonthEnd(s, '2027-04')).toBeCloseTo(9_100 + 91 - 1_000, 8)
  })

  it('nothing before settlement’s month, or before settlement', () => {
    expect(scheduledAtMonthEnd(s, '2027-01')).toBeNull()
    expect(scheduledAtMonthEnd(loanSchedule(NO_LOAN_WHAT_IF, ESTIMATE, 1), '2027-04')).toBeNull()
  })

  it('paid off: 0 after the term', () => {
    expect(scheduledAtMonthEnd(s, '2030-01')).toBe(0)
  })
})
