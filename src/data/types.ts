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
import type {
  BudgetLine,
  Income,
  InvestingInputs,
  LoanWhatIf,
  MonthEnd,
  MonthPlan,
  Owner,
  Person,
  PurchaseInputs,
  ReserveMovement,
  Settings,
  Settlement,
  SettlementBalances,
  SuperBalance,
  SuperSettings,
  WhatIfs,
} from '../engine/types'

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

/** What the loan has beside it (step 17, D115): a redraw, as the workbook's Redraw sheet, or an offset account. */
export const LOAN_KINDS = ['redraw', 'offset'] as const
export type LoanKind = (typeof LOAN_KINDS)[number]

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
  /** Redraw or offset (step 17, D115). A file from before step 17 has none: read as redraw. */
  loanKind: LoanKind
}

/**
 * The settlement as budget.json keeps it (step 11, D78, D79): what happened,
 * and whether the Purchase page is shown again after it (it's hidden at first).
 */
export interface StoredSettlement extends Settlement {
  showPage: boolean
}

/**
 * The purchase: the Purchase sheet's estimates, and the settlement once it has
 * happened (null before). A file from before step 11 has no settlement: read
 * as null (D80).
 */
export type StoredPurchase = PurchaseInputs & Stamped & { settlement: StoredSettlement | null }

/**
 * The loan's what-if (the workbook's Redraw sheet; step 12, D84–D87), and
 * whether the Loan page has offered to bring the Redraw sheet's figures in
 * from the workbook: it offers once (D49), until they're brought in, it's
 * declined, or a box is typed in. A file from before step 12 has none: read
 * as every box blank, not yet offered.
 */
export interface StoredLoan extends LoanWhatIf, Stamped {
  offered: boolean
}

/**
 * The rate and levy what-ifs (the workbook's Rates and Levies sheets; step 13,
 * log §27), and whether the Loan page has offered to bring them in from the
 * workbook: once (D49), as the loan's. A file from before step 13 has none:
 * read as every box blank, not yet offered.
 */
export interface StoredWhatIfs extends WhatIfs, Stamped {
  offered: boolean
}

/** A month-end's balances (the NetWorth sheet's rows 6 to 17; step 14, D94). One a month. */
export type StoredMonthEnd = MonthEnd & Stamped

/**
 * The NetWorth sheet's settlement row's own boxes (ETFs, super and other
 * debts at settlement; step 14, D94), and whether the Net worth page has
 * offered to bring the sheet in from the workbook: once (D49, D98), as the
 * Loan page's offers. A file from before step 14 has none: read as every box
 * blank, not yet offered.
 */
export interface StoredNetWorth extends SettlementBalances, Stamped {
  offered: boolean
}

/**
 * The Investing sheet's return and monthly amount (B6 and B7; step 15, log
 * §29), and whether the Investing page has offered to bring them in from the
 * workbook: once (D49), as the other pages' offers. A file from before step
 * 15 has none: read as both blank, not yet offered. The opening ETF value
 * (B5) is the settlement row's ETFs, in StoredNetWorth (D94).
 */
export interface StoredInvesting extends InvestingInputs, Stamped {
  offered: boolean
}

/**
 * The household's super setting (step 15b, D107): the inflation that turns a
 * projection into today's dollars, as a fraction (0.025 is 2.5%); blank
 * counts as 0. A file from before step 15b has none: read as 2.5%.
 */
export interface StoredSuper extends Stamped {
  inflation: number | null
}

/**
 * A person's super settings (step 15b, D105): one record per person, made the
 * first time one is changed. A person without one has the starting settings
 * (NEW_SUPER_SETTINGS: 67 and 12%, the rest blank), as a file from before
 * step 15b does. Removing the person removes it (D110).
 */
export interface StoredSuperPerson extends SuperSettings, Stamped {
  /** The person's ID. */
  person: string
}

/** A person's super balance on a date (step 15b, D104): one per person per date. */
export type StoredSuperBalance = SuperBalance & Stamped

/**
 * The offset's what-if (step 17, D119): how much more goes into the offset
 * each month; blank counts as nothing. A file from before step 17 has none:
 * read as blank.
 */
export interface StoredOffset extends Stamped {
  addEachMonth: number | null
}

/** The offset account's balance on a day, typed from the lender's app or statement (step 17, D116): one a day. */
export interface StoredOffsetBalance extends Stamped {
  /** YYYY-MM-DD. */
  date: string
  amount: number
}

/**
 * What a sorting rule can sort a transaction as: anything but Not sorted
 * (design §4; Mortgage since step 8, D66; ETF contribution and Extra repayment
 * since step 10, D73).
 */
export const RULE_KINDS = ['spending', 'income', 'irregular-income', 'mortgage', 'etf', 'extra-repayment', 'not-spending'] as const
export type RuleKind = (typeof RULE_KINDS)[number]

/**
 * A sorting rule (step 7; D11, D61–D65): descriptions starting with its words,
 * in any case, are sorted as its kind (and line, for spending). When two rules
 * match, the one with the longer words wins; sorting by hand beats any rule.
 */
export interface Rule extends Stamped {
  words: string
  kind: RuleKind
  /** The budget line, for kind "spending"; otherwise null. */
  line: string | null
}

/**
 * A month marked complete (step 8, D68): it counts in budget vs actual's year
 * to date, against the plan it keeps here, as it was when it was marked, so a
 * later change to the budget doesn't rewrite it. Marking it not complete
 * removes the record (onto the removed list, D52).
 */
export interface ClosedMonth extends Stamped, MonthPlan {
  /** YYYY-MM. */
  month: string
}

/** The lists of records in budget.json. */
export const LISTS = ['people', 'incomes', 'lines', 'accounts', 'reserve', 'rules', 'months', 'monthEnds', 'superPeople', 'superBalances', 'offsetBalances'] as const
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
  /** The loan's what-if (step 12). */
  loan: StoredLoan
  /** The rate and levy what-ifs (step 13). */
  whatIfs: StoredWhatIfs
  /** The emergency reserve's ledger, in order. */
  reserve: StoredMovement[]
  /** The sorting rules (step 7), in the order they were made. A file from before step 7 has none: read as empty. */
  rules: Rule[]
  /** The months marked complete (step 8, D68), in the order they were marked. A file from before step 8 has none: read as empty. */
  months: ClosedMonth[]
  /** The settlement row's own net worth boxes and the page's offer (step 14). */
  netWorth: StoredNetWorth
  /** The month-ends' balances (step 14), in the order they were added. A file from before step 14 has none: read as empty. */
  monthEnds: StoredMonthEnd[]
  /** The Investing sheet's return and monthly amount, and the page's offer (step 15). */
  investing: StoredInvesting
  /** The household's super setting, inflation (step 15b). */
  super: StoredSuper
  /** Each person's super settings (step 15b), at most one per person. A file from before step 15b has none: read as empty. */
  superPeople: StoredSuperPerson[]
  /** The people's super balances (step 15b), in the order they were added. A file from before step 15b has none: read as empty. */
  superBalances: StoredSuperBalance[]
  /** The offset's what-if (step 17). */
  offset: StoredOffset
  /** The offset account's balances (step 17), in the order they were added. A file from before step 17 has none: read as empty. */
  offsetBalances: StoredOffsetBalance[]
  /** Records removed, oldest first (D52). A file from before step 5 has none: read as empty. */
  removed: Removed[]
}

/**
 * What a transaction is (design §4; Mortgage since step 8, D66; ETF
 * contribution and Extra repayment, the money order's transfers out, since
 * step 10, D73). Until it's sorted, by hand or by a rule (step 7), it's unsorted.
 */
export const TRANSACTION_KINDS = ['unsorted', 'spending', 'income', 'irregular-income', 'mortgage', 'etf', 'extra-repayment', 'not-spending'] as const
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
  /**
   * What sorted it (step 7): a rule's ID, PAIR for an international fee and
   * its rebate (D64), or null when it was sorted by hand, or isn't sorted.
   * One sorted by hand is never changed by a rule (D62). A file from before
   * step 7 has none: read as null.
   */
  sortedBy: string | null
}

/** Transaction.sortedBy for an international fee and its rebate, paired (D64). */
export const PAIR = 'pair'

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
