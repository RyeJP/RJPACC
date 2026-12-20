// The words the screens use for the budget's choices, in one place.
import type { AccountKind, TransactionKind } from '../data/types'
import { SHARED, type Frequency, type Group, type Owner, type PayFrequency, type Person, type Plan } from '../engine/types'

export const PLAN_NAMES: Record<Plan, string> = { normal: 'Normal', frugal: 'Frugal', emergency: 'Emergency' }

export const FREQUENCY_NAMES: Record<Frequency | PayFrequency, string> = {
  weekly: 'Weekly',
  fortnightly: 'Fortnightly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
}

export const GROUP_NAMES: Record<Group, string> = { living: 'Living costs', home: 'Home costs', subscriptions: 'Subscriptions' }

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const

/** The kinds of account (design §4), as the Settings board names them. */
export const ACCOUNT_KIND_NAMES: Record<AccountKind, string> = {
  everyday: 'Everyday',
  savings: 'Savings',
  'credit-card': 'Credit card',
  loan: 'Loan',
  etfs: 'ETFs',
  super: 'Super',
}

/** What a transaction is, besides spending against a line (which shows the line's name). */
export const KIND_NAMES: Record<Exclude<TransactionKind, 'spending'>, string> = {
  unsorted: 'Not sorted',
  income: 'Pay',
  'irregular-income': 'Irregular income',
  mortgage: 'Mortgage',
  etf: 'ETF contribution',
  'extra-repayment': 'Extra repayment',
  'not-spending': 'Not spending',
}

/** "Jan"…"Dec" from a month 1 to 12. */
export const shortMonth = (m: number): string => MONTHS[m - 1].slice(0, 3)

/** Shared, or the person's name. */
export function ownerName(owner: Owner, people: Person[]): string {
  if (owner === SHARED) return 'Shared'
  return people.find((p) => p.id === owner)?.name ?? 'Unknown'
}

/** "Weekly"; "Quarterly from Mar" once a quarterly or annual line has its first due month. */
export function howOften(frequency: Frequency | PayFrequency, firstDue: number | null = null): string {
  const name = FREQUENCY_NAMES[frequency]
  return (frequency === 'quarterly' || frequency === 'annual') && firstDue !== null ? `${name} from ${shortMonth(firstDue)}` : name
}
