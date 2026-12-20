// Step 8: budget vs actual against Excel's own Actuals sheet (D10). The made-up
// workbook's inputs become a budget (first due months left out, so every line
// is its monthly average, as Actuals B reads Periods); made-up transactions,
// built here, add up to each monthly figure typed into Actuals E5:P36 (D37:
// January to April closed, May entered but open); the months the sheet says
// are complete are marked complete. Then every Actuals formula is compared
// with Excel's result, except labels.
//
// The money order's rows (step 10, D69): the reserve top-ups typed into row 38
// are the made-up Reserve ledger's cash in for January to April (D74), so the
// workbook's own ledger gives them; May's, typed in but not in the ledger, is
// added as a made-up entry once January to April are complete, so their kept
// plans (D76) are Excel's. Rows 39 and 40 are made-up transactions sorted as
// ETF contribution and Extra repayment (D73).
import { describe, expect, it } from 'vitest'
import { closeMonth, closedIn, comparison, yearSoFar } from '../src/data/actuals'
import { addRecord, fromInputs } from '../src/data/budget-file'
import { topUpIn } from '../src/data/reserve'
import type { BudgetFile, Transaction, TransactionKind } from '../src/data/types'
import type { ActualRow, Comparison } from '../src/engine'
import { budgetInputs } from '../src/workbook/budget-inputs'
import { cellAt, columnName } from '../src/workbook/xlsx'
import { madeUp } from './helpers/made-up'

/** Half a cent, as the plan asks (design §9). */
const CLOSE = 0.005
const NOW = '2027-06-01T00:00:00.000Z'
const ACCOUNT = 'everyday'

/** Formulas on Actuals not compared, each with why. */
const NOT_COMPARED: Record<string, string> = {
  'Actuals!B3': 'the calendar year, copied from Summary',
}
// Row 36's "Unplanned costs" is typed in, not copied.
for (let row = 5; row <= 41; row++) if (row !== 36) NOT_COMPARED[`Actuals!A${row}`] ??= "a line's name, copied from Periods"

const MONTH_COLUMNS = Array.from({ length: 12 }, (_, i) => ({ col: columnName(5 + i), month: `2027-${String(i + 1).padStart(2, '0')}` }))

describe('budget vs actual on the made-up workbook', () => {
  const wb = madeUp()
  const inputs = budgetInputs(wb.workbook)
  const budget: BudgetFile = {
    ...fromInputs(inputs, '2027-01-01', NOW),
    accounts: [{ id: ACCOUNT, changed: NOW, name: 'Made-up Everyday', owner: 'shared', kind: 'everyday', imported: false }],
  }
  const subscription = inputs.lines.find((l) => l.group === 'subscriptions')!

  /** What Actuals row r is, as RJPACC sorts it: Periods row r reads Spending row r − 2. */
  const sortedAs = (row: number): { kind: TransactionKind; line: string | null; moneyIn: boolean } | null => {
    if (row === 5) return { kind: 'income', line: null, moneyIn: true }
    if (row === 6) return { kind: 'mortgage', line: null, moneyIn: false }
    if (row === 22) return { kind: 'spending', line: subscription.id, moneyIn: false }
    if (row === 36) return { kind: 'unsorted', line: null, moneyIn: false }
    const line = inputs.lines.find((l) => l.id === `Spending!${row - 2}`)
    return line ? { kind: 'spending', line: line.id, moneyIn: false } : null
  }

  // The made-up transactions: each typed figure as two transactions (so they're added up), plus one Not spending that never counts.
  const transactions: Transaction[] = []
  let n = 0
  const add = (date: string, cents: number, kind: TransactionKind, line: string | null) =>
    transactions.push({ id: `t${++n}`, changed: NOW, date, description: `Made-up ${n}`, cents, account: ACCOUNT, balanceCents: null, imported: null, kind, line, sortedBy: null })
  for (const { col, month } of MONTH_COLUMNS) {
    for (let row = 5; row <= 36; row++) {
      const typed = cellAt(wb.workbook, `Actuals!${col}${row}`)?.value
      if (typeof typed !== 'number' || typed === 0) continue
      const what = sortedAs(row)
      if (!what) throw new Error(`Actuals!${col}${row} has a figure but no line`)
      const cents = Math.round(typed * 100) * (what.moneyIn ? 1 : -1)
      const first = Math.trunc(cents / 3)
      add(`${month}-03`, first, what.kind, what.line)
      add(`${month}-17`, cents - first, what.kind, what.line)
    }
    add(`${month}-20`, -50000, 'not-spending', null)
    // The ETF contributions and extra repayments (rows 39 and 40), each as one transaction out.
    for (const [row, kind] of [[39, 'etf'], [40, 'extra-repayment']] as const) {
      const typed = cellAt(wb.workbook, `Actuals!${col}${row}`)?.value
      if (typeof typed === 'number' && typed !== 0) add(`${month}-25`, -Math.round(typed * 100), kind, null)
    }
  }

  const complete = MONTH_COLUMNS.filter(({ col }) => wb.input(`Actuals!${col}3`) === 'Yes')
  let closed = budget
  for (const { month } of complete) closed = closeMonth(closed, month, NOW)
  // Row 38's top-ups: the ledger's for the complete months; an open month's not in it, added now (it's made up).
  for (const { col, month } of MONTH_COLUMNS) {
    const typed = Number(cellAt(wb.workbook, `Actuals!${col}38`)?.value ?? 0)
    const missing = typed - topUpIn(closed, month)
    if (Math.abs(missing) < CLOSE) continue
    if (complete.some((c) => c.month === month)) throw new Error(`Actuals!${col}38 isn't the made-up ledger's cash in for ${month}`)
    closed = addRecord(closed, 'reserve', { date: month, what: 'Made-up top-up', cashIn: missing, cashOut: 0 }, NOW)
  }
  const ytd = yearSoFar(closed, transactions, '2027', 'household')
  const jan = comparison(closed, transactions, '2027-01', 'household')

  /** The comparison's row for Actuals row r (null for a spare row RJPACC doesn't have). */
  const rowFor = (c: Comparison, row: number): ActualRow | null => {
    if (row === 37) return c.total
    if (row >= 38 && row <= 40) return c.transfers[row - 38]
    if (row === 41) return c.cashLeft
    const key = row === 5 ? 'pay' : row === 6 ? 'mortgage' : row === 22 ? 'subscriptions' : row === 36 ? 'unsorted' : `Spending!${row - 2}`
    return c.rows.find((r) => r.key === key) ?? null
  }

  // What each compared formula should hold.
  const expected = new Map<string, number | string>()
  expected.set('Actuals!A4', 'Frugal')
  expected.set('Actuals!D3', closedIn(closed, '2027').length)
  for (let row = 5; row <= 41; row++) {
    const planned = rowFor(jan, row)
    const year = rowFor(ytd.total, row)
    expected.set(`Actuals!B${row}`, planned?.plan ?? 0)
    expected.set(`Actuals!C${row}`, year?.actual ?? 0)
    expected.set(`Actuals!D${row}`, year?.ahead ?? 0)
  }
  for (const { col, month } of MONTH_COLUMNS) {
    const c = comparison(closed, transactions, month, 'household')
    const isClosed = closedIn(closed, '2027').includes(month)
    expected.set(`Actuals!${col}37`, c.total.actual)
    expected.set(`Actuals!${col}41`, c.cashLeft!.actual)
    expected.set(`Actuals!${col}42`, isClosed ? c.total.ahead : '')
    expected.set(`Actuals!${col}43`, isClosed ? c.cashLeft!.ahead : '')
  }

  it("gives Excel's result for every Actuals formula: the plan, year to date and ahead, Left before transfers, the money order's rows, and each month against plan", () => {
    const wrong: string[] = []
    for (const [ref, want] of expected) {
      const excel = cellAt(wb.workbook, ref)?.value
      const ok = typeof want === 'number' ? typeof excel === 'number' && Math.abs(excel - want) <= CLOSE : (excel === undefined ? '' : excel) === want
      if (!ok) wrong.push(`${ref}: RJPACC ${JSON.stringify(want)}, Excel ${JSON.stringify(excel)}`)
    }
    expect(wrong).toEqual([])
  })

  it('leaves no Actuals formula unchecked but those listed', () => {
    const unchecked = Object.entries(wb.workbook.sheets.Actuals)
      .filter(([address, cell]) => cell.formula !== undefined && !expected.has(`Actuals!${address}`) && !(`Actuals!${address}` in NOT_COMPARED))
      .map(([address]) => address)
    expect(unchecked).toEqual([])
    for (const ref of Object.keys(NOT_COMPARED)) expect(cellAt(wb.workbook, ref)?.formula, ref).toBeDefined()
  })

  it('compares figures, not only blanks', () => {
    const figures = [...expected.values()].filter((v): v is number => typeof v === 'number')
    expect(figures.length).toBeGreaterThan(100)
    expect(figures.filter((v) => Math.abs(v) > CLOSE).length).toBeGreaterThan(70)
    expect(ytd.months.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04'])
    // The money order's rows have figures too: March's top-up is its cash in, not less its withdrawal (D74); May's from the entry added.
    expect(comparison(closed, transactions, '2027-03', 'household').transfers[0].actual).toBe(920)
    expect(comparison(closed, transactions, '2027-05', 'household').transfers[0].actual).toBe(800)
    expect(ytd.total.cashLeft!.plan).toBeGreaterThan(CLOSE)
  })

  it("keeps a complete month's plan when the budget changes, as the workbook doesn't (D68)", () => {
    const changed: BudgetFile = { ...closed, lines: closed.lines.map((l) => ({ ...l, normal: l.normal * 2, frugal: l.frugal === null ? null : l.frugal * 2 })) }
    expect(yearSoFar(changed, transactions, '2027', 'household').total).toEqual(ytd.total)
    // May isn't complete: its plan follows the budget as it is now.
    const may = (b: BudgetFile) => comparison(b, transactions, '2027-05', 'household').rows.find((r) => r.key === 'Spending!5')!.plan
    expect(may(changed)).toBeCloseTo(may(closed) * 2, 9)
  })
})
