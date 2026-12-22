// Importing the budget workbook (step 4; design §8; D10, D49–D51).
//
// The screens hand over the file's bytes (chosen with the window's own file
// chooser, D51); this reads them and says what an import would bring in,
// without changing anything. budget-file.ts's importInto then puts it into
// budget.json once Riley presses Import.
//
// 1. The file has to be an .xlsx RJPACC can open.
// 2. It has to be the budget workbook's layout: the template's own labels are
//    checked at the cells the reader relies on, so a workbook with a row
//    inserted is refused (naming the cell) rather than read from the wrong rows.
// 3. The inputs, read as the workbook's formulas see them (budget-inputs.ts,
//    D42), and each bill's first due month (the Bills sheet).
// 4. The engine's Summary figures, compared with the ones Excel stored in the
//    file, if it has any (05-explainers, "Stored results").
//
// Redraw's inputs come in since step 12, here and on the Loan page's offer
// (redrawFromWorkbook, D49); Rates and Levies since step 13, the same way
// (whatIfsFromWorkbook), and NetWorth since step 14 (netWorthFromWorkbook,
// with Investing B5, the settlement's ETFs), and the rest of Investing since
// step 15 (investingFromWorkbook); Actuals never does.
import { runBudget, type BudgetFigures } from '../engine'
import { NO_INVESTING, NO_LOAN_WHAT_IF, NO_NET_WORTH, NO_WHAT_IFS, PLANS, type BudgetInputs, type Group, type InvestingInputs, type LoanWhatIf, type NetWorthInputs, type Plan, type WhatIfs } from '../engine/types'
import type { CashFlow } from '../engine/cashflow'
import { readBudget } from './budget-inputs'
import { cellAt, isExcelError, readWorkbook, type Workbook } from './xlsx'

/** What an import would bring in, worked out but not yet applied. */
export interface WorkbookImport {
  inputs: BudgetInputs
  /** Each line's first due month (1 to 12) from the Bills sheet, by the line's ID as the reader gives it ("Spending!14"). */
  firstDue: Record<string, number>
  /** Levies B5: the months until the levy's due, as the workbook counts them; the import makes it a month (budget-file.ts, importInto). */
  levyMonthsUntilDue: number | null
  /** Cells read differently from how they look, by cell, never their contents (D42). */
  problems: string[]
  /** The engine's figures from these inputs: what the preview shows. */
  figures: BudgetFigures
  /** The engine's Summary figures against the ones Excel stored. */
  check: StoredCheck
}

export type StoredCheck =
  | { state: 'matches'; compared: number }
  | { state: 'differs'; compared: number; differences: string[] }
  /** The workbook holds no stored results (written by a script and never saved by Excel). */
  | { state: 'no-results' }

export type ImportRead = { ok: true; read: WorkbookImport } | { ok: false; problem: string }

/** Summary's figures are compared to half a cent, as the engine tests promise (design §9). */
const HALF_CENT = 0.005

/**
 * The template's own labels where the reader expects them. Any one moved means
 * the rows aren't where the reader looks, so the import is refused.
 */
export const LAYOUT: Record<string, string> = {
  'Summary!A5': 'Take-home pay',
  'Summary!A10': 'Left before transfers',
  'Summary!A19': 'ETFs at this pace per year',
  'Summary!A21': 'ETF target after reserve',
  'Summary!A23': 'Net pay',
  'Summary!A24': 'Cash buffer',
  'Summary!A25': 'ETF target',
  'Summary!A26': 'Extra loan target',
  'Summary!A27': 'Tracking plan',
  'Spending!A4': 'Expense',
  'Spending!B4': 'Frequency',
  'Spending!C4': 'Normal bill',
  'Spending!A20': 'Subscriptions',
  'Spending!A34': 'Living costs',
  'Spending!A35': 'Home excluding loan',
  'Subscriptions!A4': 'Service',
  'Subscriptions!B4': 'Frequency',
  'Subscriptions!C4': 'Normal bill',
  'Subscriptions!A19': 'All services',
  'Reserve!A9': 'Months to cover',
  'Reserve!A20': 'Date or period',
  'Reserve!B20': 'Cash in',
  'Reserve!C20': 'Cash out',
  'Purchase!A5': 'Purchase price',
  'Purchase!A7': 'Annual interest rate',
  'Purchase!A8': 'Loan term in years',
  'Purchase!A9': 'Approved loan limit',
  'Purchase!A14': 'Legal and conveyancing',
  'Purchase!A20': 'Settlement adjustments',
  'Purchase!A23': 'Family gift',
  'Purchase!A24': 'Personal savings',
  'Purchase!A30': 'Cash to retain',
  'Bills!B4': 'Frequency',
  'Bills!C4': 'First due',
  'Bills!A46': 'Due each month',
  'Redraw!A5': 'Current loan override',
  'Redraw!A7': 'Available redraw',
  'Redraw!A9': 'Required payment override',
  'Redraw!A11': 'Simulated extra per month',
  'Redraw!A12': 'Redraw in month',
  'Redraw!A13': 'Requested redraw',
  'Redraw!A14': 'Inspection month',
  'Redraw!A15': 'Term override in months',
  'Rates!A4': 'Rate change',
  'Rates!A16': 'Cash retained',
  'Levies!A4': 'Saved so far',
  'Levies!A5': 'Months until due',
  'Levies!A6': 'Instalment months',
  'Levies!A7': 'Monthly provision',
  'Levies!A10': 'Levy for your lot',
  'Summary!A28': 'Calendar year',
  'NetWorth!B4': 'Property value',
  'NetWorth!C4': 'Loan balance',
  'NetWorth!D4': 'Cash',
  'NetWorth!E4': 'ETFs',
  'NetWorth!F4': 'Super',
  'NetWorth!G4': 'Other debts',
  'NetWorth!A5': 'Settlement',
  'NetWorth!A6': 'Jan',
  'NetWorth!A17': 'Dec',
  'Investing!A5': 'Opening ETF value',
  'Investing!A6': 'Net annual return',
  'Investing!A7': 'Monthly contribution',
}

/** The sheets the import reads. */
const SHEETS = ['Summary', 'Spending', 'Subscriptions', 'Reserve', 'Purchase', 'Bills', 'Redraw', 'Rates', 'Levies', 'NetWorth', 'Investing']

/** The Bills sheet's rows: each copies one Spending or Subscriptions row (its column A formula says which). */
const BILL_ROWS = { from: 5, to: 45 }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Summary's rows, as the engine names them (column B Normal, C Frugal, D Emergency). */
const SUMMARY_ROWS: [number, keyof CashFlow][] = [
  [5, 'pay'],
  [6, 'living'],
  [7, 'mortgage'],
  [8, 'home'],
  [9, 'total'],
  [10, 'leftBeforeTransfers'],
  [11, 'cashBuffer'],
  [12, 'aboveBuffer'],
  [13, 'reserveTopUp'],
  [14, 'etfLimit'],
  [15, 'etf'],
  [16, 'extraRepayment'],
  [17, 'cashLeft'],
  [18, 'freeAboveBuffer'],
  [19, 'etfPerYear'],
]
const PLAN_COLUMNS: Record<Plan, string> = { normal: 'B', frugal: 'C', emergency: 'D' }

/** Reads a workbook file's bytes for importing. Never throws: a file that won't do gives the reason. */
export function importWorkbook(bytes: Uint8Array): ImportRead {
  let wb: Workbook
  try {
    wb = readWorkbook(bytes)
  } catch {
    return { ok: false, problem: "This file isn't an Excel workbook RJPACC can read. Choose the budget workbook, an .xlsx file" }
  }
  return fromWorkbook(wb)
}

/** The same, from a workbook already read. */
export function fromWorkbook(wb: Workbook): ImportRead {
  const layout = layoutProblem(wb)
  if (layout) return { ok: false, problem: layout }
  try {
    const { inputs, levyMonthsUntilDue, problems } = readBudget(wb)
    const firstDue = readBillMonths(wb, new Set(inputs.lines.map((l) => l.id)), problems)
    const figures = runBudget(inputs)
    return { ok: true, read: { inputs, firstDue, levyMonthsUntilDue, problems, figures, check: checkStored(wb, figures) } }
  } catch (e) {
    return { ok: false, problem: `RJPACC couldn't read the workbook: ${String(e instanceof Error ? e.message : e)}` }
  }
}

/** The Redraw sheet's inputs alone, for the Loan page's offer (D49). */
export type RedrawRead = { ok: true; whatIf: LoanWhatIf; problems: string[] } | { ok: false; problem: string }

/**
 * Reads only the Redraw sheet's inputs from a workbook file (the Loan page
 * offers them once, for a budget imported before step 12, D49). The same
 * checks as the whole import: an .xlsx RJPACC can open, in the template's
 * layout. Odd cells are listed as the whole import lists them (D42).
 */
export function redrawFromWorkbook(bytes: Uint8Array): RedrawRead {
  const read = importWorkbook(bytes)
  if (!read.ok) return read
  return { ok: true, whatIf: read.read.inputs.loanWhatIf ?? NO_LOAN_WHAT_IF, problems: read.read.problems.filter((p) => p.startsWith('Redraw!')) }
}

/** The Rates and Levies sheets' inputs alone, for the Loan page's offer (D49). */
export type WhatIfsRead =
  | {
      ok: true
      whatIfs: WhatIfs
      /** Levies B5, as the workbook counts them. */
      levyMonthsUntilDue: number | null
      /** The line that saves for levies, by its name and group, to find it among the budget's lines; null if none. */
      levyLine: { name: string; group: Group } | null
      problems: string[]
    }
  | { ok: false; problem: string }

/**
 * Reads only the Rates and Levies sheets' inputs from a workbook file (the
 * Loan page offers them once, for a budget imported before step 13, D49), as
 * redrawFromWorkbook reads Redraw's.
 */
export function whatIfsFromWorkbook(bytes: Uint8Array): WhatIfsRead {
  const read = importWorkbook(bytes)
  if (!read.ok) return read
  const { inputs, levyMonthsUntilDue, problems } = read.read
  const whatIfs = inputs.whatIfs ?? NO_WHAT_IFS
  const line = inputs.lines.find((l) => l.id === whatIfs.levy.line)
  return {
    ok: true,
    whatIfs,
    levyMonthsUntilDue,
    levyLine: line ? { name: line.name, group: line.group } : null,
    problems: problems.filter((p) => p.startsWith('Rates!') || p.startsWith('Levies!')),
  }
}

/** The NetWorth sheet's inputs alone, for the Net worth page's offer (D49, D98). */
export type NetWorthRead = { ok: true; netWorth: NetWorthInputs; problems: string[] } | { ok: false; problem: string }

/**
 * Reads only the NetWorth sheet's inputs from a workbook file (the Net worth
 * page offers them once, for a budget imported before step 14), as
 * redrawFromWorkbook reads Redraw's: the month-ends, and the settlement row's
 * ETFs (Investing B5), super and other debts.
 */
export function netWorthFromWorkbook(bytes: Uint8Array): NetWorthRead {
  const read = importWorkbook(bytes)
  if (!read.ok) return read
  const { inputs, problems } = read.read
  return {
    ok: true,
    netWorth: inputs.netWorth ?? NO_NET_WORTH,
    problems: problems.filter((p) => p.startsWith('NetWorth!') || p.startsWith('Investing!B5') || p.startsWith('Summary!B28')),
  }
}

/** The Investing sheet's return and monthly amount alone, for the Investing page's offer (D49). */
export type InvestingRead = { ok: true; investing: InvestingInputs; problems: string[] } | { ok: false; problem: string }

/**
 * Reads only the Investing sheet's return and monthly amount from a workbook
 * file (the Investing page offers them once, for a budget imported before
 * step 15), as redrawFromWorkbook reads Redraw's. The opening ETF value comes
 * with the NetWorth sheet (D94), so it isn't read here.
 */
export function investingFromWorkbook(bytes: Uint8Array): InvestingRead {
  const read = importWorkbook(bytes)
  if (!read.ok) return read
  const { inputs, problems } = read.read
  return {
    ok: true,
    investing: inputs.investing ?? NO_INVESTING,
    problems: problems.filter((p) => p.startsWith('Investing!B6') || p.startsWith('Investing!B7')),
  }
}

/** Why this isn't the budget workbook's layout, or null if it is. */
function layoutProblem(wb: Workbook): string | null {
  const missing = SHEETS.filter((s) => !wb.sheets[s])
  if (missing.length > 0) {
    return `This doesn't look like the budget workbook: it has no ${missing.join(', ')} sheet${missing.length > 1 ? 's' : ''}`
  }
  for (const [ref, label] of Object.entries(LAYOUT)) {
    const v = cellAt(wb, ref)?.value
    const text = typeof v === 'string' ? v.trim().toLowerCase() : ''
    if (text !== label.toLowerCase()) {
      return `This doesn't look like the budget workbook's layout: ${ref} should say "${label}". If rows were added or moved, put them back as the template has them and try again`
    }
  }
  return null
}

/**
 * Each line's first due month (Bills column C). The row's line is the one its
 * column A formula copies, so the rows are matched by the workbook's own
 * formulas, not by counting. A month is read as the sheet's MATCH reads it
 * (Jan to Dec, any case, untrimmed); anything else leaves the bill
 * unscheduled, as the workbook does, and is listed.
 */
function readBillMonths(wb: Workbook, lineIds: Set<string>, problems: string[]): Record<string, number> {
  const months: Record<string, number> = {}
  for (let row = BILL_ROWS.from; row <= BILL_ROWS.to; row++) {
    const ref = `Bills!C${row}`
    const cell = cellAt(wb, ref)
    const source = /^IF\((Spending|Subscriptions)!A(\d+)=""/.exec(cellAt(wb, `Bills!A${row}`)?.formula ?? '')
    if (cell?.value === undefined) continue
    if (cell.formula !== undefined) problems.push(`${ref}: a formula where a month is chosen; its result is used`)
    const id = source ? `${source[1]}!${source[2]}` : null
    if (!id || !lineIds.has(id)) {
      problems.push(`${ref}: a month on a row with no bill; left out`)
      continue
    }
    const v = cell.value
    const month = typeof v === 'string' ? MONTHS.indexOf(v.toLowerCase()) + 1 : 0
    if (month === 0) {
      problems.push(`${ref}: not a month (Jan to Dec); the bill stays unscheduled`)
      continue
    }
    months[id] = month
  }
  return months
}

/** The engine's Summary figures against Excel's stored results (rows 5 to 19 and 21, each plan, and the investment check). */
function checkStored(wb: Workbook, f: BudgetFigures): StoredCheck {
  const expected: [string, number | string][] = []
  for (const plan of PLANS) {
    const col = PLAN_COLUMNS[plan]
    for (const [row, key] of SUMMARY_ROWS) expected.push([`Summary!${col}${row}`, f.cashFlow[plan][key]])
    expected.push([`Summary!${col}21`, f.reserve.etfAfterTarget[plan]])
  }
  expected.push(['Summary!B30', f.investmentCheck])

  const stored = expected.filter(([ref]) => cellAt(wb, ref)?.value !== undefined)
  if (stored.length === 0) return { state: 'no-results' }
  const differences: string[] = []
  for (const [ref, ours] of expected) {
    const theirs = cellAt(wb, ref)?.value
    if (theirs === undefined) differences.push(`${ref}: the workbook has no stored figure`)
    else if (typeof ours === 'number') {
      if (typeof theirs !== 'number' || isExcelError(theirs)) differences.push(`${ref}: the workbook shows ${isExcelError(theirs) ? 'an error' : 'text'}`)
      else if (Math.abs(ours - theirs) > HALF_CENT) differences.push(`${ref}: RJPACC ${show(ours)}, the workbook ${show(theirs)}`)
    } else if (theirs !== ours) differences.push(`${ref}: RJPACC "${ours}", the workbook "${isExcelError(theirs) ? 'an error' : String(theirs)}"`)
  }
  return differences.length === 0 ? { state: 'matches', compared: expected.length } : { state: 'differs', compared: expected.length, differences }
}

const show = (n: number) => n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
