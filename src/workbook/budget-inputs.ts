// Reads the budget workbook's input cells (the blue ones) into the engine's
// inputs (src/engine/types.ts). The engine tests run it on the made-up
// workbooks; step 4's import builds on it for Riley's own (design §8, D42).
// The rows are the template's: 06-spreadsheet-map.md.
//
// It reads cells as the workbook's formulas see them, so the engine gives the
// workbook's own figures: text where a number belongs counts as blank, a
// formula typed into an input cell counts as its result, and a cost line
// without a known frequency counts as nothing. Each such cell is listed in
// `problems` (by cell, never its contents) for step 4's preview to show.
import { FREQUENCIES, SHARED, type BudgetInputs, type BudgetLine, type Frequency, type Group, type LoanWhatIf, type Plan, type PurchaseInputs, type ReserveMovement } from '../engine/types'
import { isDate, isMonth } from '../data/check'
import { cellAt, isExcelError, type Workbook } from './xlsx'

/** Spending's rows: living costs 5 to 26 (row 20 is the Subscriptions line, worked out from that sheet), home costs 27 to 33. */
const SPENDING_ROWS: { group: Group; from: number; to: number; skip?: number }[] = [
  { group: 'living', from: 5, to: 26, skip: 20 },
  { group: 'home', from: 27, to: 33 },
]
/** Subscriptions' rows: one service each. */
const SUBSCRIPTION_ROWS = { from: 5, to: 17 }
/** The reserve ledger's rows. */
const LEDGER_ROWS = { from: 21, to: 32 }

/** The one person a workbook has: its net pay is Riley's (design §8). */
export const RILEY = { id: 'riley', name: 'Riley' }

export interface ReadBudget {
  inputs: BudgetInputs
  /** Cells read differently from how they look, each with what was done ("Purchase!B17: text, counted as blank"). */
  problems: string[]
}

export function readBudget(wb: Workbook): ReadBudget {
  const problems: string[] = []
  const read = reader(wb, problems)
  const lines: BudgetLine[] = []
  for (const { group, from, to, skip } of SPENDING_ROWS) {
    for (let row = from; row <= to; row++) {
      if (row === skip) continue
      const line = read.line('Spending', row, group)
      if (line) lines.push(line)
    }
  }
  for (let row = SUBSCRIPTION_ROWS.from; row <= SUBSCRIPTION_ROWS.to; row++) {
    const line = read.line('Subscriptions', row, 'subscriptions')
    if (line) lines.push(line)
  }

  // Each entry's "Date or period" is a day or a month (D75). One that's neither
  // is listed and left undated: the import gives it tracking start's month, its
  // words kept as what it was. A row with a date but no cash in or out (months
  // written in ahead) isn't an entry: it adds nothing, and isn't brought in.
  const reserve: ReserveMovement[] = []
  for (let row = LEDGER_ROWS.from; row <= LEDGER_ROWS.to; row++) {
    const ref = `Reserve!A${row}`
    const label = read.label(ref)
    const cashIn = read.number(`Reserve!B${row}`)
    const cashOut = read.number(`Reserve!C${row}`)
    if (!cashIn && !cashOut) continue
    const date = ledgerDate(label)
    if (date === null) problems.push(`${ref}: not a date or a month (like Jan 2027); the entry comes in at tracking start's month`)
    reserve.push({ id: `Reserve!${row}`, date: date ?? '', what: date === null ? label.trim() : '', cashIn: cashIn ?? 0, cashOut: cashOut ?? 0 })
  }

  const p = (address: string) => read.number(`Purchase!${address}`)
  const purchase: PurchaseInputs = {
    price: p('B5'),
    rate: p('B7'),
    termYears: p('B8'),
    loanLimit: p('B9'),
    costs: {
      legal: p('B14'),
      inspections: p('B15'),
      moving: p('B16'),
      transferDuty: p('B17'),
      lenderCharges: p('B18'),
      registration: p('B19'),
      adjustments: p('B20'),
    },
    gift: p('B23'),
    savings: p('B24'),
    cashToKeep: p('B30'),
  }

  const inputs: BudgetInputs = {
    people: [RILEY],
    incomes: [{ id: 'Summary!B23', owner: RILEY.id, frequency: 'monthly', amount: read.number('Summary!B23') ?? 0 }],
    lines,
    settings: {
      cashBuffer: read.number('Summary!B24') ?? 0,
      etfTarget: read.number('Summary!B25') ?? 0,
      extraLoanTarget: read.number('Summary!B26') ?? 0,
      trackingPlan: planNamed(read.text('Summary!B27')),
      reserveMonths: read.number('Reserve!B9') ?? 0,
      maxPrice: maxPrice(wb),
    },
    purchase,
    reserve,
    loanWhatIf: readRedraw(read, problems),
  }
  return { inputs, problems }
}

/** The schedule's length (Schedule rows 5 to 364): a month number is 1 to this. */
const MONTHS_MAX = 360

/**
 * The Redraw sheet's inputs (B5 to B15; step 12). A blank stays blank, and
 * so does a month of 0, the workbook's own "not set". An amount below 0, or a
 * month that isn't a whole number from 1 to 360, is listed and left blank:
 * RJPACC's boxes take neither (D87). A later balance
 * comes with no "as at" month: the workbook has none (D84).
 */
function readRedraw(read: Reader, problems: string[]): LoanWhatIf {
  const amount = (address: string): number | null => {
    const ref = `Redraw!${address}`
    const v = read.number(ref)
    if (v === null || v >= 0) return v
    problems.push(`${ref}: below 0; left blank`)
    return null
  }
  const month = (address: string): number | null => {
    const ref = `Redraw!${address}`
    const v = read.number(ref)
    // 0 is the workbook's own "not set" (B15 > 0, A = B12): blank, nothing to list.
    if (v === 0) return null
    if (v === null || (Number.isInteger(v) && v >= 1 && v <= MONTHS_MAX)) return v
    problems.push(`${ref}: not a whole number of months from 1 to ${MONTHS_MAX}; left blank`)
    return null
  }
  return {
    laterBalance: amount('B5'),
    laterBalanceAsAt: null,
    redrawAvailable: amount('B7'),
    monthsLeft: month('B15'),
    lenderMinimum: amount('B9'),
    extraPerMonth: amount('B11'),
    redrawMonth: month('B12'),
    redrawAmount: amount('B13'),
    inspectMonth: month('B14'),
  }
}

/** The inputs alone, for when the problems don't matter (the tests on the made-up workbooks, which have none). */
export function budgetInputs(wb: Workbook): BudgetInputs {
  return readBudget(wb).inputs
}

/**
 * The tracking plan by name, in any case; anything else is Normal, as the
 * workbook's MATCH falls back to plan 1 (Summary B29). Like MATCH, no trimming.
 */
function planNamed(name: string): Plan {
  const plan = name.toLowerCase()
  return plan === 'frugal' || plan === 'emergency' ? plan : 'normal'
}

/** A frequency by name, in any case and untrimmed, as the workbook's VLOOKUP finds it; undefined if it's none of them. */
function frequencyNamed(name: string): Frequency | undefined {
  return FREQUENCIES.find((f) => f === name.toLowerCase())
}

/**
 * The maximum purchase price: the template writes it into Purchase B29's
 * funding check ("B5>600000"), where D20 makes it a setting.
 */
export function maxPrice(wb: Workbook): number {
  const formula = cellAt(wb, 'Purchase!B29')?.formula ?? ''
  const found = /\bB5>(\d+(?:\.\d+)?)/.exec(formula)
  if (!found) throw new Error("Purchase!B29: can't find the maximum price in the funding check")
  return Number(found[1])
}

/**
 * A reserve entry's date from the workbook's "Date or period" (D75), as the
 * reader gives it (an Excel date already YYYY-MM-DD): a day stays a day
 * (2027-03-15); a month in words, short or long, with its year ("Jan 2027",
 * "January 2027", "Sept 2027") or one written YYYY-MM, a month (2027-01).
 * Null for anything else. Also reads the `label` a budget.json from before
 * step 10 holds.
 */
export function ledgerDate(text: string): string | null {
  const t = text.trim()
  if (isDate(t) || isMonth(t)) return t
  const words = /^([a-z]+)\.?[\s-]+(\d{4})$/i.exec(t)
  if (!words) return null
  // A month's name, or its first three letters or more ("Sept").
  const name = words[1].toLowerCase()
  const m = name.length < 3 ? -1 : MONTH_NAMES.findIndex((full) => full.startsWith(name))
  return m === -1 ? null : `${words[2]}-${String(m + 1).padStart(2, '0')}`
}

const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

/** An Excel date serial (days since 30 December 1899) as YYYY-MM-DD. */
export function excelDate(serial: number): string {
  return new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000).toISOString().slice(0, 10)
}

type Reader = ReturnType<typeof reader>

function reader(wb: Workbook, problems: string[]) {
  /** What the workbook's formulas see in a cell: what's typed in, or a formula's last result. */
  const value = (ref: string) => {
    const cell = cellAt(wb, ref)
    if (cell?.formula !== undefined) problems.push(`${ref}: a formula where a figure is typed in; its result is used`)
    return cell?.value
  }
  /** A figure, or null if blank. Anything else counts as blank, as the workbook's SUM and COUNT see it. */
  const number = (ref: string): number | null => {
    const v = value(ref)
    if (v === undefined) return null
    if (typeof v === 'number') return v
    problems.push(`${ref}: ${isExcelError(v) ? 'an error' : 'text'} where a figure belongs; counted as blank`)
    return null
  }
  const text = (ref: string): string => {
    const v = value(ref)
    return v === undefined || isExcelError(v) ? '' : String(v)
  }
  /** The ledger's "Date or period": a date Excel recognised is stored as a number, shown here as YYYY-MM-DD. */
  const label = (ref: string): string => {
    const v = value(ref)
    return typeof v === 'number' ? excelDate(v) : v === undefined || isExcelError(v) ? '' : String(v)
  }
  /** An override: anything but a figure follows Normal, as the workbook's ISNUMBER does. */
  const override = (ref: string): number | null => {
    const v = value(ref)
    return typeof v === 'number' ? v : null
  }
  /** A cost row; null if it's an unused spare row (no name and no amounts). */
  const line = (sheet: string, row: number, group: Group): BudgetLine | null => {
    const name = text(`${sheet}!A${row}`)
    const normal = number(`${sheet}!C${row}`)
    const frugal = override(`${sheet}!D${row}`)
    const emergency = override(`${sheet}!E${row}`)
    if (name === '' && normal === null && frugal === null && emergency === null) return null
    const id = `${sheet}!${row}`
    const ref = `${sheet}!B${row}`
    const frequency = frequencyNamed(text(ref))
    if (!frequency) {
      // The workbook's VLOOKUP fails and IFERROR makes the row 0 in every plan.
      problems.push(`${ref}: no frequency (Weekly, Fortnightly, Monthly, Quarterly or Annual); the line counts as 0`)
      return { id, name, group, owner: SHARED, frequency: 'monthly', normal: 0, frugal: null, emergency: null }
    }
    return { id, name, group, owner: SHARED, frequency, normal: normal ?? 0, frugal, emergency }
  }
  return { number, text, label, line }
}
