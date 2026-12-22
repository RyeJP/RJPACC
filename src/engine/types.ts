// What the engine needs to know: the budget's inputs, as plain data.
// The engine (src/engine/) is the app's maths and nothing else: no screens, no
// files (design §1). Step 3's stored records carry these same fields, plus
// each record's permanent ID and the time it last changed (D13).

/** The three plans, in the workbook's column order (Summary B, C, D). */
export const PLANS = ['normal', 'frugal', 'emergency'] as const
export type Plan = (typeof PLANS)[number]

/** A figure for each plan. */
export type PerPlan<T = number> = Record<Plan, T>

/** How often a budget line is paid (D21). */
export const FREQUENCIES = ['weekly', 'fortnightly', 'monthly', 'quarterly', 'annual'] as const
export type Frequency = (typeof FREQUENCIES)[number]

/** How often pay arrives (design §3). */
export type PayFrequency = 'weekly' | 'fortnightly' | 'monthly'

/** Budget lines come in three groups (design §3). */
export const GROUPS = ['living', 'home', 'subscriptions'] as const
export type Group = (typeof GROUPS)[number]

/** Who a line, income or account belongs to: Shared, or one person's ID (D30). */
export const SHARED = 'shared'
export type Owner = string

/** Riley, and optionally one more (D16, D24). */
export interface Person {
  id: string
  name: string
}

/** A person's regular net pay (D24). Irregular income is never budgeted (D26). */
export interface Income {
  id: string
  owner: Owner
  frequency: PayFrequency
  /** Net pay each time it arrives. */
  amount: number
}

/** One cost in the budget (design §3; the workbook's Spending and Subscriptions rows). */
export interface BudgetLine {
  id: string
  name: string
  group: Group
  owner: Owner
  frequency: Frequency
  /** The Normal plan's amount per bill. */
  normal: number
  /** The Frugal plan's override: null follows Normal, 0 pauses the cost. */
  frugal: number | null
  /** The Emergency plan's override: null follows Normal, 0 pauses the cost. */
  emergency: number | null
}

/** The budget's settings (workbook Summary B24 to B27 and Reserve B9; D20). */
export interface Settings {
  /** Cash left in the account each month. */
  cashBuffer: number
  /** The monthly ETF contribution aimed for once the reserve is full. */
  etfTarget: number
  /** The extra monthly loan repayment aimed for after ETFs. */
  extraLoanTarget: number
  /** The plan the trackers and projections use. */
  trackingPlan: Plan
  /** The emergency reserve's target, in months of Emergency-plan spending (D19). */
  reserveMonths: number
  /** The highest purchase price the funding check accepts (D20). */
  maxPrice: number
}

/**
 * The Purchase sheet's inputs. A blank is null: the funding check says "Check
 * inputs" when any of price, rate, term, limit, gift, savings or cash to keep is
 * blank, as the workbook does.
 */
export interface PurchaseInputs {
  price: number | null
  /** Annual interest rate as a fraction: 0.0589 is 5.89%. */
  rate: number | null
  termYears: number | null
  loanLimit: number | null
  costs: {
    legal: number | null
    inspections: number | null
    moving: number | null
    transferDuty: number | null
    lenderCharges: number | null
    registration: number | null
    adjustments: number | null
  }
  gift: number | null
  savings: number | null
  cashToKeep: number | null
}

/**
 * What actually happened at settlement (step 11; D6, D18, D78), typed in once
 * it has: from then on the loan, its repayment and the reserve's opening
 * balance are these, not the Purchase sheet's estimates.
 */
export interface Settlement {
  /** The settlement day, YYYY-MM-DD. */
  date: string
  /** The loan's balance at settlement. */
  loan: number
  /** The cash kept at settlement: the emergency reserve's opening balance. */
  cashKept: number
  /** The loan's annual interest rate, as a fraction: 0.0589 is 5.89%. */
  rate: number
  /** The monthly repayment, as the bank sets it. */
  repayment: number
}

/**
 * One entry in the emergency reserve's ledger (workbook Reserve rows 21 to 32;
 * step 10, D75). Usually only one of cash in and cash out is set.
 */
export interface ReserveMovement {
  id: string
  /**
   * When: a day (YYYY-MM-DD) or a whole month (YYYY-MM), as the workbook's
   * "Date or period" column holds either. Empty only for a workbook entry the
   * reader couldn't date; the import gives it tracking start's month.
   */
  date: string
  /** What it was ("Top-up", "Car repair"); may be empty. */
  what: string
  cashIn: number
  /** A withdrawal, as a positive number. */
  cashOut: number
}

/** The money order's planned transfers for a month (Actuals B38 to B40, from Periods): the tracking plan's. */
export interface PlannedTransfers {
  reserveTopUp: number
  etf: number
  extraRepayment: number
}

/** A budget line's plan in one month (budget vs actual, step 8): its name, group and owner kept with it. */
export interface PlannedLine {
  name: string
  group: Group
  owner: Owner
  /** What's planned this month (D67: a quarterly or annual bill in full in its due months). */
  amount: number
}

/** An income's plan in one month: its monthly average. */
export interface PlannedPay {
  owner: Owner
  amount: number
}

/**
 * What a month is compared with in budget vs actual (step 8): the tracking
 * plan's figures for that month. A month marked complete keeps these as they
 * were (D68), so a later change to the budget doesn't rewrite it.
 */
export interface MonthPlan {
  plan: Plan
  /** Each income's plan, by its ID. */
  pay: Record<string, PlannedPay>
  /** The planned loan repayment (Purchase B11, or the settlement's): the household's (D40). 0 up to and including settlement's month: the first repayment is the month after (D82, D88, planFor). */
  mortgage: number
  /** Each budget line's plan, by its ID, in the budget's order. */
  lines: Record<string, PlannedLine>
  /**
   * The money order's planned transfers (step 10, D76). A month marked
   * complete before step 10 kept none: it's compared with the budget's
   * transfers as they are now (src/data/actuals.ts, planFor). A month before
   * settlement's month plans none (D83), and the settlement's month no extra
   * repayment (D88, planFor).
   */
  transfers?: PlannedTransfers
}

/** Everything the engine works from. */
export interface BudgetInputs {
  people: Person[]
  incomes: Income[]
  lines: BudgetLine[]
  settings: Settings
  purchase: PurchaseInputs
  reserve: ReserveMovement[]
  /** Set once settlement has happened (step 11, D18); missing or null before. */
  settlement?: Settlement | null
  /** The Redraw sheet's inputs (step 12); missing is all blank. */
  loanWhatIf?: LoanWhatIf
  /** The Rates and Levies sheets' inputs (step 13); missing is all blank. */
  whatIfs?: WhatIfs
  /** The NetWorth sheet's inputs (step 14); missing is none. */
  netWorth?: NetWorthInputs
  /** The Investing sheet's return and monthly amount (step 15); missing is both blank. Its opening ETF value is the settlement row's ETFs (D94). */
  investing?: InvestingInputs
}

/**
 * The Investing sheet's own inputs (B6 and B7; step 15). Each may be blank
 * (null), which counts as 0, as the workbook's cells do. The opening ETF
 * value (B5) is kept once, as the settlement row's ETFs (D94).
 */
export interface InvestingInputs {
  /** The return after tax and fees, a year, as a fraction (0.0625 is 6.25%): −0.99 to 1, as the workbook allows. */
  annualReturn: number | null
  /** The monthly amount to compare with (the workbook's "Monthly contribution"), from 0. */
  monthly: number | null
}

/** Both blank. */
export const NO_INVESTING: InvestingInputs = { annualReturn: null, monthly: null }

/**
 * A person's super settings (step 15b, D105): what their projection works
 * from. Each may be blank (null): a blank amount or rate counts as 0, as
 * Investing's boxes do (D103); without a month of birth or a retirement age
 * there's no projection. Rates are fractions (0.12 is 12%).
 */
export interface SuperSettings {
  /** The month of birth, YYYY-MM. */
  born: string | null
  /** The age the projection runs to, in whole years. */
  retireAge: number | null
  /** Salary before tax, a year, without super: what the employer's rate is paid on. */
  salary: number | null
  /** The employer's contributions as a share of salary (the super guarantee is 12% since 1 July 2025). */
  employerRate: number | null
  /** Salary sacrifice, a year: before-tax pay put into super, taxed 15% in the fund as the employer's is. */
  salarySacrifice: number | null
  /** Your own contributions from after-tax pay, a year: not taxed again going in. */
  afterTax: number | null
  /** Fixed fees and insurance premiums taken from the balance, a year. */
  fees: number | null
  /** The return after investment fees and tax, a year: −0.99 to 1. */
  annualReturn: number | null
  /** How much the salary rises each year: −0.2 to 0.2. */
  salaryGrowth: number | null
}

/** The retirement age a person's settings start with (D105): the Age Pension age. */
export const SUPER_RETIRE_AGE = 67
/** The employer rate a person's settings start with (D105): the super guarantee since 1 July 2025. */
export const SUPER_GUARANTEE = 0.12
/** The inflation the household's super settings start with (D107): the middle of the Reserve Bank's 2–3% target. */
export const SUPER_INFLATION = 0.025
/** The tax the fund takes from concessional (before-tax) contributions: the employer's and salary sacrifice. */
export const CONTRIBUTIONS_TAX = 0.15

/** A person's settings before any is typed: retirement age and employer rate filled in, the rest blank (D105). */
export const NEW_SUPER_SETTINGS: SuperSettings = {
  born: null,
  retireAge: SUPER_RETIRE_AGE,
  salary: null,
  employerRate: SUPER_GUARANTEE,
  salarySacrifice: null,
  afterTax: null,
  fees: null,
  annualReturn: null,
  salaryGrowth: null,
}

/** A person's super balance on a date, from the fund's statement or app (step 15b, D104). */
export interface SuperBalance {
  id: string
  /** The person's ID. */
  person: string
  /** YYYY-MM-DD. */
  date: string
  amount: number
}

/** A month-end row's six balances, in the NetWorth sheet's column order (B to G). */
export const BALANCE_KEYS = ['property', 'loan', 'cash', 'etfs', 'super', 'otherDebts'] as const
export type BalanceKey = (typeof BALANCE_KEYS)[number]

/**
 * A row's balances (NetWorth B to G; step 14, D94, D95). Each may be blank
 * (null), as the sheet's cells may; 0 is a balance of nothing, which counts.
 * The loan and other debts are what's owed, as positive figures.
 */
export type Balances = Record<BalanceKey, number | null>

/** One month-end's balances (NetWorth rows 6 to 17): the month, YYYY-MM. */
export interface MonthEnd extends Balances {
  id: string
  month: string
}

/**
 * The settlement row's own boxes (NetWorth E5, F5, G5): the ETFs held at
 * settlement (the workbook's Investing B5, its opening ETF value, kept once
 * here: D94), super and other debts. The rest of the row is the loan in use's.
 */
export interface SettlementBalances {
  etfs: number | null
  super: number | null
  otherDebts: number | null
}

/** The NetWorth sheet's inputs (step 14). */
export interface NetWorthInputs {
  settlement: SettlementBalances
  /** Any order; one a month. */
  monthEnds: MonthEnd[]
}

/** None: the settlement's boxes blank and no month-ends. */
export const NO_NET_WORTH: NetWorthInputs = { settlement: { etfs: null, super: null, otherDebts: null }, monthEnds: [] }

/** The rate changes typed in (Rates A5 to A7 and A9 to A12; A8, no change, is fixed). */
export const RATE_ROWS = 7
/** The cash-kept amounts (Rates A17 to A21). */
export const CASH_ROWS = 5
/** The levy amounts (Levies A11 to A16). */
export const LEVY_ROWS = 6

/**
 * The Rates and Levies sheets' inputs (step 13; log §27). Every box may be
 * blank (null). The tables' rows are kept in the workbook's order.
 */
export interface WhatIfs {
  /** Rate changes, as fractions of the rate: 0.01 is one percentage point; −0.5 to 0.5, as the workbook allows. Exactly RATE_ROWS. */
  rateChanges: (number | null)[]
  /** Cash kept at settlement, from 0. Exactly CASH_ROWS. */
  cashKept: (number | null)[]
  levy: LevyWhatIf
}

/** The Levies sheet's inputs (B4 to B6 and A11 to A16), with the line saved into each month. */
export interface LevyWhatIf {
  /** Saved for levies so far (B4). */
  saved: number | null
  /** The month the first instalment is due, YYYY-MM (the workbook's B5 counts months to it). */
  dueMonth: string | null
  /** How many monthly instalments, 1 to 120 (B6). */
  instalments: number | null
  /** The budget line the levy savings go into each month (the workbook's Spending row 33); null if none. */
  line: string | null
  /** The levy amounts to try. Exactly LEVY_ROWS. */
  amounts: (number | null)[]
}

/** Every box blank. */
export const NO_WHAT_IFS: WhatIfs = {
  rateChanges: Array<null>(RATE_ROWS).fill(null),
  cashKept: Array<null>(CASH_ROWS).fill(null),
  levy: { saved: null, dueMonth: null, instalments: null, line: null, amounts: Array<null>(LEVY_ROWS).fill(null) },
}

/**
 * The Redraw sheet's inputs (workbook Redraw B5 to B15; step 12, D84–D87):
 * a what-if on the loan in use, with extra repayments and one redraw. Every
 * one may be blank (null), as in the workbook: a blank amount counts as 0,
 * a blank override as "from the loan". Months are counted from the
 * schedule's first month (month 1 is the first repayment); the screens show
 * them as dates once settled (D84).
 */
export interface LoanWhatIf {
  /** A later balance to start from (B5, "Current loan override"); null starts from the loan in use. */
  laterBalance: number | null
  /** The month (YYYY-MM) the later balance is as at; once settled, the schedule starts the month after it (D84). Null: at settlement. */
  laterBalanceAsAt: string | null
  /** The redraw available at the start (B7). */
  redrawAvailable: number | null
  /** The months left to pay (B15, "Term override in months"); null works it out. */
  monthsLeft: number | null
  /** The lender's minimum repayment (B9, "Required payment override"); null works it out. */
  lenderMinimum: number | null
  /** An extra repayment each month (B11, "Simulated extra per month"). */
  extraPerMonth: number | null
  /** The month of the one redraw (B12), counted from month 1. */
  redrawMonth: number | null
  /** The redraw asked for (B13), capped at what's available that month. */
  redrawAmount: number | null
  /** The month to look at the debt and redraw left (B14), counted from month 1. */
  inspectMonth: number | null
}

/** A what-if with every box blank: the Redraw sheet as the template has it. */
export const NO_LOAN_WHAT_IF: LoanWhatIf = {
  laterBalance: null,
  laterBalanceAsAt: null,
  redrawAvailable: null,
  monthsLeft: null,
  lenderMinimum: null,
  extraPerMonth: null,
  redrawMonth: null,
  redrawAmount: null,
  inspectMonth: null,
}
