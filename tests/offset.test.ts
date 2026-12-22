// Step 17: the loan with an offset account (src/engine/offset.ts; log §34,
// D118). With no offset it's exactly the Schedule sheet's columns B to D,
// which step 12's tests hold to Excel in both made-up workbooks; with one,
// each month's interest is on what's owed less the offset, worked by hand.
// Made-up figures only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, toInputs } from '../src/data/budget-file'
import { interestSavedThrough, monthlySaving, offsetSchedule, pmt, runBudget, type Loan } from '../src/engine'
import { scheduleStart } from '../src/engine/loan'
import { NO_LOAN_WHAT_IF } from '../src/engine/types'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'

/** A loan before settlement: its balance and rate, over 30 years (the repayment worked out, as Excel's PMT). */
const loan = (balance: number, rate: number): Loan => ({ settled: false, date: null, balance, rate, repayment: 0, cashKept: 0, funded: true })
const startOf = (balance: number, rate: number) => scheduleStart(NO_LOAN_WHAT_IF, loan(balance, rate), 30)

describe('the loan with an offset (D118)', () => {
  it.each(Object.entries(MADE_UP_FILES))('with no offset, every month is the schedule as Excel works it (the %s made-up workbook)', (_, file) => {
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(file))))
    if (!r.ok) throw new Error(r.problem)
    const s = runBudget(toInputs(importInto(emptyBudget('2027-01-01', T0), r.read, T0))).schedule
    const o = offsetSchedule(s.start, () => 0)
    o.rows.forEach((row, i) => {
      const sheet = s.rows[i]
      expect([row.baseOpening, row.baseInterest, row.baseClosing]).toEqual([sheet.baseOpening, sheet.baseInterest, sheet.baseClosing])
      // The offset's own copy, at 0, is the same to the last digit.
      expect([row.opening, row.interest, row.closing]).toEqual([sheet.baseOpening, sheet.baseInterest, sheet.baseClosing])
    })
    expect(o.results.interestSaved).toBe(0)
    expect(o.results.paidOff).toEqual({ scheduled: s.results.paidOff.scheduled, withOffset: s.results.paidOff.scheduled })
    expect(o.results.monthsSooner).toBe(s.results.paidOff.scheduled === null ? null : 0)
  })

  it("charges a month's interest on what's owed less the offset, and pays the same repayment", () => {
    // $500,000 at 6%: a month's interest is 0.5%. With $100,000 in the offset, it's on $400,000.
    const s = startOf(500_000, 0.06)
    const payment = pmt(0.005, 360, 500_000)
    expect(s.payment).toBe(payment)
    const first = offsetSchedule(s, () => 100_000).rows[0]
    expect(first.offset).toBe(100_000)
    expect(first.interest).toBe(2_000)
    expect(first.baseInterest).toBe(2_500)
    expect(first.paid).toBe(payment)
    expect(first.closing).toBeCloseTo(500_000 + 2_000 - payment, 8)
    // Month 2 starts from month 1's closing balance.
    const second = offsetSchedule(s, () => 100_000).rows[1]
    expect(second.opening).toBe(first.closing)
    expect(second.interest).toBeCloseTo(((first.closing - 100_000) * 0.06) / 12, 10)
  })

  it('an offset covering what is owed: no interest, and the repayment clears the loan', () => {
    const s = startOf(500_000, 0.06)
    const o = offsetSchedule(s, () => 600_000)
    expect(o.rows.every((r) => r.interest === 0)).toBe(true)
    // With no interest, each repayment is all principal: $500,000 over 166.8 repayments, so paid off in month 167.
    expect(500_000 / s.payment).toBeGreaterThan(166)
    expect(500_000 / s.payment).toBeLessThan(167)
    expect(o.results.paidOff.withOffset).toBe(167)
    // The last repayment is only what's left (each month rounded to 8 decimals, as the workbook's: within a hundredth of a cent).
    expect(o.rows[166].paid).toBeCloseTo(500_000 - 166 * s.payment, 4)
    expect(o.rows[167].opening).toBe(0)
    expect(o.results.paidOff.scheduled).toBe(360)
    expect(o.results.monthsSooner).toBe(360 - 167)
    expect(o.results.interestWith).toBe(0)
    expect(o.results.interestSaved).toBe(o.results.interestWithout)
  })

  it('an offset that grows: each month uses its own start-of-month balance', () => {
    const s = startOf(400_000, 0.054)
    const o = offsetSchedule(s, (m) => 10_000 + 1_000 * (m - 1))
    expect(o.rows.slice(0, 3).map((r) => r.offset)).toEqual([10_000, 11_000, 12_000])
    const third = o.rows[2]
    expect(third.interest).toBeCloseTo(((third.opening - 12_000) * 0.054) / 12, 10)
    const held = offsetSchedule(s, () => 10_000)
    expect(o.results.interestWith).toBeLessThan(held.results.interestWith)
    expect(o.results.paidOff.withOffset!).toBeLessThan(held.results.paidOff.withOffset!)
  })

  it('a negative offset counts as none, and so never adds interest', () => {
    const s = startOf(300_000, 0.05)
    expect(offsetSchedule(s, () => -5_000).rows[0]).toMatchObject({ offset: 0, interest: 1_250 })
  })

  it('no loan: nothing to pay off', () => {
    const o = offsetSchedule(startOf(0, 0.06), () => 10_000)
    expect(o.results.paidOff).toEqual({ scheduled: null, withOffset: null })
    expect(o.results.monthsSooner).toBeNull()
  })

  it('a loan the repayment never clears within the term: not paid off, and no months sooner', () => {
    // A 1-year loan's start, its repayment, then a balance 10 times as big: not cleared in 12 months, offset or not.
    const one = scheduleStart(NO_LOAN_WHAT_IF, loan(12_000, 0.06), 1)
    const s = { ...one, balance: 120_000 }
    const o = offsetSchedule(s, () => 1_000)
    expect(o.results.paidOff).toEqual({ scheduled: null, withOffset: null })
    expect(o.results.monthsSooner).toBeNull()
  })

  it('the interest saved so far adds up month by month, and a month’s saving is on the part the offset covers', () => {
    const s = startOf(500_000, 0.06)
    const o = offsetSchedule(s, () => 100_000)
    expect(interestSavedThrough(o.rows, 0)).toBe(0)
    expect(interestSavedThrough(o.rows, 1)).toBe(500)
    expect(interestSavedThrough(o.rows, 2)).toBeCloseTo(o.rows[0].baseInterest - o.rows[0].interest + o.rows[1].baseInterest - o.rows[1].interest, 10)
    expect(monthlySaving(400_000, 100_000, 0.06)).toBe(500)
    // An offset bigger than what's owed saves the whole month's interest, no more.
    expect(monthlySaving(50_000, 100_000, 0.06)).toBe(250)
    expect(monthlySaving(50_000, 0, 0.06)).toBe(0)
  })
})
