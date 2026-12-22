// Net worth (step 14; design §5; D94–D99): the workbook's NetWorth sheet. A
// settlement row, then one row per month-end, each with its six balances and
// the two figures the sheet works out from them:
//
//   equity (H)    = property − loan, only when both are there:
//                   IF(COUNT(B:C) < 2, "", B − C)
//   net worth (I) = equity + cash + ETFs + super − other debts, only when all
//                   six are there: IF(COUNT(B:G) < 6, "", H + SUM(D:F) − G)
//
// A blank balance is null, and leaves the figure blank as the sheet's COUNT
// does; 0 is a balance, and counts.
import { scheduleMonthNumber, SCHEDULE_MONTHS, type LoanSchedule } from './loan'
import type { Loan } from './purchase'
import { BALANCE_KEYS, NO_NET_WORTH, type BalanceKey, type Balances, type NetWorthInputs } from './types'

/** NetWorth column H: property less the loan; null unless both are there. */
export function equity(b: Balances): number | null {
  return b.property === null || b.loan === null ? null : b.property - b.loan
}

/** NetWorth column I: equity, cash, ETFs and super, less other debts; null unless all six are there. */
export function netWorth(b: Balances): number | null {
  const e = equity(b)
  if (e === null || b.cash === null || b.etfs === null || b.super === null || b.otherDebts === null) return null
  // In the sheet's order: H + SUM(D:F) − G.
  return e + (b.cash + b.etfs + b.super) - b.otherDebts
}

/** The balances left blank, in the sheet's order. */
export function missingBalances(b: Balances): BalanceKey[] {
  return BALANCE_KEYS.filter((k) => b[k] === null)
}

/** One row of the table: the settlement's, or a month-end's. */
export interface NetWorthRow {
  kind: 'settlement' | 'month-end'
  /** The month-end's ID; "settlement" for the settlement row. */
  id: string
  /** YYYY-MM: the month-end's month, or the settlement's; null for the estimate (before settlement). */
  month: string | null
  /** The day the balances are as at, YYYY-MM-DD: the month's last day, or the settlement day; null for the estimate. */
  date: string | null
  /** The settlement row before settlement: from the purchase's estimates (D94). */
  estimated: boolean
  balances: Balances
  equity: number | null
  netWorth: number | null
  missing: BalanceKey[]
}

export interface NetWorthFigures {
  /** Oldest first, by the day each is as at; the estimate (before settlement) last, as it's still to come. */
  rows: NetWorthRow[]
  /** The newest row with a net worth, the estimate aside (the page's headline, D99); null if none. */
  latest: NetWorthRow | null
  /** The row with a net worth before the latest; null if none. */
  previous: NetWorthRow | null
}

/** The last day of a month (YYYY-MM), YYYY-MM-DD. */
export function monthEndDay(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}

/**
 * The settlement row's balances (NetWorth row 5): the purchase price
 * (Purchase B5), the loan and the cash kept from the loan in use (D78: the
 * estimates' B6 and B27 before settlement, the settlement's after it), and
 * the row's own ETFs, super and other debts.
 */
export function settlementBalances(loan: Loan, price: number | null, own: NetWorthInputs['settlement']): Balances {
  return { property: price, loan: loan.balance, cash: loan.cashKept, etfs: own.etfs, super: own.super, otherDebts: own.otherDebts }
}

function row(kind: NetWorthRow['kind'], id: string, month: string | null, date: string | null, estimated: boolean, balances: Balances): NetWorthRow {
  return { kind, id, month, date, estimated, balances, equity: equity(balances), netWorth: netWorth(balances), missing: missingBalances(balances) }
}

/** The NetWorth sheet's rows and the page's headline figures, from its inputs and the loan in use. */
export function netWorthFigures(inputs: NetWorthInputs | undefined, loan: Loan, price: number | null): NetWorthFigures {
  const { settlement, monthEnds } = inputs ?? NO_NET_WORTH
  const settled = loan.settled && loan.date !== null
  const opening = row('settlement', 'settlement', settled ? loan.date!.slice(0, 7) : null, settled ? loan.date : null, !settled, settlementBalances(loan, price, settlement))
  const ends = monthEnds.map(({ id, month, property, loan: owed, cash, etfs, super: sup, otherDebts }) =>
    row('month-end', id, month, monthEndDay(month), false, { property, loan: owed, cash, etfs, super: sup, otherDebts }),
  )
  // By day; on the same day (settled on a month's last day), the settlement first.
  const dated = [...(settled ? [opening] : []), ...ends].sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : a.kind === 'settlement' ? -1 : b.kind === 'settlement' ? 1 : 0))
  const rows = settled ? dated : [...dated, opening]
  const withFigure = dated.filter((r) => r.netWorth !== null)
  return { rows, latest: withFigure.at(-1) ?? null, previous: withFigure.at(-2) ?? null }
}

/**
 * The loan's balance at a month's end as scheduled (no extras; the Schedule
 * sheet's column D, D96): after every repayment due by then, month 1 being
 * the first. The schedule's own starting balance in the month it's as at
 * (settlement's, or a later balance's); null before that, and before
 * settlement, when the schedule has no dates.
 */
export function scheduledAtMonthEnd(s: LoanSchedule, month: string): number | null {
  const n = scheduleMonthNumber(s.start, month)
  if (n === null || n < 0) return null
  const paid = Math.min(n, Math.floor(s.start.months), SCHEDULE_MONTHS, s.rows.length)
  return paid <= 0 ? s.start.balance : s.rows[paid - 1].baseClosing
}
