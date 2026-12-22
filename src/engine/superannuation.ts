// Super (step 15b; design §5; log §30, D104–D110): a person's super projected
// from their newest balance to their retirement age, month by month, the way
// the funds' own calculators work (D105). There's no workbook sheet to match,
// so the tests hold it to hand-worked figures, and to Excel's FV (which
// Investing already matches) when the salary doesn't grow.
//
// Each month, from the month after the balance's (D110):
//   1. the balance earns the monthly return, (1 + yearly)^(1/12) − 1, as
//      Investing's (monthlyReturn);
//   2. the employer's contributions (salary × rate) and salary sacrifice, a
//      twelfth of a year's, go in less the 15% contributions tax;
//   3. your own after-tax contributions, a twelfth, go in untaxed;
//   4. a twelfth of the year's fees and insurance comes out (never below $0).
// The salary rises by its growth every 12 months from the start. The last
// month is the one the person turns the retirement age: contributions stop,
// and so does the projection.
//
// Today's dollars (D107): a figure in a month n months from today is divided
// by (1 + inflation)^(n ÷ 12), so it says what it would buy now.
import { addMonth, monthsBetween } from './loan'
import { monthlyReturn } from './investing'
import { CONTRIBUTIONS_TAX, type SuperSettings } from './types'

/** Where a projection starts: the person's newest balance. */
export interface SuperStart {
  /** YYYY-MM-DD. */
  date: string
  amount: number
}

/** The balance at the end of a month, then and in today's dollars. Month 0 is the start's own month, at its balance. */
export interface SuperMonth {
  /** YYYY-MM. */
  month: string
  balance: number
  todays: number
}

/** One year of the projection, ending on a birthday (the table's row). */
export interface SuperYearRow {
  /** The age turned this month. */
  age: number
  /** The birthday's month, YYYY-MM. */
  month: string
  /** What went in since the row before (or the start), after the contributions tax. */
  paidIn: number
  /** What the return added (or took, if negative) since the row before. */
  growth: number
  /** The fees and insurance taken since the row before. */
  fees: number
  /** The balance then, in that month's dollars. */
  balance: number
  /** The same, in today's dollars. */
  todays: number
}

/** A month's contributions in the projection's first year, for the page to show how it's worked out. */
export interface SuperFirstMonth {
  /** The employer's (salary × rate ÷ 12), before the contributions tax. */
  employer: number
  /** Salary sacrifice ÷ 12, before the contributions tax. */
  salarySacrifice: number
  /** The contributions tax on both. */
  tax: number
  /** Your own after-tax contributions ÷ 12. */
  afterTax: number
  /** Fees and insurance ÷ 12. */
  fees: number
}

export type SuperProjection =
  | {
      ok: true
      start: SuperStart
      retireAge: number
      /** The month the person turns the retirement age, YYYY-MM: the projection's last. */
      retireMonth: string
      /** Month 0 (the start's) to the retirement month. */
      months: SuperMonth[]
      /** One per birthday after the start, the last at retirement. */
      rows: SuperYearRow[]
      /** The balance in the retirement month. */
      atRetirement: { balance: number; todays: number }
      firstMonth: SuperFirstMonth
    }
  | {
      ok: false
      /**
       * What's missing: the month of birth or the retirement age; or the person
       * is already at it by the balance's month; or the balance is from before
       * the month of birth (one of the two is mistyped).
       */
      why: 'no-born' | 'no-retire-age' | 'retired' | 'before-born'
      /** The month the person turns the retirement age, when both are known. */
      retireMonth: string | null
    }

/** How old a person born in `born` (YYYY-MM) is in `month`, in whole years, counting the birthday's month. */
export function ageIn(born: string, month: string): number {
  return Math.floor(monthsBetween(born, month) / 12)
}

/** What a figure in `month` is worth in today's dollars, at `inflation` a year (D107). */
export function todaysDollars(amount: number, month: string, today: string, inflation: number): number {
  return amount / (1 + inflation) ** (monthsBetween(today.slice(0, 7), month) / 12)
}

/**
 * A person's projection from their newest balance (`start`) to retirement
 * (D105, D110). `today` (YYYY-MM-DD) and `inflation` give today's dollars.
 */
export function superProjection(s: SuperSettings, start: SuperStart, today: string, inflation: number | null): SuperProjection {
  if (s.born === null) return { ok: false, why: 'no-born', retireMonth: null }
  if (s.retireAge === null) return { ok: false, why: 'no-retire-age', retireMonth: null }
  const retireMonth = addMonth(s.born, s.retireAge * 12)
  const first = start.date.slice(0, 7)
  if (first < s.born) return { ok: false, why: 'before-born', retireMonth }
  const n = monthsBetween(first, retireMonth)
  if (n <= 0) return { ok: false, why: 'retired', retireMonth }

  const i = inflation ?? 0
  const m = monthlyReturn(s.annualReturn ?? 0)
  const salary = s.salary ?? 0
  const rate = s.employerRate ?? 0
  const growth = s.salaryGrowth ?? 0
  const sacrifice = (s.salarySacrifice ?? 0) / 12
  const afterTax = (s.afterTax ?? 0) / 12
  const fee = (s.fees ?? 0) / 12
  const todays = (amount: number, month: string) => todaysDollars(amount, month, today, i)

  const months: SuperMonth[] = [{ month: first, balance: start.amount, todays: todays(start.amount, first) }]
  const rows: SuperYearRow[] = []
  let balance = start.amount
  let paidIn = 0
  let grown = 0
  let feesTaken = 0
  for (let k = 1; k <= n; k++) {
    const month = addMonth(first, k)
    // The salary as it is in this month's year of the projection: it rises every 12 months from the start.
    const employer = (salary * (1 + growth) ** Math.floor((k - 1) / 12) * rate) / 12
    const concessional = (employer + sacrifice) * (1 - CONTRIBUTIONS_TAX)
    const earned = balance * m
    const before = balance + earned + concessional + afterTax
    // Fees can't take the balance below nothing.
    const taken = Math.min(fee, Math.max(before, 0))
    balance = before - taken
    paidIn += concessional + afterTax
    grown += earned
    feesTaken += taken
    months.push({ month, balance, todays: todays(balance, month) })
    if (monthsBetween(s.born, month) % 12 === 0) {
      rows.push({ age: ageIn(s.born, month), month, paidIn, growth: grown, fees: feesTaken, balance, todays: todays(balance, month) })
      paidIn = 0
      grown = 0
      feesTaken = 0
    }
  }
  const employer1 = (salary * rate) / 12
  return {
    ok: true,
    start,
    retireAge: s.retireAge,
    retireMonth,
    months,
    rows,
    atRetirement: { balance, todays: todays(balance, retireMonth) },
    firstMonth: { employer: employer1, salarySacrifice: sacrifice, tax: (employer1 + sacrifice) * CONTRIBUTIONS_TAX, afterTax, fees: fee },
  }
}
