// budget.json: making a new one, reading one back (checked), turning it into
// the engine's inputs, and changing records with their last-changed times kept
// (design §6, D13).
import { ledgerOrder } from '../engine/reserve'
import { FREQUENCIES, GROUPS, NO_LOAN_WHAT_IF, PLANS, SHARED, type BudgetInputs, type LoanWhatIf, type PayFrequency, type PurchaseInputs, type ReserveMovement, type Settlement } from '../engine/types'
import { ledgerDate, RILEY } from '../workbook/budget-inputs'
import { bool, date, dateOrNull, each, entries, FileProblem, format, isDate, isMonth, num, numOrNull, obj, oneOf, parseWith, stamps, str, uniqueIds, whole, type Obj, type Parsed } from './check'
import { normalWords } from './rules'
import { ACCOUNT_KINDS, FORMAT, LISTS, RULE_KINDS, THEMES, type Account, type BudgetFile, type ClosedMonth, type ListKey, type Removed, type Rule, type StoredLine, type StoredLoan, type StoredMovement, type StoredSettings, type StoredSettlement } from './types'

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

/** The app's own settings, as a new budget starts (tracking from 1 January 2027, D28; backups every 30 days, D25). */
function appSettings(today: string) {
  return { trackingStart: '2027-01-01', backupDays: 30, theme: 'system' as const, lastBackup: null, firstRun: today }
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
    reserve: [],
    rules: [],
    months: [],
    removed: [],
  }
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
    reserve: inputs.reserve.map((r) => stamp(dated(r, app.trackingStart))),
    rules: [],
    months: [],
    removed: [],
  }
}

/** Where an import keeps the budget it replaces, so it can be put back (D50). */
export const BEFORE_IMPORT_FILE = 'budget.before-import.json'

/**
 * Nothing an import would replace holds anything yet: no lines, income or
 * reserve entries, and the plan settings, purchase and loan what-if as a new
 * budget has them, with no settlement. Anything else is kept as
 * budget.before-import.json first (D50).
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
    [...Object.values(purchase), ...Object.values(costs), ...Object.values(loanWhatIfOf(b))].every((v) => v === null)
  )
}

/** What importInto needs from a workbook (src/workbook/import.ts). */
export interface Imported {
  inputs: BudgetInputs
  /** First due months by the reader's line IDs ("Spending!14"). */
  firstDue: Record<string, number>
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
 */
export function importInto(b: BudgetFile, imp: Imported, now: string): BudgetFile {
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
  return {
    ...b,
    people,
    incomes,
    lines,
    settings: { ...b.settings, ...structuredClone(imp.inputs.settings), changed: now },
    purchase: { id: b.purchase.id, changed: now, ...structuredClone(imp.inputs.purchase), settlement: structuredClone(b.purchase.settlement) },
    loan: storedLoan(imp.inputs.loanWhatIf ?? NO_LOAN_WHAT_IF, now, true, b.loan.id),
    reserve: imp.inputs.reserve.map((r) => stamped(dated(r, b.settings.trackingStart), newId())),
    rules: b.rules.filter((r) => !goneRules.includes(r)),
    removed: [...b.removed, ...gone('incomes', oldIncomes), ...gone('lines', oldLines), ...gone('reserve', b.reserve), ...gone('rules', goneRules)],
  }
}

/** The sorting rules that sort to any of these lines. */
export function rulesFor(b: BudgetFile, lines: string[]): Rule[] {
  return b.rules.filter((r) => r.line !== null && lines.includes(r.line))
}

/**
 * Removes a budget line, and the sorting rules that sort to it (D65), each on
 * the removed list. App sends the line's transactions back to Not sorted first
 * (unsortLine), as removing a line has done since step 6.
 */
export function removeLine(b: BudgetFile, id: string, now: string): BudgetFile {
  const withoutLine = removeRecord(b, 'lines', id, now)
  const going = rulesFor(b, [id])
  return { ...withoutLine, rules: b.rules.filter((r) => !going.includes(r)), removed: [...withoutLine.removed, ...going.map((r) => ({ id: r.id, list: 'rules' as const, changed: now }))] }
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

  // A file from before step 5 has no removed list: nothing removed yet (D52).
  const removed =
    o.removed === undefined
      ? []
      : each(o, 'removed', w, (r, at): Removed => {
          const { id, changed } = stamps(r, at)
          return { id, list: oneOf(r, 'list', at, LISTS), changed }
        })

  return { format: FORMAT, people, incomes, lines, accounts, settings, purchase, loan, reserve, rules, months, removed }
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
  if (owns.length === 0) return null
  const name = b.people.find((p) => p.id === id)?.name ?? 'This person'
  return `${name} still owns ${owns.length} ${owns.length === 1 ? 'thing' : 'things'} (budget lines, income or accounts): remove them, or make them Shared or Riley's, first`
}

/**
 * Removes a record from its list and puts it on the removed list, so a later
 * sync knows it went (D52). Fails on an unknown ID, or when cantRemove says no.
 * The transactions are in their own files, so App does their part (step 6): a
 * removed line's transactions go back to Not sorted (unsortLine, after the
 * line's dialog says how many), and an account with any is refused (inAccount).
 */
export function removeRecord(b: BudgetFile, key: ListKey, id: string, now: string): BudgetFile {
  const records = b[key] as { id: string }[]
  if (!records.some((r) => r.id === id)) throw new Error(`No ${key} record has the id ${id}`)
  const why = cantRemove(b, key, id)
  if (why) throw new Error(why)
  return { ...b, [key]: records.filter((r) => r.id !== id), removed: [...b.removed, { id, list: key, changed: now }] }
}

/** The second person (D16, D24): there's Riley and at most one more. */
export function addPartner(b: BudgetFile, name: string, now: string): BudgetFile {
  if (b.people.length >= 2) throw new Error('There can be two people at most: Riley and one more')
  const trimmed = name.trim()
  if (trimmed === '') throw new Error('A name is needed')
  return addRecord(b, 'people', { name: trimmed }, now)
}
