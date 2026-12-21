// Step 12: the loan schedule and its redraw what-if (src/engine/loan.ts)
// against Excel (D10). Every Schedule cell in columns B to K (rows 5 to 364)
// and every Redraw figure, in both made-up workbooks: the base one leaves
// Redraw's three overrides blank, as Riley's does; the Ready one sets them
// (a later balance, a lender's minimum, months left: D86). Then by hand the
// cases neither workbook has, and the dates once settled (D84, D87).
import { describe, expect, it } from 'vitest'
import { loanInUse, purchase, runBudget, SCHEDULE_MONTHS, scheduledToday, scheduleMonth, scheduleMonthNumber, type Loan } from '../src/engine'
import { excelRound, loanSchedule } from '../src/engine/loan'
import { NO_LOAN_WHAT_IF, type LoanWhatIf } from '../src/engine/types'
import { budgetInputs, readBudget } from '../src/workbook/budget-inputs'
import { madeUp, type Variant } from './helpers/made-up'

/** As the engine tests: a millionth of a dollar, well inside half a cent. */
const CLOSE = 1e-6
const COLUMNS = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'] as const
const FIELDS = ['baseOpening', 'baseInterest', 'baseClosing', 'opening', 'redraw', 'interest', 'required', 'extra', 'closing', 'redrawLeft'] as const

describe.each<Variant>(['base', 'ready'])('the made-up workbook (%s) against Excel', (variant) => {
  const wb = madeUp(variant)
  const inputs = budgetInputs(wb.workbook)
  const f = runBudget(inputs)
  const s = f.schedule

  it("reads Redraw's inputs", () => {
    expect(readBudget(wb.workbook).problems).toEqual([])
    const w = inputs.loanWhatIf!
    expect(w.redrawAvailable).toBe(wb.input('Redraw!B7'))
    expect(w.extraPerMonth).toBe(wb.input('Redraw!B11'))
    expect(w.redrawMonth).toBe(wb.input('Redraw!B12'))
    expect(w.redrawAmount).toBe(wb.input('Redraw!B13'))
    expect(w.inspectMonth).toBe(wb.input('Redraw!B14'))
    expect(w.laterBalance).toBe(wb.input('Redraw!B5') ?? null)
    expect(w.lenderMinimum).toBe(wb.input('Redraw!B9') ?? null)
    expect(w.monthsLeft).toBe(wb.input('Redraw!B15') ?? null)
    expect(w.laterBalanceAsAt).toBeNull()
    if (variant === 'ready') expect([w.laterBalance, w.lenderMinimum, w.monthsLeft].every((v) => v !== null)).toBe(true)
  })

  it('starts where Redraw B6, B8 and B10 say', () => {
    expect(s.start.balance).toBeCloseTo(wb.figure('Redraw!B6'), 6)
    expect(s.start.months).toBe(wb.figure('Redraw!B8'))
    expect(Math.abs(s.start.payment - wb.figure('Redraw!B10'))).toBeLessThan(CLOSE)
    expect(s.start.firstMonth).toBeNull()
    expect(s.start.startsFrom).toBe(variant === 'ready' ? 'later-balance' : 'loan')
    expect(s.start.paymentFrom).toBe(variant === 'ready' ? 'lender' : 'worked-out')
  })

  it('matches every Schedule cell in columns B to K', () => {
    expect(s.rows).toHaveLength(SCHEDULE_MONTHS)
    let compared = 0
    for (const row of s.rows) {
      COLUMNS.forEach((col, i) => {
        const ref = `Schedule!${col}${row.month + 4}`
        const ours = row[FIELDS[i]]
        const theirs = wb.figure(ref)
        if (Math.abs(ours - theirs) >= CLOSE) throw new Error(`${ref}: RJPACC ${ours}, Excel ${theirs}`)
        compared++
      })
    }
    expect(compared).toBe(3600)
  })

  it("matches Redraw's results, B17 to B25", () => {
    const r = s.results
    const close = (ours: number, ref: string) => expect(Math.abs(ours - wb.figure(ref)), ref).toBeLessThan(CLOSE)
    close(r.interestWithout, 'Redraw!B17')
    close(r.interestWith, 'Redraw!B18')
    close(r.interestSaved, 'Redraw!B19')
    close(r.extraPaid, 'Redraw!B20')
    close(r.redrawReceived, 'Redraw!B21')
    expect(r.monthsSaved).toBe(wb.result('Redraw!B22'))
    close(r.inspect!.debt, 'Redraw!B23')
    close(r.inspect!.redrawLeft, 'Redraw!B24')
    close(r.unpaidAtEnd, 'Redraw!B25')
  })

  it('pays off where the closing balances first reach a cent', () => {
    const { scheduled, withExtras } = s.results.paidOff
    const firstPaid = (pick: (m: number) => number) => {
      for (let m = 1; m <= SCHEDULE_MONTHS; m++) if (pick(m) <= 0.01) return m
      return null
    }
    expect(scheduled).toBe(firstPaid((m) => wb.figure(`Schedule!D${m + 4}`)))
    expect(withExtras).toBe(firstPaid((m) => wb.figure(`Schedule!J${m + 4}`)))
    expect(scheduled! - withExtras!).toBe(s.results.monthsSaved)
  })
})

/** A plain loan: $300,000 at 6% over 25 years, before settlement. */
const ESTIMATE: Loan = {
  settled: false,
  date: null,
  balance: 300_000,
  rate: 0.06,
  repayment: 1932.9,
  cashKept: 0,
  funded: true,
}
const what = (w: Partial<LoanWhatIf>): LoanWhatIf => ({
  ...NO_LOAN_WHAT_IF,
  ...w,
})

describe('the schedule, worked by hand', () => {
  it('with every box blank, pays the loan off over the term with no extras', () => {
    const s = loanSchedule(undefined, ESTIMATE, 25)
    expect(s.start.months).toBe(300)
    // PMT(0.5%, 300, 300000) = 1932.9042…
    expect(s.start.payment).toBeCloseTo(1932.9042, 4)
    expect(s.rows[0].baseInterest).toBe(1500)
    expect(s.rows[0].baseClosing).toBeCloseTo(300_000 + 1500 - s.start.payment, 8)
    expect(s.rows.slice(300).every((r) => r.baseOpening === 0 && r.closing === 0)).toBe(true)
    expect(s.results.interestSaved).toBe(0)
    expect(s.results.monthsSaved).toBe(0)
    expect(s.results.inspect).toBeNull()
    expect(s.results.paidOff).toEqual({ scheduled: 300, withExtras: 300 })
  })

  it('at 0% the repayment is the loan ÷ the months, with no interest', () => {
    const s = loanSchedule(undefined, { ...ESTIMATE, rate: 0 }, 10)
    expect(s.start.payment).toBe(2500)
    expect(s.results.interestWithout).toBe(0)
    expect(s.rows[119].baseClosing).toBe(0)
  })

  it('a lender\'s minimum below what the loan needs leaves it owing: "Check term"', () => {
    const s = loanSchedule(what({ lenderMinimum: 1600 }), ESTIMATE, 25)
    expect(s.start.paymentFrom).toBe('lender')
    expect(s.results.monthsSaved).toBe('Check term')
    expect(s.results.unpaidAtEnd).toBeGreaterThan(0)
    expect(s.results.paidOff).toEqual({ scheduled: null, withExtras: null })
  })

  it('with no loan, nothing is owed and months saved says "Check term", as the workbook', () => {
    const s = loanSchedule(undefined, { ...ESTIMATE, balance: 0 }, 25)
    expect(s.results.monthsSaved).toBe('Check term')
    expect(s.results.paidOff).toEqual({ scheduled: null, withExtras: null })
    expect(s.results.interestWithout).toBe(0)
  })

  it('a redraw is capped at what is available that month, and adds to the loan before interest', () => {
    const s = loanSchedule(
      what({
        redrawAvailable: 1000,
        extraPerMonth: 200,
        redrawMonth: 3,
        redrawAmount: 5000,
      }),
      ESTIMATE,
      25,
    )
    // Available: 1000, then 1200 after month 1, 1400 after month 2; month 3 takes it all.
    expect(s.rows[1].redrawLeft).toBe(1400)
    expect(s.rows[2].redraw).toBe(1400)
    expect(s.rows[2].interest).toBeCloseTo(((s.rows[2].opening + 1400) * 0.06) / 12, 9)
    expect(s.rows[2].redrawLeft).toBe(200)
    expect(s.results.redrawReceived).toBe(1400)
  })

  it('a redraw asked for after the loan is paid off takes nothing', () => {
    const s = loanSchedule(
      what({
        extraPerMonth: 300_000,
        redrawAvailable: 50,
        redrawMonth: 5,
        redrawAmount: 50,
      }),
      ESTIMATE,
      25,
    )
    expect(s.rows[0].closing).toBe(0)
    expect(s.rows[0].redrawLeft).toBe(0)
    expect(s.results.redrawReceived).toBe(0)
  })

  it("an inspection month past the term looks at the term's last month", () => {
    const s = loanSchedule(what({ monthsLeft: 120, inspectMonth: 200 }), ESTIMATE, 25)
    expect(s.start.monthsFrom).toBe('typed')
    expect(s.results.inspect?.month).toBe(120)
  })

  it("rounds as Excel's ROUND does: half away from zero", () => {
    expect(excelRound(1.000000005, 8)).toBe(1.00000001)
    expect(excelRound(-1.000000005, 8)).toBe(-1.00000001)
    expect(excelRound(2.5, 0)).toBe(3)
  })
})

describe('once settled (D84, D87)', () => {
  const SETTLED: Loan = {
    settled: true,
    date: '2027-03-14',
    balance: 310_000,
    rate: 0.0575,
    repayment: 1960,
    cashKept: 10_000,
    funded: true,
  }

  it("starts from the settlement's loan and rate, pays the bank's repayment, and month 1 is the month after", () => {
    const s = loanSchedule(undefined, SETTLED, 25)
    expect(s.start).toMatchObject({
      balance: 310_000,
      rate: 0.0575,
      payment: 1960,
      paymentFrom: 'bank',
      firstMonth: '2027-04',
      months: 300,
    })
    expect(scheduleMonth(s.start, 1)).toBe('2027-04')
    expect(scheduleMonth(s.start, 13)).toBe('2028-04')
    expect(scheduleMonthNumber(s.start, '2028-04')).toBe(13)
  })

  it("the lender's minimum still wins, and months typed work the repayment out again", () => {
    expect(loanSchedule(what({ lenderMinimum: 2100 }), SETTLED, 25).start.payment).toBe(2100)
    const typed = loanSchedule(what({ monthsLeft: 240 }), SETTLED, 25).start
    expect(typed.paymentFrom).toBe('worked-out')
    expect(typed.payment).toBeCloseTo((310_000 * (0.0575 / 12)) / (1 - (1 + 0.0575 / 12) ** -240), 6)
  })

  it("a later balance starts the month after its 'as at' month, over what's left of the term", () => {
    const s = loanSchedule(what({ laterBalance: 295_000, laterBalanceAsAt: '2028-03' }), SETTLED, 25)
    expect(s.start).toMatchObject({
      balance: 295_000,
      startsFrom: 'later-balance',
      firstMonth: '2028-04',
      months: 288,
      monthsFrom: 'rest-of-term',
      paymentFrom: 'worked-out',
    })
    // With no "as at" month, it's as at settlement.
    expect(loanSchedule(what({ laterBalance: 295_000 }), SETTLED, 25).start).toMatchObject({ firstMonth: '2027-04', months: 300 })
  })

  it("today: the repayments due so far, each on the settlement's day of the month, and the balance after them", () => {
    const s = loanSchedule(undefined, SETTLED, 25)
    expect(s.start.repaymentDay).toBe(14)
    expect(scheduledToday(s, '2027-03-20')).toEqual({ repayments: 0, balance: 310_000 })
    // April's falls on the 14th: not yet on the 1st, made on the 14th.
    expect(scheduledToday(s, '2027-04-01')?.repayments).toBe(0)
    expect(scheduledToday(s, '2027-04-14')).toEqual({ repayments: 1, balance: s.rows[0].baseClosing })
    expect(scheduledToday(s, '2027-07-01')).toEqual({ repayments: 3, balance: s.rows[2].baseClosing })
    expect(scheduledToday(s, '2060-01-01')?.repayments).toBe(300)
    expect(scheduledToday(loanSchedule(undefined, ESTIMATE, 25), '2027-07-01')).toBeNull()
    // Settled on the 31st: in a shorter month it falls on the last day.
    const late = loanSchedule(undefined, { ...SETTLED, date: '2027-01-31' }, 25)
    expect(scheduledToday(late, '2027-02-27')?.repayments).toBe(0)
    expect(scheduledToday(late, '2027-02-28')?.repayments).toBe(1)
  })

  it("a later balance's month before the settlement's (a settlement corrected to later) counts from the settlement", () => {
    const s = loanSchedule(what({ laterBalance: 295_000, laterBalanceAsAt: '2026-11' }), SETTLED, 25)
    expect(s.start).toMatchObject({ firstMonth: '2027-04', months: 300 })
  })

  it('says when the purchase has no term, and starts from the redraw available', () => {
    const s = loanSchedule(what({ redrawAvailable: 2460 }), SETTLED, null)
    expect(s.start).toMatchObject({ months: 1, noTerm: true, available: 2460 })
    expect(loanSchedule(what({ monthsLeft: 120 }), SETTLED, null).start.noTerm).toBe(false)
    expect(loanSchedule(undefined, SETTLED, 25).start.noTerm).toBe(false)
  })

  it('runBudget reads the settlement through the loan in use', () => {
    const inputs = budgetInputs(madeUp().workbook)
    const settled = {
      ...inputs,
      settlement: {
        date: '2027-02-10',
        loan: 450_000,
        cashKept: 12_000,
        rate: 0.06,
        repayment: 2900,
      },
    }
    const f = runBudget(settled)
    expect(f.schedule.start).toMatchObject({
      balance: 450_000,
      rate: 0.06,
      payment: 2900,
      firstMonth: '2027-03',
    })
    expect(loanInUse(settled, purchase(settled.purchase, settled.settings.maxPrice)).settled).toBe(true)
  })
})
