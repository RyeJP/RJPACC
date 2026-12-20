// What RJPACC keeps in its data folder (design §6, step 3).
//
// budget.json holds the budget and the app's settings; each year's
// transactions have a file of their own (transactions-2027.json…). Both are
// plain JSON, readable in Notepad.
//
// Every record has a permanent ID and the time it last changed (D13): what a
// later phone–PC sync needs to merge two copies record by record. The fields
// beyond those are the engine's own (src/engine/types.ts), so the engine works
// straight from the file (toInputs in budget-file.ts).
import type { BudgetLine, Income, Owner, Person, PurchaseInputs, ReserveMovement, Settings } from '../engine/types'

/**
 * The files' format number. A file with a higher number was written by a newer
 * RJPACC: this one refuses it rather than guess (and never saves over it). A
 * change to the shapes below that an older RJPACC couldn't read raises it.
 */
export const FORMAT = 1

/** A record's permanent ID and when it last changed (an ISO time, e.g. 2027-01-05T09:30:00.000Z). */
export interface Stamped {
  id: string
  changed: string
}

export type StoredPerson = Person & Stamped
export type StoredIncome = Income & Stamped
export type StoredMovement = ReserveMovement & Stamped

export interface StoredLine extends BudgetLine, Stamped {
  /** A quarterly or annual line's first due month, 1 to 12, for the bills calendar (step 9); null if not set. */
  firstDue: number | null
}

/** The kinds of account (design §4). */
export const ACCOUNT_KINDS = ['everyday', 'savings', 'credit-card', 'loan', 'etfs', 'super'] as const
export type AccountKind = (typeof ACCOUNT_KINDS)[number]

/** A bank account, card or holding (D12; design §4). Step 6 adds them. */
export interface Account extends Stamped {
  name: string
  owner: Owner
  kind: AccountKind
  /** Whether its transactions come in from a bank export (ING's CSV). */
  imported: boolean
}

export const THEMES = ['system', 'light', 'dark'] as const
/** Match Windows, Light or Dark (Settings › Look). */
export type Theme = (typeof THEMES)[number]

/**
 * The settings: the engine's six (cash buffer, ETF target…), and the app's own.
 * The theme and the backup dates belong to this PC rather than the budget; they
 * sit here for now (D34) and move out if a phone sync needs them to (D13).
 */
export interface StoredSettings extends Settings, Stamped {
  /** Tracking starts here; the ING importer skips anything earlier (D28). YYYY-MM-DD. */
  trackingStart: string
  /** The backup reminder shows once this many days pass without a backup (D25). */
  backupDays: number
  theme: Theme
  /** The day Riley last pressed "I've backed it up", or null before the first. YYYY-MM-DD. */
  lastBackup: string | null
  /** The day RJPACC first made its data; the reminder counts from it until the first backup (D45). YYYY-MM-DD. */
  firstRun: string
}

export type StoredPurchase = PurchaseInputs & Stamped

/** The lists of records in budget.json. */
export const LISTS = ['people', 'incomes', 'lines', 'accounts', 'reserve'] as const
export type ListKey = (typeof LISTS)[number]

/**
 * A record that was removed: its ID, which list it was in, and when (D52). A
 * later phone–PC sync (D13) reads this, so a removal on one copy isn't undone
 * by the other copy still holding the record.
 */
export interface Removed {
  id: string
  list: ListKey
  changed: string
}

/** budget.json. */
export interface BudgetFile {
  format: typeof FORMAT
  people: StoredPerson[]
  incomes: StoredIncome[]
  lines: StoredLine[]
  accounts: Account[]
  settings: StoredSettings
  purchase: StoredPurchase
  /** The emergency reserve's ledger, in order. */
  reserve: StoredMovement[]
  /** Records removed, oldest first (D52). A file from before step 5 has none: read as empty. */
  removed: Removed[]
}

/** What a transaction is (design §4). Until it's sorted (step 7), it's unsorted. */
export const TRANSACTION_KINDS = ['unsorted', 'spending', 'income', 'irregular-income', 'not-spending'] as const
export type TransactionKind = (typeof TRANSACTION_KINDS)[number]

/** One transaction (design §4). Step 6 types them in and imports them. */
export interface Transaction extends Stamped {
  /** YYYY-MM-DD. */
  date: string
  description: string
  /** In whole cents: money in positive, out negative. */
  cents: number
  /** The account's ID. */
  account: string
  /** The bank's balance after it, in whole cents, for an imported row (it helps recognise a row already imported); null if typed in. */
  balanceCents: number | null
  /**
   * When the import that brought it in ran (an ISO time); null if typed in.
   * An imported row's date, description, amount and account are the bank's and
   * stay as they are; the latest import can be undone as a whole (D58).
   */
  imported: string | null
  kind: TransactionKind
  /** The budget line it's spending against, for kind "spending"; otherwise null. */
  line: string | null
}

/** A transaction that was removed: its ID and when (D52's pattern), for a later phone–PC sync (D13). */
export interface RemovedTransaction {
  id: string
  changed: string
}

/** transactions-YYYY.json: one year's transactions, oldest first. */
export interface TransactionsFile {
  format: typeof FORMAT
  year: number
  transactions: Transaction[]
  /** Transactions removed, oldest first. A file from before step 6 has none: read as empty. */
  removed: RemovedTransaction[]
}
