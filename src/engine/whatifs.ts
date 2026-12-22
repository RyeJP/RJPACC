// The interest rate and special levy what-ifs (step 13; design §5; log §27):
// the workbook's Rates and Levies sheets (06-spreadsheet-map.md §4). Each
// shows what a change would leave each plan a month, "before transfers"
// (Summary row 10), without changing the budget.
//
// - A rate change: the repayment at the new rate, and each plan's surplus with
//   it in place of today's. Before settlement, exactly the workbook: the
//   purchase's loan over its full term. Once settled, the bank re-works the
//   repayment on what's owed: the balance as scheduled today over the months
//   left, and the change in that repayment is added to the bank's own, so
//   "no change" is exactly today's budget.
// - Cash kept at settlement (before settlement): the loan that leaves, its
//   repayment at the estimate's rate, and each plan's surplus.
// - A special levy: what's saved by the time it's due (saved so far, plus the
//   levy line's monthly amount until then), the rest paid in interest-free
//   instalments, and each plan's surplus while paying them.
//
// Figures aren't rounded (D42), so they match Excel's.
import { lineMonthly } from './budget'
import type { CashFlow } from './cashflow'
import { monthsBetween, scheduledToday, type LoanSchedule } from './loan'
import { pmt, type Loan, type Purchase } from './purchase'
import { NO_WHAT_IFS, PLANS, type BudgetInputs, type LevyWhatIf, type PerPlan, type Plan, type WhatIfs } from './types'

/** Excel's IFERROR(IF(rate = 0, loan ÷ months, −PMT(rate ÷ 12, months, loan)), 0): 0 where Excel's would be an error (no term). */
export function repaymentAt(annualRate: number, months: number, balance: number): number {
  const r = annualRate === 0 ? balance / months : pmt(annualRate / 12, months, balance)
  return Number.isFinite(r) ? r : 0
}

const surplus = (flows: PerPlan<CashFlow>, today: number, repayment: number): PerPlan =>
  Object.fromEntries(PLANS.map((p) => [p, flows[p].leftBeforeTransfers + today - repayment])) as PerPlan

/** What a rate change is worked out on. */
export type RateBase =
  | {
      ok: true
      /** Once settled: today's scheduled balance over the months left. Before: the purchase's loan over its term (Purchase B6, B8). */
      settled: boolean
      balance: number
      months: number
      /** Today's rate, a fraction. */
      rate: number
      /** Today's repayment, the budget's mortgage: the bank's once settled (D78), Purchase B11 before. */
      repayment: number
    }
  /** Once settled: the schedule's paid off by today, or has no term (D87). */
  | { ok: false; why: 'paid-off' | 'no-term' }

export function rateBase(loan: Loan, estimate: Purchase, termYears: number | null, schedule: LoanSchedule, today: string): RateBase {
  if (!loan.settled) {
    // Rates C: Purchase B6 over B8 × 12 (a blank term is 0, and Excel's IFERROR gives 0).
    return { ok: true, settled: false, balance: estimate.loan, months: (termYears ?? 0) * 12, rate: loan.rate, repayment: loan.repayment }
  }
  if (schedule.start.noTerm) return { ok: false, why: 'no-term' }
  // What's owed today, as the Loan page's first figure shows it: from Starting point's later balance and
  // months left when typed (the lender's own figures), else the settlement's loan at the bank's repayment.
  // The change in repayment is worked on that, and added to the bank's repayment the budget pays.
  const now = scheduledToday(schedule, today)
  const balance = now?.balance ?? schedule.start.balance
  const months = Math.floor(schedule.start.months) - (now?.repayments ?? 0)
  if (months <= 0 || balance <= 0.01) return { ok: false, why: 'paid-off' }
  return { ok: true, settled: true, balance, months, rate: loan.rate, repayment: loan.repayment }
}

/** One row of the rate table (Rates A to F). Null figures: a blank row. */
export interface RateRow {
  /** The change, a fraction (0.01 is one point); 0 on the "no change" row. */
  change: number | null
  /** The workbook's fixed row 8: no change. */
  today: boolean
  /** The new rate (B): never below 0. */
  rate: number | null
  /** The new repayment (C). */
  repayment: number | null
  /** Each plan's left before transfers with it (D to F). */
  surplus: PerPlan | null
}

/**
 * Rates rows 5 to 12: the rate changes in the workbook's order, with "no
 * change" (its row 8) after the third.
 */
export function rateTable(changes: (number | null)[], base: RateBase, flows: PerPlan<CashFlow>): RateRow[] {
  const all: { change: number | null; today: boolean }[] = [
    ...changes.slice(0, 3).map((c) => ({ change: c, today: false })),
    { change: 0, today: true },
    ...changes.slice(3).map((c) => ({ change: c, today: false })),
  ]
  return all.map(({ change, today }) => {
    if (change === null || !base.ok) return { change, today, rate: null, repayment: null, surplus: null }
    const rate = Math.max(0, base.rate + change)
    const repayment = !base.settled
      ? repaymentAt(rate, base.months, base.balance)
      : rate === base.rate
        ? base.repayment
        : // The bank's own repayment, moved by what the new rate adds or takes off on what's owed now.
          base.repayment + repaymentAt(rate, base.months, base.balance) - repaymentAt(base.rate, base.months, base.balance)
    return { change, today, rate, repayment, surplus: surplus(flows, base.repayment, repayment) }
  })
}

/** One row of the cash-kept table (Rates A17 to F21). Null figures: a blank row. */
export interface CashKeptRow {
  cashKept: number | null
  /** The loan needed (B): the price less what's left for the deposit. */
  loan: number | null
  /** Its repayment at the estimate's rate over the term (C). */
  repayment: number | null
  surplus: PerPlan | null
  /** The loan is over the approved limit (the sheet's note). */
  overLimit: boolean
  /** The gift and savings, less the costs, don't cover this much cash kept (the sheet's note). */
  shortOfCash: boolean
}

export function cashKeptTable(amounts: (number | null)[], inputs: BudgetInputs, estimate: Purchase, loan: Loan, flows: PerPlan<CashFlow>): CashKeptRow[] {
  const p = inputs.purchase
  const price = p.price ?? 0
  const months = (p.termYears ?? 0) * 12
  const rate = p.rate ?? 0
  return amounts.map((cashKept) => {
    if (cashKept === null) return { cashKept, loan: null, repayment: null, surplus: null, overLimit: false, shortOfCash: false }
    const forDeposit = estimate.available - estimate.costs - cashKept
    const needed = Math.max(0, price - Math.max(0, forDeposit))
    const repayment = repaymentAt(rate, months, needed)
    return {
      cashKept,
      loan: needed,
      repayment,
      surplus: surplus(flows, loan.repayment, repayment),
      overLimit: p.loanLimit !== null && needed > p.loanLimit,
      shortOfCash: forDeposit < 0,
    }
  })
}

/** The levy's savings (Levies B7 and B8), and its table (rows 11 to 16). */
export interface LevyFigures {
  /** The levy line's monthly amount in the tracking plan (B7); 0 with no line. */
  provision: number
  /** Whole months of saving before the first instalment (B5). */
  monthsUntilDue: number
  /** Saved by then (B8). */
  expected: number
  rows: LevyRow[]
}

/** One levy amount (Levies A to F). Null figures: a blank row. */
export interface LevyRow {
  amount: number | null
  /** What the savings don't cover (B). */
  unfunded: number | null
  /** Each instalment (C). */
  perMonth: number | null
  surplus: PerPlan | null
}

/** The Levies sheet, from its inputs with months until due as a count (as the workbook's B5). */
export function levyTable(levy: LevyWhatIf, monthsUntilDue: number, provision: number, flows: PerPlan<CashFlow>): LevyFigures {
  const expected = (levy.saved ?? 0) + monthsUntilDue * provision
  const instalments = Math.max(1, levy.instalments ?? 0)
  return {
    provision,
    monthsUntilDue,
    expected,
    rows: levy.amounts.map((amount) => {
      if (amount === null) return { amount, unfunded: null, perMonth: null, surplus: null }
      const unfunded = Math.max(0, amount - expected)
      const perMonth = unfunded / instalments
      return { amount, unfunded, perMonth, surplus: surplus(flows, 0, perMonth) }
    }),
  }
}

/** Months from this month to the due month: 0 once it's here or past, or with no due month. */
export function monthsUntil(dueMonth: string | null, today: string): number {
  return dueMonth === null ? 0 : Math.max(0, monthsBetween(today.slice(0, 7), dueMonth))
}

/** The levy line's monthly amount in a plan (Levies B7); 0 if there's no line, or it's gone. */
export function levyProvision(inputs: BudgetInputs, plan: Plan): number {
  const id = inputs.whatIfs?.levy.line ?? null
  const line = id === null ? undefined : inputs.lines.find((l) => l.id === id && l.group !== 'subscriptions')
  return line ? lineMonthly(line)[plan] : 0
}

export interface WhatIfFigures {
  base: RateBase
  rates: RateRow[]
  cashKept: CashKeptRow[]
  levy: LevyFigures
}

/** The what-ifs from the budget's inputs and figures, today. */
export function whatIfFigures(
  inputs: BudgetInputs,
  f: { loan: Loan; purchase: Purchase; schedule: LoanSchedule; cashFlow: PerPlan<CashFlow> },
  today: string,
): WhatIfFigures {
  const w: WhatIfs = inputs.whatIfs ?? NO_WHAT_IFS
  const base = rateBase(f.loan, f.purchase, inputs.purchase.termYears, f.schedule, today)
  return {
    base,
    rates: rateTable(w.rateChanges, base, f.cashFlow),
    cashKept: cashKeptTable(w.cashKept, inputs, f.purchase, f.loan, f.cashFlow),
    levy: levyTable(w.levy, monthsUntil(w.levy.dueMonth, today), levyProvision(inputs, inputs.settings.trackingPlan), f.cashFlow),
  }
}
