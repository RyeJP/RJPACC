// budget.json: making a new one, reading one back (checked), turning it into
// the engine's inputs, and changing records with their last-changed times kept
// (design §6, D13).
import { addMonth } from '../engine/loan'
import { ledgerOrder } from '../engine/reserve'
import {
  CASH_ROWS,
  FREQUENCIES,
  GROUPS,
  BALANCE_KEYS,
  LEVY_ROWS,
  NO_INVESTING,
  NO_LOAN_WHAT_IF,
  NO_NET_WORTH,
  NO_WHAT_IFS,
  PLANS,
  RATE_ROWS,
  SHARED,
  SUPER_INFLATION,
  type BudgetInputs,
  type InvestingInputs,
  type LoanWhatIf,
  type MonthEnd,
  type NetWorthInputs,
  type PayFrequency,
  type PurchaseInputs,
  type ReserveMovement,
  type Settlement,
  type SettlementBalances,
  type SuperSettings,
  type WhatIfs,
} from '../engine/types'
import { ledgerDate, RILEY } from '../workbook/budget-inputs'
import { bool, date, dateOrNull, each, entries, FileProblem, format, isDate, isMonth, list, num, numOrNull, obj, oneOf, parseWith, stamps, str, uniqueIds, whole, type Obj, type Parsed } from './check'
import { normalWords } from './rules'
import { localDate } from './today'
import {
  ACCOUNT_KINDS,
  FORMAT,
  LISTS,
  LOAN_KINDS,
  RULE_KINDS,
  THEMES,
  type Account,
  type BudgetFile,
  type ClosedMonth,
  type ListKey,
  type Removed,
  type Rule,
  type StoredInvesting,
  type StoredLine,
  type StoredLoan,
  type StoredMonthEnd,
  type StoredMovement,
  type StoredNetWorth,
  type StoredOffset,
  type StoredOffsetBalance,
  type StoredSettings,
  type StoredSettlement,
  type StoredSuper,
  type StoredSuperBalance,
  type StoredSuperPerson,
  type StoredWhatIfs,
} from './types'

export const BUDGET_FILE = 'budget.json'

const PAY_FREQUENCIES = ['weekly', 'fortnightly', 'monthly'] as const satisfies readonly PayFrequency[]

/**
 * Riley's record. Every record is written ID and time first, as a file read
 * back has them (parseBudget), so the text doesn't change on the next save.
 */
const riley = (now: string) => ({ id: RILEY.id, changed: now, name: RILEY.name })

/** A new permanent ID for a record (D13). */
export function newId(): string {
  return crypto.randomUUID()
}

/** The app's own settings, as a new budget starts (tracking from 1 January 2027, D28; backups every 30 days, D25; a redraw, as the workbook's, D115). */
function appSettings(today: string) {
  return { trackingStart: '2027-01-01', backupDays: 30, theme: 'system' as const, lastBackup: null, firstRun: today, loanKind: 'redraw' as const }
}

/** The offset's what-if as budget.json keeps it (step 17): ID and time first, then the box. */
export function storedOffset(addEachMonth: number | null, now: string, id = 'offset'): StoredOffset {
  return { id, changed: now, addEachMonth }
}

const NO_PURCHASE: PurchaseInputs = {
  price: null,
  rate: null,
  termYears: null,
  loanLimit: null,
  costs: { legal: null, inspections: null, moving: null, transferDuty: null, lenderCharges: null, registration: null, adjustments: null },
  gift: null,
  savings: null,
  cashToKeep: null,
}

/**
 * The budget RJPACC starts with on its first run: Riley, no lines, settings at
 * zero. Step 4's import fills it from the workbook; step 5's screens edit it.
 * `today` (YYYY-MM-DD) starts the backup count (D45); `now` stamps the records.
 */
export function emptyBudget(today: string, now: string): BudgetFile {
  return {
    format: FORMAT,
    people: [riley(now)],
    incomes: [],
    lines: [],
    accounts: [],
    settings: {
      id: 'settings',
      changed: now,
      cashBuffer: 0,
      etfTarget: 0,
      extraLoanTarget: 0,
      trackingPlan: 'normal',
      reserveMonths: 0,
      maxPrice: 0,
      ...appSettings(today),
    },
    purchase: { id: 'purchase', changed: now, ...structuredClone(NO_PURCHASE), settlement: null },
    loan: storedLoan(NO_LOAN_WHAT_IF, now, false),
    whatIfs: storedWhatIfs(NO_WHAT_IFS, now, false),
    reserve: [],
    rules: [],
    months: [],
    netWorth: storedNetWorth(NO_NET_WORTH.settlement, now, false),
    monthEnds: [],
    investing: storedInvesting(NO_INVESTING, now, false),
    super: storedSuper(SUPER_INFLATION, now),
    superPeople: [],
    superBalances: [],
    offset: storedOffset(null, now),
    offsetBalances: [],
    removed: [],
  }
}

/** The household's super setting as budget.json keeps it: ID and time first, then inflation. */
export function storedSuper(inflation: number | null, now: string, id = 'super'): StoredSuper {
  return { id, changed: now, inflation }
}

/**
 * What each super box may hold (step 15b, D110), but the month of birth: from
 * `min` to `max`, whole years for the retirement age. Rates are fractions.
 */
export const SUPER_RANGES: Record<Exclude<keyof SuperSettings, 'born'>, { min: number; max: number }> = {
  retireAge: { min: 50, max: 80 },
  salary: { min: 0, max: 100_000_000 },
  employerRate: { min: 0, max: 1 },
  salarySacrifice: { min: 0, max: 100_000_000 },
  afterTax: { min: 0, max: 100_000_000 },
  fees: { min: 0, max: 100_000_000 },
  annualReturn: { min: -0.99, max: 1 },
  salaryGrowth: { min: -0.2, max: 0.2 },
}

/** What inflation may be (D110): −10% to 20% a year. */
export const INFLATION_RANGE = { min: -0.1, max: 0.2 }

/** The super settings' boxes, in the order budget.json and the page have them. */
export const SUPER_SETTING_KEYS = ['born', 'retireAge', 'salary', 'employerRate', 'salarySacrifice', 'afterTax', 'fees', 'annualReturn', 'salaryGrowth'] as const satisfies readonly (keyof SuperSettings)[]

/** A person's super settings record as budget.json keeps it: ID and time first, the person, then the boxes in order. */
export function storedSuperPerson(person: string, s: SuperSettings, id: string, now: string): StoredSuperPerson {
  const { born, retireAge, salary, employerRate, salarySacrifice, afterTax, fees, annualReturn, salaryGrowth } = s
  return { id, changed: now, person, born, retireAge, salary, employerRate, salarySacrifice, afterTax, fees, annualReturn, salaryGrowth }
}

/** The Investing sheet's return and monthly amount as budget.json keeps them: ID and time first, then the boxes, then whether the page has offered the workbook's. */
export function storedInvesting(i: InvestingInputs, now: string, offered: boolean, id = 'investing'): StoredInvesting {
  return { id, changed: now, annualReturn: i.annualReturn, monthly: i.monthly, offered }
}

/** The Investing sheet's return and monthly amount as the engine takes them, without the stamps or the offer. */
export function investingOf(b: BudgetFile): InvestingInputs {
  return { annualReturn: b.investing.annualReturn, monthly: b.investing.monthly }
}

/** Whether both of Investing's boxes are blank. */
export function investingBlank(i: InvestingInputs): boolean {
  return i.annualReturn === null && i.monthly === null
}

/** The settlement row's net worth boxes as budget.json keeps them: ID and time first, then the boxes, then whether the page has offered the workbook's. */
export function storedNetWorth(s: SettlementBalances, now: string, offered: boolean, id = 'netWorth'): StoredNetWorth {
  return { id, changed: now, etfs: s.etfs, super: s.super, otherDebts: s.otherDebts, offered }
}

/** A month-end as budget.json keeps it: ID and time first, the month, then the balances in the sheet's order. */
export function storedMonthEnd(m: Omit<MonthEnd, 'id'>, id: string, now: string): StoredMonthEnd {
  return { id, changed: now, month: m.month, property: m.property, loan: m.loan, cash: m.cash, etfs: m.etfs, super: m.super, otherDebts: m.otherDebts }
}

/** The NetWorth sheet's inputs as the engine takes them, without the stamps or the offer. */
export function netWorthOf(b: BudgetFile): NetWorthInputs {
  const { etfs, super: sup, otherDebts } = b.netWorth
  return {
    settlement: { etfs, super: sup, otherDebts },
    monthEnds: b.monthEnds.map(({ id, month, property, loan, cash, etfs: e, super: s, otherDebts: d }) => ({ id, month, property, loan, cash, etfs: e, super: s, otherDebts: d })),
  }
}

/** Whether net worth holds nothing: no month-ends, and the settlement's boxes blank. */
export function netWorthBlank(n: NetWorthInputs): boolean {
  return n.monthEnds.length === 0 && Object.values(n.settlement).every((v) => v === null)
}

/** The rate and levy what-ifs as budget.json keeps them: ID and time first, then the boxes, then whether the page has offered the workbook's. */
export function storedWhatIfs(w: WhatIfs, now: string, offered: boolean, id = 'whatIfs'): StoredWhatIfs {
  const { saved, dueMonth, instalments, line, amounts } = w.levy
  return { id, changed: now, rateChanges: [...w.rateChanges], cashKept: [...w.cashKept], levy: { saved, dueMonth, instalments, line, amounts: [...amounts] }, offered }
}

/** The rate and levy what-ifs as the engine takes them, without their stamps or the offer. */
export function whatIfsOf(b: BudgetFile): WhatIfs {
  const { rateChanges, cashKept, levy } = b.whatIfs
  return { rateChanges, cashKept, levy }
}

/** Whether every what-if box is blank. */
export function whatIfsBlank(w: WhatIfs): boolean {
  const { amounts, ...levy } = w.levy
  return [...w.rateChanges, ...w.cashKept, ...amounts, ...Object.values(levy)].every((v) => v === null)
}

/** The levy's due month from the workbook's count of months until due, counted from this month (Levies B5). */
export function dueMonthFrom(monthsUntilDue: number | null, today: string): string | null {
  return monthsUntilDue === null ? null : addMonth(today.slice(0, 7), monthsUntilDue)
}

/**
 * A workbook's reserve entry the reader couldn't date (D75) comes in at
 * tracking start's month; the others as they are.
 */
const dated = (r: ReserveMovement, trackingStart: string): ReserveMovement => (r.date === '' ? { ...r, date: trackingStart.slice(0, 7) } : r)

/** The loan's what-if as budget.json keeps it: ID and time first, then the Redraw sheet's boxes, then whether the page has offered the workbook's. */
export function storedLoan(w: LoanWhatIf, now: string, offered: boolean, id = 'loan'): StoredLoan {
  const { laterBalance, laterBalanceAsAt, redrawAvailable, monthsLeft, lenderMinimum, extraPerMonth, redrawMonth, redrawAmount, inspectMonth } = w
  return { id, changed: now, laterBalance, laterBalanceAsAt, redrawAvailable, monthsLeft, lenderMinimum, extraPerMonth, redrawMonth, redrawAmount, inspectMonth, offered }
}

/** The loan's what-if as the engine takes it, without its stamps or the offer. */
export function loanWhatIfOf(b: BudgetFile): LoanWhatIf {
  const { id: _, changed: __, offered: ___, ...w } = b.loan
  return w
}

/** A budget file holding the engine's inputs as they are (step 4's import builds on it). */
export function fromInputs(inputs: BudgetInputs, today: string, now: string): BudgetFile {
  const stamp = <T extends { id: string }>({ id, ...rest }: T) => ({ id, changed: now, ...structuredClone(rest) })
  const app = appSettings(today)
  return {
    format: FORMAT,
    people: inputs.people.map(stamp),
    incomes: inputs.incomes.map(stamp),
    lines: inputs.lines.map((l) => ({ ...stamp(l), firstDue: null })),
    accounts: [],
    settings: { id: 'settings', changed: now, ...structuredClone(inputs.settings), ...app },
    purchase: { id: 'purchase', changed: now, ...structuredClone(inputs.purchase), settlement: inputs.settlement ? { ...inputs.settlement, showPage: false } : null },
    loan: storedLoan(inputs.loanWhatIf ?? NO_LOAN_WHAT_IF, now, false),
    whatIfs: storedWhatIfs(inputs.whatIfs ?? NO_WHAT_IFS, now, false),
    reserve: inputs.reserve.map((r) => stamp(dated(r, app.trackingStart))),
    rules: [],
    months: [],
    netWorth: storedNetWorth((inputs.netWorth ?? NO_NET_WORTH).settlement, now, false),
    monthEnds: (inputs.netWorth ?? NO_NET_WORTH).monthEnds.map((m) => storedMonthEnd(m, m.id, now)),
    investing: storedInvesting(inputs.investing ?? NO_INVESTING, now, false),
    super: storedSuper(SUPER_INFLATION, now),
    superPeople: [],
    superBalances: [],
    offset: storedOffset(null, now),
    offsetBalances: [],
    removed: [],
  }
}

/** Where an import keeps the budget it replaces, so it can be put back (D50). */
export const BEFORE_IMPORT_FILE = 'budget.before-import.json'

/**
 * Nothing an import would replace holds anything yet: no lines, income,
 * reserve entries or month-ends, and the plan settings, purchase, what-ifs,
 * the settlement's net worth boxes and Investing's as a new budget has them, with no
 * settlement. Anything else is kept as budget.before-import.json first (D50).
 */
export function isEmpty(b: BudgetFile): boolean {
  const { cashBuffer, etfTarget, extraLoanTarget, trackingPlan, reserveMonths, maxPrice } = b.settings
  const { costs, id: _, changed: __, settlement, ...purchase } = b.purchase
  return (
    settlement === null &&
    b.lines.length === 0 &&
    b.incomes.length === 0 &&
    b.reserve.length === 0 &&
    cashBuffer === 0 &&
    etfTarget === 0 &&
    extraLoanTarget === 0 &&
    trackingPlan === 'normal' &&
    reserveMonths === 0 &&
    maxPrice === 0 &&
    [...Object.values(purchase), ...Object.values(costs), ...Object.values(loanWhatIfOf(b))].every((v) => v === null) &&
    whatIfsBlank(whatIfsOf(b)) &&
    netWorthBlank(netWorthOf(b)) &&
    investingBlank(investingOf(b))
  )
}

/** What importInto needs from a workbook (src/workbook/import.ts). */
export interface Imported {
  inputs: BudgetInputs
  /** First due months by the reader's line IDs ("Spending!14"). */
  firstDue: Record<string, number>
  /** Levies B5, the months until the levy's due; none (or missing) leaves the due month blank. */
  levyMonthsUntilDue?: number | null
}

/**
 * Puts a workbook's budget into the file (D50). Replaced: Shared and Riley's
 * incomes and lines, the six plan settings, the purchase's estimates, the
 * reserve ledger and the loan's what-if (the Redraw sheet, step 12: once
 * brought in, the Loan page doesn't offer it again). Kept: the people, a partner's own incomes and lines, the
 * accounts, the settlement (it's Riley's, not the workbook's: D80), and the
 * app's own settings (theme, backup dates, first run, tracking start, reminder
 * days). Every record brought in gets `now`.
 *
 * IDs: a line brought in keeps the ID of the line it replaces with the same
 * group and name, and Riley's income keeps its ID, so whatever points at them
 * (sorted transactions and rules, from step 6) stays linked. Anything else
 * gets a new permanent ID. The workbook's lines come first, in its order;
 * a partner's own follow.
 *
 * The lines, income and reserve entries it replaces without keeping their ID
 * go on the removed list (D52), as removing them by hand would; so do the
 * sorting rules for those lines (D65). The other rules stay.
 *
 * The rate and levy what-ifs come in too (step 13), replacing what's there:
 * the levy line is the line brought in from the workbook's levy row, and the
 * due month is the workbook's months until due counted from `today`'s month
 * (YYYY-MM-DD; by default, `now`'s day on this PC's calendar, not UTC's).
 *
 * So does the NetWorth sheet (step 14, D98): its month-ends replace the ones
 * there (each onto the removed list), and its settlement boxes the page's;
 * once brought in, the Net worth page doesn't offer it again.
 *
 * And Investing's return and monthly amount (step 15), the same way; its
 * opening ETF value is the settlement row's ETFs, with NetWorth's (D94).
 *
 * Super (step 15b) isn't in the workbook: its settings and balances are kept
 * as they are (D110). Nor is the offset (step 17): the loan's kind, the
 * offset's what-if and its balances are kept too (D120).
 */
export function importInto(b: BudgetFile, imp: Imported, now: string, today = localDate(new Date(now))): BudgetFile {
  const replaced = (owner: string) => owner === SHARED || owner === RILEY.id
  const reuse = <T extends { id: string }>(old: T[], same: (o: T) => boolean): string => {
    const match = old.find(same)
    if (!match) return newId()
    old.splice(old.indexOf(match), 1)
    return match.id
  }
  const oldLines = b.lines.filter((l) => replaced(l.owner))
  const oldIncomes = b.incomes.filter((i) => replaced(i.owner))
  // ID and time first, as a file read back has them, so a save after the next opening doesn't reorder it.
  const stamped = <T extends { id: string }>({ id: _, ...rest }: T, id: string) => ({ id, changed: now, ...structuredClone(rest) })
  const people = b.people.some((p) => p.id === RILEY.id) ? b.people : [riley(now), ...b.people]
  // Worked out before the removed list: reuse() takes each kept record out of oldIncomes and oldLines.
  const incomes = [
    ...imp.inputs.incomes.map((i) => stamped(i, reuse(oldIncomes, (o) => o.owner === i.owner))),
    ...b.incomes.filter((i) => !replaced(i.owner)),
  ]
  const lines = [
    ...imp.inputs.lines.map((l) => ({ ...stamped(l, reuse(oldLines, (o) => o.group === l.group && o.name === l.name)), firstDue: imp.firstDue[l.id] ?? null })),
    ...b.lines.filter((l) => !replaced(l.owner)),
  ]
  const gone = (list: ListKey, records: { id: string }[]): Removed[] => records.map(({ id }) => ({ id, list, changed: now }))
  const goneRules = rulesFor(b, oldLines.map((l) => l.id))
  // The workbook's lines are first in `lines`, in the reader's order: its levy row's line by the same place.
  const w = imp.inputs.whatIfs ?? NO_WHAT_IFS
  const levyAt = imp.inputs.lines.findIndex((l) => l.id === w.levy.line)
  const whatIfs: WhatIfs = {
    ...w,
    levy: { ...w.levy, line: levyAt === -1 ? null : lines[levyAt].id, dueMonth: dueMonthFrom(imp.levyMonthsUntilDue ?? null, today) },
  }
  const netWorth = imp.inputs.netWorth ?? NO_NET_WORTH
  return {
    ...b,
    people,
    incomes,
    lines,
    settings: { ...b.settings, ...structuredClone(imp.inputs.settings), changed: now },
    purchase: { id: b.purchase.id, changed: now, ...structuredClone(imp.inputs.purchase), settlement: structuredClone(b.purchase.settlement) },
    loan: storedLoan(imp.inputs.loanWhatIf ?? NO_LOAN_WHAT_IF, now, true, b.loan.id),
    whatIfs: storedWhatIfs(whatIfs, now, true, b.whatIfs.id),
    reserve: imp.inputs.reserve.map((r) => stamped(dated(r, b.settings.trackingStart), newId())),
    rules: b.rules.filter((r) => !goneRules.includes(r)),
    netWorth: storedNetWorth(netWorth.settlement, now, true, b.netWorth.id),
    monthEnds: netWorth.monthEnds.map((m) => storedMonthEnd(m, newId(), now)),
    investing: storedInvesting(imp.inputs.investing ?? NO_INVESTING, now, true, b.investing.id),
    removed: [
      ...b.removed,
      ...gone('incomes', oldIncomes),
      ...gone('lines', oldLines),
      ...gone('reserve', b.reserve),
      ...gone('rules', goneRules),
      ...gone('monthEnds', b.monthEnds),
    ],
  }
}

/** The sorting rules that sort to any of these lines. */
export function rulesFor(b: BudgetFile, lines: string[]): Rule[] {
  return b.rules.filter((r) => r.line !== null && lines.includes(r.line))
}

/**
 * Removes a budget line, and the sorting rules that sort to it (D65), each on
 * the removed list. App sends the line's transactions back to Not sorted first
 * (unsortLine), as removing a line has done since step 6. If it's the line
 * saving for levies (step 13), the levy what-if has none after.
 */
export function removeLine(b: BudgetFile, id: string, now: string): BudgetFile {
  const withoutLine = removeRecord(b, 'lines', id, now)
  const going = rulesFor(b, [id])
  const whatIfs = b.whatIfs.levy.line === id ? { ...b.whatIfs, levy: { ...b.whatIfs.levy, line: null }, changed: now } : b.whatIfs
  return {
    ...withoutLine,
    whatIfs,
    rules: b.rules.filter((r) => !going.includes(r)),
    removed: [...withoutLine.removed, ...going.map((r) => ({ id: r.id, list: 'rules' as const, changed: now }))],
  }
}

/** What the engine works from (src/engine), taken from the file: its fields without the IDs' stamps or the app's own settings. */
export function toInputs(b: BudgetFile): BudgetInputs {
  const { cashBuffer, etfTarget, extraLoanTarget, trackingPlan, reserveMonths, maxPrice } = b.settings
  return {
    people: b.people.map(({ id, name }) => ({ id, name })),
    incomes: b.incomes.map(({ id, owner, frequency, amount }) => ({ id, owner, frequency, amount })),
    lines: b.lines.map(({ id, name, group, owner, frequency, normal, frugal, emergency }) => ({ id, name, group, owner, frequency, normal, frugal, emergency })),
    settings: { cashBuffer, etfTarget, extraLoanTarget, trackingPlan, reserveMonths, maxPrice },
    purchase: { price: b.purchase.price, rate: b.purchase.rate, termYears: b.purchase.termYears, loanLimit: b.purchase.loanLimit, costs: { ...b.purchase.costs }, gift: b.purchase.gift, savings: b.purchase.savings, cashToKeep: b.purchase.cashToKeep },
    // In date order (D75), as the ledger is shown: the running balance follows it.
    reserve: ledgerOrder(b.reserve).map(({ id, date, what, cashIn, cashOut }) => ({ id, date, what, cashIn, cashOut })),
    settlement: settlementOf(b),
    loanWhatIf: loanWhatIfOf(b),
    whatIfs: whatIfsOf(b),
    netWorth: netWorthOf(b),
    investing: investingOf(b),
  }
}

/** The settlement as the engine takes it, without whether the page is shown; null before settlement. */
export function settlementOf(b: BudgetFile): Settlement | null {
  const s = b.purchase.settlement
  return s ? { date: s.date, loan: s.loan, cashKept: s.cashKept, rate: s.rate, repayment: s.repayment } : null
}

/** The file's text: JSON, two-space indents, so it's readable in Notepad. */
export function serialize(b: BudgetFile): string {
  return JSON.stringify(b, null, 2) + '\n'
}

/** Reads budget.json's text, checking every field; says what's wrong if it isn't right. */
export function parseBudget(text: string): Parsed<BudgetFile> {
  return parseWith(text, BUDGET_FILE, readBudget)
}

function readBudget(o: Obj): BudgetFile {
  const w = BUDGET_FILE
  format(o, w, FORMAT)

  const people = each(o, 'people', w, (p, at) => {
    const person = { ...stamps(p, at), name: str(p, 'name', at) }
    if (person.id === SHARED) throw new FileProblem(`${at} › id can't be "${SHARED}": that means a cost both people share`)
    return person
  })
  uniqueIds(people, `${w} › people`)
  if (people.length === 0) throw new FileProblem(`${w} › people is empty: there's always at least Riley`)
  const owners = new Set([SHARED, ...people.map((p) => p.id)])
  const owner = (r: Obj, at: string) => {
    const v = str(r, 'owner', at)
    if (!owners.has(v)) throw new FileProblem(`${at} › owner isn't "${SHARED}" or one of the people`)
    return v
  }

  const incomes = each(o, 'incomes', w, (r, at) => ({
    ...stamps(r, at),
    owner: owner(r, at),
    frequency: oneOf(r, 'frequency', at, PAY_FREQUENCIES),
    amount: num(r, 'amount', at),
  }))
  uniqueIds(incomes, `${w} › incomes`)

  const lines = each(o, 'lines', w, (r, at): StoredLine => ({
    ...stamps(r, at),
    name: str(r, 'name', at),
    group: oneOf(r, 'group', at, GROUPS),
    owner: owner(r, at),
    frequency: oneOf(r, 'frequency', at, FREQUENCIES),
    normal: num(r, 'normal', at),
    frugal: numOrNull(r, 'frugal', at),
    emergency: numOrNull(r, 'emergency', at),
    firstDue: r.firstDue === null ? null : whole(r, 'firstDue', at, 1, 12),
  }))
  uniqueIds(lines, `${w} › lines`)

  const accounts = each(o, 'accounts', w, (r, at): Account => ({
    ...stamps(r, at),
    name: str(r, 'name', at),
    owner: owner(r, at),
    kind: oneOf(r, 'kind', at, ACCOUNT_KINDS),
    imported: bool(r, 'imported', at),
  }))
  uniqueIds(accounts, `${w} › accounts`)

  const s = obj(o.settings, `${w} › settings`)
  const sw = `${w} › settings`
  const settings: StoredSettings = {
    ...stamps(s, sw),
    cashBuffer: num(s, 'cashBuffer', sw),
    etfTarget: num(s, 'etfTarget', sw),
    extraLoanTarget: num(s, 'extraLoanTarget', sw),
    trackingPlan: oneOf(s, 'trackingPlan', sw, PLANS),
    reserveMonths: num(s, 'reserveMonths', sw),
    maxPrice: num(s, 'maxPrice', sw),
    trackingStart: date(s, 'trackingStart', sw),
    backupDays: whole(s, 'backupDays', sw, 1),
    theme: oneOf(s, 'theme', sw, THEMES),
    lastBackup: dateOrNull(s, 'lastBackup', sw),
    firstRun: date(s, 'firstRun', sw),
    // A file from before step 17 has none: a redraw, as the workbook's (D115).
    loanKind: s.loanKind === undefined ? 'redraw' : oneOf(s, 'loanKind', sw, LOAN_KINDS),
  }

  const p = obj(o.purchase, `${w} › purchase`)
  const pw = `${w} › purchase`
  const c = obj(p.costs, `${pw} › costs`)
  const cw = `${pw} › costs`
  const purchase = {
    ...stamps(p, pw),
    price: numOrNull(p, 'price', pw),
    rate: numOrNull(p, 'rate', pw),
    termYears: numOrNull(p, 'termYears', pw),
    loanLimit: numOrNull(p, 'loanLimit', pw),
    costs: {
      legal: numOrNull(c, 'legal', cw),
      inspections: numOrNull(c, 'inspections', cw),
      moving: numOrNull(c, 'moving', cw),
      transferDuty: numOrNull(c, 'transferDuty', cw),
      lenderCharges: numOrNull(c, 'lenderCharges', cw),
      registration: numOrNull(c, 'registration', cw),
      adjustments: numOrNull(c, 'adjustments', cw),
    },
    gift: numOrNull(p, 'gift', pw),
    savings: numOrNull(p, 'savings', pw),
    cashToKeep: numOrNull(p, 'cashToKeep', pw),
    // A file from before step 11 has none: settlement hasn't happened (D80).
    settlement: p.settlement === undefined || p.settlement === null ? null : readSettlement(obj(p.settlement, `${pw} › settlement`), `${pw} › settlement`),
  }

  // A file from before step 12 has no loan what-if: every box blank, not yet offered.
  const loan = o.loan === undefined ? storedLoan(NO_LOAN_WHAT_IF, purchase.changed, false) : readLoan(obj(o.loan, `${w} › loan`), `${w} › loan`)

  // A file from before step 13 has no rate or levy what-ifs: every box blank, not yet offered.
  const whatIfs =
    o.whatIfs === undefined ? storedWhatIfs(NO_WHAT_IFS, purchase.changed, false) : readWhatIfs(obj(o.whatIfs, `${w} › whatIfs`), `${w} › whatIfs`, lines)

  // An entry has a date, a day or a month, and what it was (D75). A file from
  // before step 10 has the workbook's label instead: read as the import reads
  // it, a label that's neither kept as what it was, at tracking start's month.
  const reserve = each(o, 'reserve', w, (r, at): StoredMovement => {
    const stamp = stamps(r, at)
    const money = { cashIn: num(r, 'cashIn', at), cashOut: num(r, 'cashOut', at) }
    if (r.date === undefined && typeof r.label === 'string') {
      const date = ledgerDate(r.label)
      return { ...stamp, date: date ?? settings.trackingStart.slice(0, 7), what: date === null ? r.label.trim() : '', ...money }
    }
    if (!isLedgerDate(r.date)) throw new FileProblem(`${at} › date should be a date (YYYY-MM-DD) or a month (YYYY-MM)`)
    return { ...stamp, date: r.date, what: str(r, 'what', at), ...money }
  })
  uniqueIds(reserve, `${w} › reserve`)

  // A file from before step 7 has no rules: none made yet.
  const rules =
    o.rules === undefined
      ? []
      : each(o, 'rules', w, (r, at): Rule => {
          const rule: Rule = {
            ...stamps(r, at),
            words: str(r, 'words', at),
            kind: oneOf(r, 'kind', at, RULE_KINDS),
            line: r.line === null ? null : str(r, 'line', at),
          }
          if (normalWords(rule.words) === '') throw new FileProblem(`${at} › words is empty`)
          if ((rule.kind === 'spending') !== (rule.line !== null)) throw new FileProblem(`${at} › line should be set for spending, and only for spending`)
          return rule
        })
  uniqueIds(rules, `${w} › rules`)
  const seen = new Set<string>()
  const lineIds = new Set(lines.map((l) => l.id))
  rules.forEach((r, i) => {
    const k = normalWords(r.words)
    if (seen.has(k)) throw new FileProblem(`${w} › rules[${i}] has the same words as an earlier rule`)
    seen.add(k)
    // RJPACC deletes a line's rules with it (D65), so a rule for a missing line means the file was changed by hand.
    if (r.line !== null && !lineIds.has(r.line)) throw new FileProblem(`${w} › rules[${i}] › line isn't one of the budget's lines`)
  })

  // A file from before step 8 has no months marked complete (D68). A closed month keeps
  // its lines' and incomes' owners as they were: a person since removed may own some,
  // so they're read as text, not checked against the people.
  const months =
    o.months === undefined
      ? []
      : each(o, 'months', w, (r, at): ClosedMonth => {
          const { id, changed } = stamps(r, at)
          if (!isMonth(r.month)) throw new FileProblem(`${at} › month should be a month (YYYY-MM)`)
          return {
            id,
            changed,
            month: r.month,
            plan: oneOf(r, 'plan', at, PLANS),
            pay: entries(r, 'pay', at, (p, pat) => ({ owner: str(p, 'owner', pat), amount: num(p, 'amount', pat) })),
            mortgage: num(r, 'mortgage', at),
            lines: entries(r, 'lines', at, (l, lat) => ({ name: str(l, 'name', lat), group: oneOf(l, 'group', lat, GROUPS), owner: str(l, 'owner', lat), amount: num(l, 'amount', lat) })),
            // Kept since step 10 (D76); one marked before has none.
            ...(r.transfers === undefined ? {} : { transfers: transfersOf(r, at) }),
          }
        })
  uniqueIds(months, `${w} › months`)
  months.forEach((m, i) => {
    if (months.findIndex((x) => x.month === m.month) < i) throw new FileProblem(`${w} › months[${i}] is a month already marked complete`)
  })

  // A file from before step 14 has no net worth: the settlement's boxes blank, not yet offered, and no month-ends.
  const netWorth =
    o.netWorth === undefined ? storedNetWorth(NO_NET_WORTH.settlement, purchase.changed, false) : readNetWorth(obj(o.netWorth, `${w} › netWorth`), `${w} › netWorth`)
  const monthEnds =
    o.monthEnds === undefined
      ? []
      : each(o, 'monthEnds', w, (r, at): StoredMonthEnd => {
          const { id, changed } = stamps(r, at)
          if (!isMonth(r.month)) throw new FileProblem(`${at} › month should be a month (YYYY-MM)`)
          const b = balances(r, at, BALANCE_KEYS)
          return storedMonthEnd({ month: r.month, property: b.property, loan: b.loan, cash: b.cash, etfs: b.etfs, super: b.super, otherDebts: b.otherDebts }, id, changed)
        })
  uniqueIds(monthEnds, `${w} › monthEnds`)
  monthEnds.forEach((m, i) => {
    if (monthEnds.findIndex((x) => x.month === m.month) < i) throw new FileProblem(`${w} › monthEnds[${i}] is a month that already has a row`)
  })

  // A file from before step 15 has no Investing boxes: both blank, not yet offered.
  const investing =
    o.investing === undefined ? storedInvesting(NO_INVESTING, purchase.changed, false) : readInvesting(obj(o.investing, `${w} › investing`), `${w} › investing`)

  // A file from before step 15b has no super: inflation at 2.5%, no one's settings (so the starting ones), no balances.
  const superSetting = o.super === undefined ? storedSuper(SUPER_INFLATION, purchase.changed) : readSuper(obj(o.super, `${w} › super`), `${w} › super`)
  const personOf = (r: Obj, at: string) => {
    const v = str(r, 'person', at)
    if (!people.some((p) => p.id === v)) throw new FileProblem(`${at} › person isn't one of the people`)
    return v
  }
  const superPeople = o.superPeople === undefined ? [] : each(o, 'superPeople', w, (r, at) => readSuperPerson(r, at, personOf(r, at)))
  uniqueIds(superPeople, `${w} › superPeople`)
  superPeople.forEach((s, i) => {
    if (superPeople.findIndex((x) => x.person === s.person) < i) throw new FileProblem(`${w} › superPeople[${i}] is a second record for the same person`)
  })
  const superBalances =
    o.superBalances === undefined
      ? []
      : each(o, 'superBalances', w, (r, at): StoredSuperBalance => {
          const amount = num(r, 'amount', at)
          if (amount < 0) throw new FileProblem(`${at} › amount can't be below zero`)
          return { ...stamps(r, at), person: personOf(r, at), date: date(r, 'date', at), amount }
        })
  uniqueIds(superBalances, `${w} › superBalances`)
  superBalances.forEach((s, i) => {
    if (superBalances.findIndex((x) => x.person === s.person && x.date === s.date) < i) throw new FileProblem(`${w} › superBalances[${i}] is a second balance for the same person on the same day`)
  })

  // A file from before step 17 has no offset: nothing added each month, no balances (D120).
  const offset = o.offset === undefined ? storedOffset(null, purchase.changed) : readOffset(obj(o.offset, `${w} › offset`), `${w} › offset`)
  const offsetBalances =
    o.offsetBalances === undefined
      ? []
      : each(o, 'offsetBalances', w, (r, at): StoredOffsetBalance => {
          const amount = num(r, 'amount', at)
          if (amount < 0) throw new FileProblem(`${at} › amount can't be below zero`)
          return { ...stamps(r, at), date: date(r, 'date', at), amount }
        })
  uniqueIds(offsetBalances, `${w} › offsetBalances`)
  offsetBalances.forEach((s, i) => {
    if (offsetBalances.findIndex((x) => x.date === s.date) < i) throw new FileProblem(`${w} › offsetBalances[${i}] is a second balance on the same day`)
  })

  // A file from before step 5 has no removed list: nothing removed yet (D52).
  const removed =
    o.removed === undefined
      ? []
      : each(o, 'removed', w, (r, at): Removed => {
          const { id, changed } = stamps(r, at)
          return { id, list: oneOf(r, 'list', at, LISTS), changed }
        })

  return {
    format: FORMAT,
    people,
    incomes,
    lines,
    accounts,
    settings,
    purchase,
    loan,
    whatIfs,
    reserve,
    rules,
    months,
    netWorth,
    monthEnds,
    investing,
    super: superSetting,
    superPeople,
    superBalances,
    offset,
    offsetBalances,
    removed,
  }
}

/** The offset's what-if (step 17): the amount added each month, blank or from 0 to 100,000,000 (D119). */
function readOffset(r: Obj, at: string): StoredOffset {
  const add = r.addEachMonth === null ? null : num(r, 'addEachMonth', at)
  if (add !== null && (add < 0 || add > OFFSET_ADD_MAX)) throw new FileProblem(`${at} › addEachMonth should be from 0 to ${OFFSET_ADD_MAX}`)
  const { id, changed } = stamps(r, at)
  return storedOffset(add, changed, id)
}

/** The most the offset's what-if adds a month (the workbook's limit for monthly amounts, as Investing's). */
export const OFFSET_ADD_MAX = 100_000_000

/** Whether a figure is in a range (inclusive). */
const within = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max

/** The household's super setting (step 15b): inflation, blank or a fraction from −0.1 to 0.2. */
function readSuper(r: Obj, at: string): StoredSuper {
  const inflation = r.inflation === null ? null : num(r, 'inflation', at)
  if (inflation !== null && !within(inflation, INFLATION_RANGE)) throw new FileProblem(`${at} › inflation should be a fraction from -0.1 to 0.2 (0.025 is 2.5%)`)
  const { id, changed } = stamps(r, at)
  return storedSuper(inflation, changed, id)
}

/** A person's super settings (step 15b): each box blank or in its range (SUPER_RANGES); the month of birth a month from 1900. */
function readSuperPerson(r: Obj, at: string, person: string): StoredSuperPerson {
  if (r.born !== null && (!isMonth(r.born) || r.born < '1900-01')) throw new FileProblem(`${at} › born should be a month (YYYY-MM) from 1900`)
  const s = { born: r.born as string | null } as SuperSettings
  for (const key of Object.keys(SUPER_RANGES) as (keyof typeof SUPER_RANGES)[]) {
    const range = SUPER_RANGES[key]
    if (r[key] === null) {
      s[key] = null
      continue
    }
    const v = key === 'retireAge' ? whole(r, key, at, range.min, range.max) : num(r, key, at)
    if (!within(v, range)) throw new FileProblem(`${at} › ${key} should be from ${range.min} to ${range.max}`)
    s[key] = v
  }
  const { id, changed } = stamps(r, at)
  return storedSuperPerson(person, s, id, changed)
}

/** Investing's boxes (step 15): each blank (null) or a figure: the return a fraction from −0.99 to 1 (the workbook's range), the monthly amount from 0. */
function readInvesting(r: Obj, at: string): StoredInvesting {
  const annualReturn = r.annualReturn === null ? null : num(r, 'annualReturn', at)
  if (annualReturn !== null && (annualReturn < -0.99 || annualReturn > 1)) throw new FileProblem(`${at} › annualReturn should be a fraction from -0.99 to 1 (0.0625 is 6.25%)`)
  const monthly = r.monthly === null ? null : num(r, 'monthly', at)
  if (monthly !== null && monthly < 0) throw new FileProblem(`${at} › monthly can't be below zero`)
  if (monthly !== null && monthly > 100_000_000) throw new FileProblem(`${at} › monthly should be at most 100000000, as the workbook allows`)
  const { id, changed } = stamps(r, at)
  return storedInvesting({ annualReturn, monthly }, changed, bool(r, 'offered', at), id)
}

/**
 * Balances (step 14): each blank (null) or a figure from 0. Not held to
 * cents: the workbook's may have more, as the loan what-if's may.
 */
function balances<K extends string>(r: Obj, at: string, keys: readonly K[]): Record<K, number | null> {
  const out = {} as Record<K, number | null>
  for (const key of keys) {
    if (r[key] === null) {
      out[key] = null
      continue
    }
    const v = num(r, key, at)
    if (v < 0) throw new FileProblem(`${at} › ${key} can't be below zero`)
    out[key] = v
  }
  return out
}

/** The settlement row's net worth boxes (step 14): ETFs, super and other debts, each blank or from 0, and whether the page has offered the workbook's. */
function readNetWorth(r: Obj, at: string): StoredNetWorth {
  const b = balances(r, at, ['etfs', 'super', 'otherDebts'] as const)
  const { id, changed } = stamps(r, at)
  return storedNetWorth(b, changed, bool(r, 'offered', at), id)
}

/**
 * The rate and levy what-ifs (step 13): each box blank (null) or a figure: a
 * rate change from −0.5 to 0.5 (−50 to +50 points, the workbook's range),
 * amounts from 0, instalments whole from 1 to 120, the due month a month, and
 * the levy line one of the budget's (one that's gone reads as none).
 * Each list exactly as long as the workbook's table.
 */
function readWhatIfs(r: Obj, at: string, lines: StoredLine[]): StoredWhatIfs {
  const row = (key: string, where: string, o: Obj, length: number, ok: (v: number) => boolean, what: string): (number | null)[] => {
    const values = list(o, key, where)
    if (values.length !== length) throw new FileProblem(`${where} › ${key} should have ${length} entries`)
    return values.map((v, i) => {
      if (v === null) return null
      if (typeof v !== 'number' || !Number.isFinite(v) || !ok(v)) throw new FileProblem(`${where} › ${key}[${i}] should be ${what}, or null`)
      return v
    })
  }
  const l = obj(r.levy, `${at} › levy`)
  const lw = `${at} › levy`
  const amount = (key: string) => {
    if (l[key] === null) return null
    const v = num(l, key, lw)
    if (v < 0) throw new FileProblem(`${lw} › ${key} can't be below zero`)
    return v
  }
  if (l.dueMonth !== null && !isMonth(l.dueMonth)) throw new FileProblem(`${lw} › dueMonth should be a month (YYYY-MM)`)
  // A line that's no longer in the budget reads as none, as removing it leaves it (removeLine): it's only a
  // what-if. So does a subscription, which the page doesn't offer (levyLines in whatifs.ts).
  const named = l.line === null ? null : str(l, 'line', lw)
  const line = named !== null && lines.some((x) => x.id === named && x.group !== 'subscriptions') ? named : null
  const w: WhatIfs = {
    rateChanges: row('rateChanges', at, r, RATE_ROWS, (v) => v >= -0.5 && v <= 0.5, 'a change from -0.5 to 0.5'),
    cashKept: row('cashKept', at, r, CASH_ROWS, (v) => v >= 0, 'an amount from 0'),
    levy: {
      saved: amount('saved'),
      dueMonth: l.dueMonth as string | null,
      instalments: l.instalments === null ? null : whole(l, 'instalments', lw, 1, 120),
      line,
      amounts: row('amounts', lw, l, LEVY_ROWS, (v) => v >= 0, 'an amount from 0'),
    },
  }
  const { id, changed } = stamps(r, at)
  return storedWhatIfs(w, changed, bool(r, 'offered', at), id)
}

/** The settlement (D78): a day, figures from 0, a rate from 0 to 100%, and whether the Purchase page is shown again. */
function readSettlement(s: Obj, at: string): StoredSettlement {
  const atLeast0 = (key: string) => {
    const v = num(s, key, at)
    if (v < 0) throw new FileProblem(`${at} › ${key} can't be below zero`)
    return v
  }
  const rate = atLeast0('rate')
  if (rate > 1) throw new FileProblem(`${at} › rate should be a fraction from 0 to 1 (0.0589 is 5.89%)`)
  return {
    date: date(s, 'date', at),
    loan: atLeast0('loan'),
    cashKept: atLeast0('cashKept'),
    rate,
    repayment: atLeast0('repayment'),
    showPage: bool(s, 'showPage', at),
  }
}

/**
 * The loan's what-if (step 12): each box blank (null) or a figure from 0;
 * months whole, 1 to 360 (the schedule's length); the later balance's month
 * a month (YYYY-MM). Amounts aren't held to cents: the workbook's may have
 * more, as budget lines' may (parseAmount).
 */
function readLoan(r: Obj, at: string): StoredLoan {
  const amount = (key: string) => {
    if (r[key] === null) return null
    const v = num(r, key, at)
    if (v < 0) throw new FileProblem(`${at} › ${key} can't be below zero`)
    return v
  }
  const month = (key: string) => (r[key] === null ? null : whole(r, key, at, 1, 360))
  if (r.laterBalanceAsAt !== null && !isMonth(r.laterBalanceAsAt)) throw new FileProblem(`${at} › laterBalanceAsAt should be a month (YYYY-MM)`)
  const w: LoanWhatIf = {
    laterBalance: amount('laterBalance'),
    laterBalanceAsAt: r.laterBalanceAsAt as string | null,
    redrawAvailable: amount('redrawAvailable'),
    monthsLeft: month('monthsLeft'),
    lenderMinimum: amount('lenderMinimum'),
    extraPerMonth: amount('extraPerMonth'),
    redrawMonth: month('redrawMonth'),
    redrawAmount: amount('redrawAmount'),
    inspectMonth: month('inspectMonth'),
  }
  const { id, changed } = stamps(r, at)
  return storedLoan(w, changed, bool(r, 'offered', at), id)
}

/** A complete month's planned transfers (D76). */
function transfersOf(r: Obj, at: string) {
  const t = obj(r.transfers, `${at} › transfers`)
  const tw = `${at} › transfers`
  return { reserveTopUp: num(t, 'reserveTopUp', tw), etf: num(t, 'etf', tw), extraRepayment: num(t, 'extraRepayment', tw) }
}

/** Whether text is a reserve entry's date: a day (YYYY-MM-DD) or a month (YYYY-MM) (D75). */
export function isLedgerDate(v: unknown): v is string {
  return isDate(v) || isMonth(v)
}

export type SettingsChange = Partial<Omit<StoredSettings, 'id' | 'changed'>>

/** Changes settings; only the settings record's time moves. */
export function changeSettings(b: BudgetFile, change: SettingsChange, now: string): BudgetFile {
  return { ...b, settings: { ...b.settings, ...change, changed: now } }
}

export type { ListKey }
type RecordOf<K extends ListKey> = BudgetFile[K][number]
type RecordChange<K extends ListKey> = Partial<Omit<RecordOf<K>, 'id' | 'changed'>>

/** Changes one record in a list; only that record's time moves. Fails on an unknown ID. */
export function changeRecord<K extends ListKey>(b: BudgetFile, key: K, id: string, change: RecordChange<K>, now: string): BudgetFile {
  const records = b[key] as RecordOf<K>[]
  if (!records.some((r) => r.id === id)) throw new Error(`No ${key} record has the id ${id}`)
  return { ...b, [key]: records.map((r) => (r.id === id ? { ...r, ...change, changed: now } : r)) }
}

/** Adds a record to a list with a new ID. */
export function addRecord<K extends ListKey>(b: BudgetFile, key: K, record: Omit<RecordOf<K>, 'id' | 'changed'>, now: string): BudgetFile {
  // ID and time first, as a file read back has them, so the next save doesn't reorder it. A record
  // copied from another carries that one's ID and time: always replaced by new ones.
  const { id: _, changed: __, ...fields } = record as Omit<RecordOf<K>, 'id' | 'changed'> & { id?: string; changed?: string }
  const added = { id: newId(), changed: now, ...fields } as RecordOf<K>
  return { ...b, [key]: [...(b[key] as RecordOf<K>[]), added] }
}

/** Why a record can't be removed, in words for the screen; null if it can. */
export function cantRemove(b: BudgetFile, key: ListKey, id: string): string | null {
  if (key !== 'people') return null
  if (id === RILEY.id) return "Riley can't be removed: the budget is always Riley's"
  const owns = [
    ...b.lines.filter((l) => l.owner === id).map(() => 'line'),
    ...b.incomes.filter((i) => i.owner === id).map(() => 'income'),
    ...b.accounts.filter((a) => a.owner === id).map(() => 'account'),
  ]
  const name = b.people.find((p) => p.id === id)?.name ?? 'This person'
  const balances = b.superBalances.filter((s) => s.person === id).length
  if (owns.length > 0) {
    return `${name} still owns ${owns.length} ${owns.length === 1 ? 'thing' : 'things'} (budget lines, income or accounts): remove them, or make them Shared or Riley's, first`
  }
  if (balances > 0) return `${name} still has ${balances} super ${balances === 1 ? 'balance' : 'balances'}: delete ${balances === 1 ? 'it' : 'them'} on the Super page first`
  return null
}

/**
 * Removes a record from its list and puts it on the removed list, so a later
 * sync knows it went (D52). Fails on an unknown ID, or when cantRemove says no.
 * The transactions are in their own files, so App does their part (step 6): a
 * removed line's transactions go back to Not sorted (unsortLine, after the
 * line's dialog says how many), and an account with any is refused (inAccount).
 * A person's super settings go with them, onto the removed list too (D110).
 */
export function removeRecord(b: BudgetFile, key: ListKey, id: string, now: string): BudgetFile {
  const records = b[key] as { id: string }[]
  if (!records.some((r) => r.id === id)) throw new Error(`No ${key} record has the id ${id}`)
  const why = cantRemove(b, key, id)
  if (why) throw new Error(why)
  const removed = { ...b, [key]: records.filter((r) => r.id !== id), removed: [...b.removed, { id, list: key, changed: now }] }
  if (key !== 'people') return removed
  const settings = b.superPeople.filter((s) => s.person === id)
  return {
    ...removed,
    superPeople: b.superPeople.filter((s) => s.person !== id),
    removed: [...removed.removed, ...settings.map((s) => ({ id: s.id, list: 'superPeople' as const, changed: now }))],
  }
}

/** The second person (D16, D24): there's Riley and at most one more. */
export function addPartner(b: BudgetFile, name: string, now: string): BudgetFile {
  if (b.people.length >= 2) throw new Error('There can be two people at most: Riley and one more')
  const trimmed = name.trim()
  if (trimmed === '') throw new Error('A name is needed')
  return addRecord(b, 'people', { name: trimmed }, now)
}
