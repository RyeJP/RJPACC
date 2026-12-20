// budget.json: making a new one, reading one back (checked), turning it into
// the engine's inputs, and changing records with their last-changed times kept
// (design §6, D13).
import { FREQUENCIES, GROUPS, PLANS, SHARED, type BudgetInputs, type PayFrequency, type PurchaseInputs } from '../engine/types'
import { RILEY } from '../workbook/budget-inputs'
import { bool, date, dateOrNull, each, FileProblem, format, num, numOrNull, obj, oneOf, parseWith, stamps, str, uniqueIds, whole, type Obj, type Parsed } from './check'
import { ACCOUNT_KINDS, FORMAT, THEMES, type Account, type BudgetFile, type StoredLine, type StoredSettings } from './types'

export const BUDGET_FILE = 'budget.json'

const PAY_FREQUENCIES = ['weekly', 'fortnightly', 'monthly'] as const satisfies readonly PayFrequency[]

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
    people: [{ ...RILEY, changed: now }],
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
    purchase: { id: 'purchase', changed: now, ...structuredClone(NO_PURCHASE) },
    reserve: [],
  }
}

/** A budget file holding the engine's inputs as they are (step 4's import builds on it). */
export function fromInputs(inputs: BudgetInputs, today: string, now: string): BudgetFile {
  const stamp = <T extends { id: string }>(r: T) => ({ ...structuredClone(r), changed: now })
  return {
    format: FORMAT,
    people: inputs.people.map(stamp),
    incomes: inputs.incomes.map(stamp),
    lines: inputs.lines.map((l) => ({ ...stamp(l), firstDue: null })),
    accounts: [],
    settings: { id: 'settings', changed: now, ...structuredClone(inputs.settings), ...appSettings(today) },
    purchase: { id: 'purchase', changed: now, ...structuredClone(inputs.purchase) },
    reserve: inputs.reserve.map(stamp),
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
    reserve: b.reserve.map(({ id, label, cashIn, cashOut }) => ({ id, label, cashIn, cashOut })),
  }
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
  }

  const reserve = each(o, 'reserve', w, (r, at) => ({
    ...stamps(r, at),
    label: str(r, 'label', at),
    cashIn: num(r, 'cashIn', at),
    cashOut: num(r, 'cashOut', at),
  }))
  uniqueIds(reserve, `${w} › reserve`)

  return { format: FORMAT, people, incomes, lines, accounts, settings, purchase, reserve }
}

type SettingsChange = Partial<Omit<StoredSettings, 'id' | 'changed'>>

/** Changes settings; only the settings record's time moves. */
export function changeSettings(b: BudgetFile, change: SettingsChange, now: string): BudgetFile {
  return { ...b, settings: { ...b.settings, ...change, changed: now } }
}

/** The lists of records in budget.json. */
export type ListKey = 'people' | 'incomes' | 'lines' | 'accounts' | 'reserve'
type RecordOf<K extends ListKey> = BudgetFile[K][number]
type RecordChange<K extends ListKey> = Partial<Omit<RecordOf<K>, 'id' | 'changed'>>

/** Changes one record in a list; only that record's time moves. Fails on an unknown ID. */
export function changeRecord<K extends ListKey>(b: BudgetFile, key: K, id: string, change: RecordChange<K>, now: string): BudgetFile {
  const records = b[key] as RecordOf<K>[]
  if (!records.some((r) => r.id === id)) throw new Error(`No ${key} record has the id ${id}`)
  return { ...b, [key]: records.map((r) => (r.id === id ? { ...r, ...change, changed: now } : r)) }
}

/**
 * Adds a record to a list with a new ID. (Removing records waits for step 5,
 * which settles with the sync question (D13) how a removal is remembered.)
 */
export function addRecord<K extends ListKey>(b: BudgetFile, key: K, record: Omit<RecordOf<K>, 'id' | 'changed'>, now: string): BudgetFile {
  const added = { ...record, id: newId(), changed: now } as RecordOf<K>
  return { ...b, [key]: [...(b[key] as RecordOf<K>[]), added] }
}
