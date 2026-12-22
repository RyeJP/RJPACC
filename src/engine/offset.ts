// The loan with an offset account (step 17; design §5; log §34, D115–D120).
//
// An offset is a separate account whose balance is taken off what's owed
// before each month's interest is worked out: interest = rate ÷ 12 ×
// max(0, opening balance − the offset). The repayment stays the bank's, so
// more of it pays the loan down and it's paid off sooner. The money in the
// offset stays the household's: it's never paid into the loan.
//
// The schedule is the same as Loan and what-ifs' (src/engine/loan.ts): the
// same start (balance, months, repayment, rate), month by month, with the
// workbook's rounding. With an offset of 0 every month is exactly the
// Schedule sheet's columns B to D (the tests hold it to that). The lender
// works interest out day by day, so this is an estimate (D118).
import { excelRound, SCHEDULE_MONTHS, type ScheduleStart } from './loan'

/** A balance at or below this counts as paid off (the Redraw sheet's 0.01, as loan.ts). */
const PAID = 0.01

/** One month of the loan, as scheduled and with the offset. */
export interface OffsetRow {
  /** 1 to 360. */
  month: number
  /** As scheduled, no offset: opening balance, interest, closing balance (the Schedule sheet's B, C, D). */
  baseOpening: number
  baseInterest: number
  baseClosing: number
  /** The offset's balance at the month's start. */
  offset: number
  /** With the offset: opening balance, interest on what's owed less the offset, the repayment paid (less in the last month), closing balance. */
  opening: number
  interest: number
  paid: number
  closing: number
}

export interface OffsetResults {
  /** Interest over the term as scheduled, with no offset. */
  interestWithout: number
  /** Interest over the term with the offset. */
  interestWith: number
  interestSaved: number
  /** The month each copy is paid off (its balance first at or below 1 cent); null if it isn't within the term, or there's no loan. */
  paidOff: { scheduled: number | null; withOffset: number | null }
  /** How many months sooner the offset pays it off; null when either isn't paid off within the term. */
  monthsSooner: number | null
}

export interface OffsetSchedule {
  rows: OffsetRow[]
  results: OffsetResults
}

/**
 * The 360 months, with `offsetAt(month)` the offset's balance at each month's
 * start (never below 0). Months past the term are all 0, as the Schedule
 * sheet's are.
 */
export function offsetRows(start: ScheduleStart, offsetAt: (month: number) => number): OffsetRow[] {
  const { balance, months, payment, rate } = start
  const rows: OffsetRow[] = []
  let baseBefore = balance
  let before = balance
  for (let month = 1; month <= SCHEDULE_MONTHS; month++) {
    if (month > months) {
      rows.push({ month, baseOpening: 0, baseInterest: 0, baseClosing: 0, offset: 0, opening: 0, interest: 0, paid: 0, closing: 0 })
      continue
    }
    // As scheduled: exactly scheduleRows' columns B to D.
    const baseOpening = baseBefore
    const baseInterest = (baseOpening * rate) / 12
    const baseClosing = Math.max(0, excelRound(baseOpening + baseInterest - payment, 8))

    const offset = Math.max(0, offsetAt(month))
    const opening = before
    const interest = (Math.max(0, opening - offset) * rate) / 12
    const owed = opening + interest
    const paid = Math.min(owed, payment)
    const closing = Math.max(0, excelRound(owed - payment, 8))

    rows.push({ month, baseOpening, baseInterest, baseClosing, offset, opening, interest, paid, closing })
    baseBefore = baseClosing
    before = closing
  }
  return rows
}

/** The term's totals and when each copy is paid off, as redrawResults counts them. */
export function offsetResults(start: ScheduleStart, rows: OffsetRow[]): OffsetResults {
  const total = (pick: (r: OffsetRow) => number) => rows.reduce((s, r) => s + pick(r), 0)
  const interestWithout = total((r) => r.baseInterest)
  const interestWith = total((r) => r.interest)
  const end = Math.min(Math.floor(start.months), SCHEDULE_MONTHS)
  const last = rows[end - 1]
  const none = start.balance === 0
  const scheduled = none || last.baseClosing > PAID ? null : rows.filter((r) => r.baseClosing > PAID).length + 1
  const withOffset = none || last.closing > PAID ? null : rows.filter((r) => r.closing > PAID).length + 1
  return {
    interestWithout,
    interestWith,
    interestSaved: interestWithout - interestWith,
    paidOff: { scheduled, withOffset },
    monthsSooner: scheduled === null || withOffset === null ? null : scheduled - withOffset,
  }
}

/** The whole loan with an offset: the months and the results. */
export function offsetSchedule(start: ScheduleStart, offsetAt: (month: number) => number): OffsetSchedule {
  const rows = offsetRows(start, offsetAt)
  return { rows, results: offsetResults(start, rows) }
}

/** The interest the offset saved in months 1 to `through` (as scheduled less with the offset); 0 for none. */
export function interestSavedThrough(rows: OffsetRow[], through: number): number {
  return rows.slice(0, Math.max(0, through)).reduce((s, r) => s + r.baseInterest - r.interest, 0)
}

/** A month's interest the offset saves on a balance: rate ÷ 12 × the part of what's owed the offset covers. */
export function monthlySaving(owed: number, offset: number, rate: number): number {
  return (Math.min(Math.max(0, owed), Math.max(0, offset)) * rate) / 12
}
