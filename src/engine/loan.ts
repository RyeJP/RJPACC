// The loan schedule and its redraw what-if (step 12; design §5; D84–D87): the
// workbook's Schedule sheet, columns B to K, and the Redraw sheet's figures
// (06-spreadsheet-map.md §5). Columns L to P, Investing's, are in investing.ts (step 15).
//
// Two copies of the loan run side by side, month by month, for up to 360
// months: "as scheduled" (columns B to D: only the repayment) and "with
// extras" (E to K: the repayment, an extra each month, and one redraw). Each
// month's interest is the opening balance × the annual rate ÷ 12, and each
// closing balance is rounded to 8 decimals, as the workbook does, so the
// figures match Excel's. Nothing else is rounded (D42).
//
// The starting point is the loan in use (loanInUse, D78): the purchase's
// estimates before settlement, exactly as the workbook; the settlement's
// loan, rate and the bank's repayment after it. Once settled, month 1 is the
// first repayment, the month after settlement (or after a later balance's
// "as at" month), so every month has a date (D84).
import { pmt, type Loan } from './purchase'
import { NO_LOAN_WHAT_IF, type LoanWhatIf } from './types'

/** The Schedule sheet's length: 30 years of months (rows 5 to 364). */
export const SCHEDULE_MONTHS = 360

/** A balance at or below this counts as paid off (the Redraw sheet's 0.01). */
const PAID = 0.01
/** The redraw left is 0 once the loan is at or below this (Schedule column K's 0.0001). */
const CLOSED = 0.0001

/** Where the schedule starts (Redraw B6, B8 and B10), and how each was found. */
export interface ScheduleStart {
  /** The opening balance (B6): the later balance, or the loan in use. */
  balance: number
  startsFrom: 'later-balance' | 'loan'
  /** The months to pay it over (B8), as the workbook has it; the schedule counts its whole months. */
  months: number
  monthsFrom: 'typed' | 'rest-of-term' | 'term'
  /** The monthly repayment both copies pay (B10). */
  payment: number
  paymentFrom: 'lender' | 'bank' | 'worked-out'
  /** The annual rate, as a fraction (Purchase B7, or the settlement's). */
  rate: number
  /** Month 1's month (YYYY-MM): the month after settlement, or after the later balance's month; null before settlement (D84). */
  firstMonth: string | null
  /** The months asked for run past the schedule's 360: it stops there, as the workbook's sheet does. */
  pastSchedule: boolean
  /** The purchase has no loan term and no months left are typed, so the schedule runs a single month, as the workbook's MAX(1, …) does. */
  noTerm: boolean
  /** The redraw available at the start (B7; blank is 0). */
  available: number
  /** The day of the month repayments fall due once settled (settlement's day, clamped to each month's length); null before settlement. */
  repaymentDay: number | null
}

/** One month of the Schedule sheet (columns B to K). */
export interface ScheduleRow {
  /** 1 to 360 (column A). */
  month: number
  /** As scheduled: opening balance, interest, closing balance (B, C, D). */
  baseOpening: number
  baseInterest: number
  baseClosing: number
  /** With extras: opening balance (E), the redraw taken (F), interest (G), the required repayment paid (H), the extra paid (I), closing balance (J), redraw left (K). */
  opening: number
  redraw: number
  interest: number
  required: number
  extra: number
  closing: number
  redrawLeft: number
}

/** The Redraw sheet's results (B17 to B25), and when each copy is paid off. */
export interface RedrawResults {
  /** B17: interest as scheduled, no withdrawal. */
  interestWithout: number
  /** B18: interest with the extras and the redraw. */
  interestWith: number
  /** B19: B17 − B18; below 0 when the redraw costs more interest than the extras save. */
  interestSaved: number
  /** B20: the extra repayments made. */
  extraPaid: number
  /** B21: the redraw taken. */
  redrawReceived: number
  /** B22: how many months sooner it's paid off; "Check term" when either copy still owes at the end of the term, or there's no loan. */
  monthsSaved: number | 'Check term'
  /** B23, B24: the debt and the redraw left at the end of the inspection month (capped at the term's end); null with no inspection month. */
  inspect: { month: number; debt: number; redrawLeft: number } | null
  /** B25: still owed at the end of the term, with extras. */
  unpaidAtEnd: number
  /** The month each copy is paid off (its balance first at or below 1 cent); null if it isn't within the term, or there's no loan. */
  paidOff: { scheduled: number | null; withExtras: number | null }
}

export interface LoanSchedule {
  start: ScheduleStart
  /** Always 360 months; those past the term are all 0, as the sheet's are. */
  rows: ScheduleRow[]
  results: RedrawResults
}

/** Excel's ROUND: half away from zero, on the figure as Excel holds it (15 significant digits). */
export function excelRound(x: number, digits: number): number {
  const scale = 10 ** digits
  const scaled = Number((Math.abs(x) * scale).toPrecision(15))
  return (Math.sign(x) * Math.round(scaled)) / scale
}

/** The month (YYYY-MM) `by` months after this one. */
export function addMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  const n = y * 12 + (m - 1) + by
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`
}

/** How many months from one month (YYYY-MM) to another; negative if the second is earlier. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  return ty * 12 + tm - (fy * 12 + fm)
}

/**
 * Redraw B6, B8 and B10, and month 1's date.
 * - B6: the later balance if typed, else the loan in use.
 * - B8: the months left if typed (above 0, as the workbook's B15 > 0); once
 *   settled with a later balance, what's left of the term after its "as at"
 *   month (D84); else 12 × the purchase's term, at least 1.
 * - B10: the lender's minimum if typed (above 0); once settled with neither a
 *   later balance nor months typed, the bank's repayment from the settlement
 *   (D78, D87); else the repayment that pays B6 off over B8 months at the
 *   rate (B6 ÷ B8 at 0%), as Excel's PMT.
 */
export function scheduleStart(w: LoanWhatIf, loan: Loan, termYears: number | null): ScheduleStart {
  const later = w.laterBalance
  const balance = later ?? loan.balance
  const settledMonth = loan.date === null ? null : loan.date.slice(0, 7)
  const asAt = asAtMonth(w, loan.date)
  const termMonths = Math.max(1, 12 * (termYears ?? 0))

  let months: number
  let monthsFrom: ScheduleStart['monthsFrom']
  if (w.monthsLeft !== null && w.monthsLeft > 0) {
    months = w.monthsLeft
    monthsFrom = 'typed'
  } else if (settledMonth !== null && asAt !== null && later !== null) {
    months = Math.max(1, termMonths - Math.max(0, monthsBetween(settledMonth, asAt)))
    monthsFrom = 'rest-of-term'
  } else {
    months = termMonths
    monthsFrom = 'term'
  }

  const rate = loan.rate
  let payment: number
  let paymentFrom: ScheduleStart['paymentFrom']
  if (w.lenderMinimum !== null && w.lenderMinimum > 0) {
    payment = w.lenderMinimum
    paymentFrom = 'lender'
  } else if (loan.settled && later === null && monthsFrom === 'term') {
    payment = loan.repayment
    paymentFrom = 'bank'
  } else {
    payment = rate === 0 ? balance / months : pmt(rate / 12, months, balance)
    paymentFrom = 'worked-out'
  }

  return {
    balance,
    startsFrom: later === null ? 'loan' : 'later-balance',
    months,
    monthsFrom,
    payment,
    paymentFrom,
    rate,
    firstMonth: asAt === null ? null : addMonth(asAt, 1),
    pastSchedule: months > SCHEDULE_MONTHS,
    noTerm: monthsFrom !== 'typed' && !((termYears ?? 0) * 12 >= 1),
    available: w.redrawAvailable ?? 0,
    repaymentDay: settledMonth === null ? null : Number(loan.date!.slice(8, 10)),
  }
}

/**
 * The month the schedule starts after (D84): before settlement, none; once
 * settled, the later balance's month if there's a later balance (never
 * before the settlement's month: a settlement corrected to later moves it up
 * too), else the settlement's month.
 */
function asAtMonth(w: LoanWhatIf, settledOn: string | null): string | null {
  if (settledOn === null) return null
  const settled = settledOn.slice(0, 7)
  if (w.laterBalance === null || w.laterBalanceAsAt === null) return settled
  return w.laterBalanceAsAt < settled ? settled : w.laterBalanceAsAt
}

/** Month 1's month (YYYY-MM) for a what-if and a settlement day; null before settlement. */
export function firstScheduleMonth(w: LoanWhatIf, settledOn: string | null): string | null {
  const asAt = asAtMonth(w, settledOn)
  return asAt === null ? null : addMonth(asAt, 1)
}

/** The Schedule sheet's columns B to K, month by month, as its formulas work them out. */
export function scheduleRows(start: ScheduleStart, w: LoanWhatIf): ScheduleRow[] {
  const { balance, months, payment, rate } = start
  const extraEach = w.extraPerMonth ?? 0
  const asked = w.redrawAmount ?? 0
  const rows: ScheduleRow[] = []
  let baseBefore = balance
  let before = balance
  let available = start.available
  for (let month = 1; month <= SCHEDULE_MONTHS; month++) {
    if (month > months) {
      rows.push({
        month,
        baseOpening: 0,
        baseInterest: 0,
        baseClosing: 0,
        opening: 0,
        redraw: 0,
        interest: 0,
        required: 0,
        extra: 0,
        closing: 0,
        redrawLeft: 0,
      })
      continue
    }
    const baseOpening = baseBefore
    const baseInterest = (baseOpening * rate) / 12
    const baseClosing = Math.max(0, excelRound(baseOpening + baseInterest - payment, 8))

    const opening = before
    const redraw = month === w.redrawMonth && opening > 0 ? Math.min(available, asked) : 0
    const interest = ((opening + redraw) * rate) / 12
    const owed = opening + redraw + interest
    const required = Math.min(owed, payment)
    const extra = Math.min(Math.max(0, owed - required), extraEach)
    const closing = Math.max(0, excelRound(owed - required - extra, 8))
    const redrawLeft = closing <= CLOSED ? 0 : Math.max(0, available + extra - redraw)

    rows.push({
      month,
      baseOpening,
      baseInterest,
      baseClosing,
      opening,
      redraw,
      interest,
      required,
      extra,
      closing,
      redrawLeft,
    })
    baseBefore = baseClosing
    before = closing
    available = redrawLeft
  }
  return rows
}

/** The Redraw sheet's results from the schedule (B17 to B25). */
export function redrawResults(start: ScheduleStart, rows: ScheduleRow[], w: LoanWhatIf): RedrawResults {
  const total = (pick: (r: ScheduleRow) => number) => rows.reduce((s, r) => s + pick(r), 0)
  const interestWithout = total((r) => r.baseInterest)
  const interestWith = total((r) => r.interest)
  // The term's last month, as INDEX(…, B8) finds it: whole months, within the sheet.
  const end = Math.min(Math.floor(start.months), SCHEDULE_MONTHS)
  const last = rows[end - 1]
  const owingD = rows.filter((r) => r.baseClosing > PAID).length
  const owingJ = rows.filter((r) => r.closing > PAID).length
  const checkTerm = start.balance === 0 || last.closing > PAID || last.baseClosing > PAID
  const inspectAt = w.inspectMonth !== null && w.inspectMonth >= 1 ? Math.min(end, Math.floor(w.inspectMonth)) : null
  return {
    interestWithout,
    interestWith,
    interestSaved: interestWithout - interestWith,
    extraPaid: total((r) => r.extra),
    redrawReceived: total((r) => r.redraw),
    monthsSaved: checkTerm ? 'Check term' : owingD - owingJ,
    inspect:
      inspectAt === null
        ? null
        : {
            month: inspectAt,
            debt: rows[inspectAt - 1].closing,
            redrawLeft: rows[inspectAt - 1].redrawLeft,
          },
    unpaidAtEnd: last.closing,
    paidOff: {
      scheduled: start.balance === 0 || last.baseClosing > PAID ? null : owingD + 1,
      withExtras: start.balance === 0 || last.closing > PAID ? null : owingJ + 1,
    },
  }
}

/** The whole what-if: where it starts, the 360 months, and the Redraw sheet's results. */
export function loanSchedule(w: LoanWhatIf | undefined, loan: Loan, termYears: number | null): LoanSchedule {
  const whatIf = w ?? NO_LOAN_WHAT_IF
  const start = scheduleStart(whatIf, loan, termYears)
  const rows = scheduleRows(start, whatIf)
  return { start, rows, results: redrawResults(start, rows, whatIf) }
}

/** A month number's month (YYYY-MM), once the schedule has dates; null before settlement. */
export function scheduleMonth(start: ScheduleStart, month: number): string | null {
  return start.firstMonth === null ? null : addMonth(start.firstMonth, month - 1)
}

/** The month number of a month (YYYY-MM), counted from month 1; null before settlement. */
export function scheduleMonthNumber(start: ScheduleStart, month: string): number | null {
  return start.firstMonth === null ? null : monthsBetween(start.firstMonth, month) + 1
}

/**
 * The loan as scheduled today (the board's "Loan balance … after 4
 * repayments"): the repayments due from month 1 to today, each on the
 * settlement's day of the month (or its month's last day, if shorter), and
 * the balance after them (column D), with no extras. Null before settlement,
 * when the schedule has no dates.
 */
export function scheduledToday(s: LoanSchedule, today: string): { repayments: number; balance: number } | null {
  const n = scheduleMonthNumber(s.start, today.slice(0, 7))
  if (n === null || s.start.repaymentDay === null) return null
  const [y, m, d] = today.split('-').map(Number)
  const monthLength = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const due = n - (d < Math.min(s.start.repaymentDay, monthLength) ? 1 : 0)
  const repayments = Math.max(0, Math.min(due, Math.floor(s.start.months), SCHEDULE_MONTHS))
  return { repayments, balance: repayments === 0 ? s.start.balance : s.rows[repayments - 1].baseClosing }
}
