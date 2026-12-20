// Step 2: the engine (src/engine/) against Excel itself (D10). Each made-up
// workbook's inputs are read with src/workbook/budget-inputs.ts, the engine
// runs on them, and every formula on Spending, Subscriptions, Summary,
// Purchase, Reserve and Periods is compared with the result Excel stored
// when it recalculated the file (step 1, D36). A formula the test doesn't
// compare must be on the short list of non-figures below, with its reason.
import { describe, expect, it } from 'vitest'
import { PLANS, runBudget, type BudgetFigures, type BudgetInputs, type Periods, type PerPlan } from '../src/engine'
import { budgetInputs, readBudget } from '../src/workbook/budget-inputs'
import { cellAt, isExcelError, splitRef, type Cell, type Workbook } from '../src/workbook/xlsx'
import { madeUp, type Variant } from './helpers/made-up'

/** How close a figure must be to Excel's: a millionth of a dollar, well inside the half a cent the plan asks for. */
const CLOSE = 1e-6

const SHEETS = ['Spending', 'Subscriptions', 'Summary', 'Purchase', 'Reserve', 'Periods']

/** Formulas that aren't the engine's to work out, each with why. */
const NOT_COMPARED: Record<string, string> = {
  'Periods!B36': 'the template fixes "Unplanned costs" at 0; the app has no such row',
  'Periods!C36': 'as B36',
  'Periods!D36': 'as B36',
  'Periods!E36': 'as B36',
  'Periods!A38': 'a label copied from Summary',
  'Periods!A39': 'a label copied from Summary',
  'Periods!A40': 'a label copied from Summary',
  'Periods!A41': 'a label copied from Summary',
}

const PLAN_COLUMNS: PerPlan<string> = { normal: 'B', frugal: 'C', emergency: 'D' }
const PERIOD_COLUMNS: [keyof Periods, string][] = [
  ['weekly', 'B'],
  ['fortnightly', 'C'],
  ['monthly', 'D'],
  ['annual', 'E'],
]
const ZERO: PerPlan = { normal: 0, frugal: 0, emergency: 0 }
const NO_PERIODS: Periods = { weekly: 0, fortnightly: 0, monthly: 0, annual: 0 }
const capitalised = (s: string) => s[0].toUpperCase() + s.slice(1)

/** What each formula cell should hold, worked out by the engine. */
function expectedCells(inputs: BudgetInputs, f: BudgetFigures): Map<string, number | string> {
  const cells = new Map<string, number | string>()
  const perPlan = (sheet: string, row: number, values: PerPlan<number | string>) => {
    for (const plan of PLANS) cells.set(`${sheet}!${PLAN_COLUMNS[plan]}${row}`, values[plan])
  }
  const periodRow = (row: number, p: Periods) => {
    for (const [key, col] of PERIOD_COLUMNS) cells.set(`Periods!${col}${row}`, p[key])
  }

  // Spending: each line per plan (F:H), the Subscriptions line (row 20), the totals.
  const monthlyOf = (row: number) => f.lines.find((l) => l.line.id === `Spending!${row}`)?.monthly ?? ZERO
  for (let row = 5; row <= 33; row++) {
    if (row === 20) continue
    const m = monthlyOf(row)
    cells.set(`Spending!F${row}`, m.normal)
    cells.set(`Spending!G${row}`, m.frugal)
    cells.set(`Spending!H${row}`, m.emergency)
  }
  const subs = f.subscriptions.monthly
  ;['C', 'D', 'E'].forEach((col, i) => cells.set(`Spending!${col}20`, subs[PLANS[i]]))
  ;['F', 'G', 'H'].forEach((col, i) => {
    const plan = PLANS[i]
    cells.set(`Spending!${col}20`, subs[plan])
    cells.set(`Spending!${col}34`, f.expenses[plan].living)
    cells.set(`Spending!${col}35`, f.expenses[plan].home)
    cells.set(`Spending!${col}36`, f.expenses[plan].living + f.expenses[plan].home)
  })

  // Subscriptions: each service's yearly figures, and all of them together.
  for (let row = 5; row <= 17; row++) {
    const s = f.subscriptionLines.find((l) => l.line.id === `Subscriptions!${row}`)
    cells.set(`Subscriptions!F${row}`, s?.annual.normal ?? 0)
    cells.set(`Subscriptions!G${row}`, s?.frugalSaving ?? 0)
    cells.set(`Subscriptions!H${row}`, s?.annual.frugal ?? 0)
    cells.set(`Subscriptions!I${row}`, s?.annual.emergency ?? 0)
  }
  cells.set('Subscriptions!B19', f.subscriptions.annual.normal)
  cells.set('Subscriptions!C19', f.subscriptions.annual.frugal)
  cells.set('Subscriptions!D19', f.subscriptions.annual.emergency)
  cells.set('Subscriptions!F19', f.subscriptions.annual.normal)
  cells.set('Subscriptions!G19', f.subscriptions.frugalSaving)

  // Summary: the cash flow and money order per plan, the check, the settlement figures.
  const flow = <K extends keyof BudgetFigures['cashFlow']['normal']>(key: K) =>
    ({ normal: f.cashFlow.normal[key], frugal: f.cashFlow.frugal[key], emergency: f.cashFlow.emergency[key] }) as PerPlan<number>
  perPlan('Summary', 5, flow('pay'))
  perPlan('Summary', 6, flow('living'))
  perPlan('Summary', 7, flow('mortgage'))
  perPlan('Summary', 8, flow('home'))
  perPlan('Summary', 9, flow('total'))
  perPlan('Summary', 10, flow('leftBeforeTransfers'))
  perPlan('Summary', 11, flow('cashBuffer'))
  perPlan('Summary', 12, flow('aboveBuffer'))
  perPlan('Summary', 13, flow('reserveTopUp'))
  perPlan('Summary', 14, flow('etfLimit'))
  perPlan('Summary', 15, flow('etf'))
  perPlan('Summary', 16, flow('extraRepayment'))
  perPlan('Summary', 17, flow('cashLeft'))
  perPlan('Summary', 18, flow('freeAboveBuffer'))
  perPlan('Summary', 19, flow('etfPerYear'))
  perPlan('Summary', 21, f.reserve.etfAfterTarget)
  cells.set('Summary!B29', PLANS.indexOf(inputs.settings.trackingPlan) + 1)
  cells.set('Summary!B30', f.investmentCheck)
  cells.set('Summary!B32', inputs.purchase.price ?? 0)
  cells.set('Summary!B33', f.purchase.deposit)
  cells.set('Summary!B34', f.purchase.loan)
  cells.set('Summary!B35', f.purchase.cashAfterSettlement)

  // Purchase.
  const p = f.purchase
  cells.set('Purchase!B6', p.loan)
  cells.set('Purchase!B10', p.lvr)
  cells.set('Purchase!B11', p.repayment)
  cells.set('Purchase!B12', p.limitRemaining)
  cells.set('Purchase!B21', p.costs)
  cells.set('Purchase!B25', p.available)
  cells.set('Purchase!B26', p.deposit)
  cells.set('Purchase!B27', p.cashAfterSettlement)
  cells.set('Purchase!B28', p.fundingGap)
  cells.set('Purchase!B29', p.status)

  // Reserve: the position, each plan's pace, the ledger's running balance.
  const r = f.reserve
  cells.set('Reserve!B5', r.opening)
  cells.set('Reserve!B6', r.deposits)
  cells.set('Reserve!B7', r.withdrawals)
  cells.set('Reserve!B8', r.balance)
  cells.set('Reserve!B10', r.target)
  cells.set('Reserve!B11', r.remaining)
  cells.set('Reserve!B12', r.monthsCovered)
  perPlan('Reserve', 15, r.topUp)
  perPlan('Reserve', 16, r.monthsToTarget)
  perPlan('Reserve', 17, r.etfAfterTarget)
  for (let row = 21; row <= 32; row++) {
    // A ledger row's balance is the one after the last entry at or above it.
    const upTo = inputs.reserve.filter((m) => Number(m.id.split('!')[1]) <= row).length
    cells.set(`Reserve!D${row}`, upTo === 0 ? r.opening : r.runningBalance[upTo - 1])
  }

  // Periods: the tracking plan four ways; rows 7 to 35 follow Spending's rows 5 to 33.
  const t = f.periods
  cells.set('Periods!A4', capitalised(t.plan))
  periodRow(5, t.pay)
  periodRow(6, t.mortgage)
  for (let row = 7; row <= 35; row++) {
    const spendingRow = row - 2
    if (spendingRow === 20) {
      cells.set(`Periods!A${row}`, 'Subscriptions')
      periodRow(row, t.subscriptions)
      continue
    }
    const line = t.lines.find((l) => l.line.id === `Spending!${spendingRow}`)
    cells.set(`Periods!A${row}`, line?.line.name ?? '')
    periodRow(row, line?.periods ?? NO_PERIODS)
  }
  periodRow(37, t.leftBeforeTransfers)
  periodRow(38, t.reserveTopUp)
  periodRow(39, t.etf)
  periodRow(40, t.extraRepayment)
  periodRow(41, t.cashLeft)

  return cells
}

describe.each(['base', 'ready'] as Variant[])('the engine on the made-up workbook (%s)', (variant) => {
  const wb = madeUp(variant)
  const inputs = budgetInputs(wb.workbook)
  const figures = runBudget(inputs)
  const expected = expectedCells(inputs, figures)

  it("gives Excel's result for every formula on the six sheets", () => {
    const wrong: string[] = []
    for (const [ref, want] of expected) {
      // Excel stores an empty text result ("") as no value at all.
      const excel = cellAt(wb.workbook, ref)?.value
      const ok =
        typeof want === 'number'
          ? typeof excel === 'number' && Math.abs(excel - want) <= CLOSE
          : (excel === undefined ? '' : excel) === want
      if (!ok) wrong.push(`${ref}: engine ${JSON.stringify(want)}, Excel ${JSON.stringify(excel)}`)
    }
    expect(wrong).toEqual([])
  })

  it('leaves no formula on those sheets unchecked', () => {
    const unchecked: string[] = []
    for (const sheet of SHEETS) {
      for (const [address, cell] of Object.entries(wb.workbook.sheets[sheet])) {
        const ref = `${sheet}!${address}`
        if (cell.formula === undefined || expected.has(ref) || ref in NOT_COMPARED) continue
        unchecked.push(ref)
      }
    }
    expect(unchecked).toEqual([])
    for (const ref of Object.keys(NOT_COMPARED)) expect(wb.workbook.sheets[ref.split('!')[0]][ref.split('!')[1]]?.formula, ref).toBeDefined()
  })

  it('compares figures, not only blanks: most results are non-zero', () => {
    const figures = [...expected.values()].filter((v) => typeof v === 'number')
    expect(figures.length).toBeGreaterThan(380) // 390 on 2026-12-20
    expect(figures.filter((v) => v !== 0).length).toBeGreaterThan(200)
    expect([...expected.keys()].filter((ref) => isExcelError(cellAt(wb.workbook, ref)?.value))).toEqual([])
  })

  it('says what the made-up workbook was made to say (D36)', () => {
    expect(figures.purchase.status).toBe('Funded')
    expect(figures.investmentCheck).toBe(variant === 'base' ? 'Build reserve' : 'Ready')
  })
})

describe("reading a workbook's inputs (budget-inputs.ts)", () => {
  const wb = madeUp().workbook
  const inputs = budgetInputs(wb)

  it('one person, Riley, whose monthly net pay is the income; every line Shared (design §8)', () => {
    expect(inputs.people).toEqual([{ id: 'riley', name: 'Riley' }])
    expect(inputs.incomes).toEqual([{ id: 'Summary!B23', owner: 'riley', frequency: 'monthly', amount: 7240.35 }])
    expect(inputs.lines.every((l) => l.owner === 'shared')).toBe(true)
  })

  it('skips spare rows and the Subscriptions line, and keeps blank and zero overrides apart', () => {
    const ids = inputs.lines.map((l) => l.id)
    expect(ids).not.toContain('Spending!20')
    expect(ids).not.toContain('Spending!23') // a spare row: a frequency but no name or amounts
    expect(inputs.lines.filter((l) => l.group === 'subscriptions')).toHaveLength(11)
    const swimming = inputs.lines.find((l) => l.id === 'Spending!7')
    expect(swimming).toMatchObject({ frugal: null, emergency: 0 })
  })

  it('reads the maximum price from the funding check (D20), and the ledger in order', () => {
    expect(inputs.settings.maxPrice).toBe(600000)
    expect(inputs.settings.trackingPlan).toBe('frugal')
    // "Jan 2027" and the rest come in as months (D75).
    expect(inputs.reserve.map((m) => m.date)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04'])
    expect(inputs.reserve.every((m) => m.what === '')).toBe(true)
    expect(inputs.reserve[2]).toMatchObject({ cashIn: 920, cashOut: 350 })
  })

  /** The made-up workbook with some cells changed (a copy: the cached workbook isn't touched). */
  const withCells = (changes: Record<string, Cell>): Workbook => {
    const sheets = { ...wb.sheets }
    for (const [ref, cell] of Object.entries(changes)) {
      const { sheet, address } = splitRef(ref)
      sheets[sheet] = { ...sheets[sheet], [address]: cell }
    }
    return { ...wb, sheets }
  }

  it('reads what the formulas read, and lists each odd cell by name, never its contents', () => {
    const { inputs: changed, problems } = readBudget(
      withCells({
        'Spending!B5': { value: 'Weekly ', style: 0 }, // a trailing space: VLOOKUP finds nothing
        'Spending!B6': { style: 0 }, // a name and amounts, but no frequency yet
        'Spending!C7': { value: 'TBC', style: 0 }, // text for an amount
        'Spending!C10': { value: 140, formula: '70*2', style: 0 }, // a formula typed into an input
        'Purchase!B17': { value: 'TBC', style: 0 },
        'Reserve!A21': { value: 46388, style: 0 }, // a date Excel recognised: 1 January 2027
        'Reserve!A22': { value: 'Car rego', style: 0 }, // neither a date nor a month (D75)
        'Reserve!A23': { value: 'September 2027', style: 0 },
        'Reserve!A25': { value: 'May 2027', style: 0 }, // a month written in ahead, with no amounts: not an entry
      }),
    )
    const byId = (id: string) => changed.lines.find((l) => l.id === id)
    expect(byId('Spending!5')).toMatchObject({ normal: 0, frugal: null, emergency: null })
    expect(byId('Spending!6')).toMatchObject({ normal: 0, frugal: null, emergency: null })
    expect(byId('Spending!7')).toMatchObject({ normal: 0 })
    expect(byId('Spending!10')).toMatchObject({ normal: 140 })
    expect(changed.purchase.costs.transferDuty).toBeNull()
    expect(changed.reserve[0]).toMatchObject({ date: '2027-01-01', what: '' })
    // Undated, its words kept as what it was; the import gives it tracking start's month.
    expect(changed.reserve[1]).toMatchObject({ date: '', what: 'Car rego', cashIn: 1150 })
    expect(changed.reserve[2]).toMatchObject({ date: '2027-09' })
    expect(changed.reserve).toHaveLength(4)
    expect(problems.map((p) => p.split(':')[0])).toEqual(['Spending!B5', 'Spending!B6', 'Spending!C7', 'Spending!C10', 'Reserve!A22', 'Purchase!B17'])
    expect(problems.join(' ')).not.toMatch(/TBC|Weekly |Car rego/)
  })

  it('finds nothing odd in the made-up workbooks', () => {
    expect(readBudget(wb).problems).toEqual([])
    expect(readBudget(madeUp('ready').workbook).problems).toEqual([])
  })

  it("doesn't take a name that only looks like a frequency", () => {
    for (const odd of ['constructor', '__proto__', 'toString']) {
      const line = budgetInputs(withCells({ 'Spending!B5': { value: odd, style: 0 } })).lines.find((l) => l.id === 'Spending!5')
      expect(line, odd).toMatchObject({ frequency: 'monthly', normal: 0 })
    }
  })

  it('the tracking plan in any case, but not with spaces, as MATCH reads it', () => {
    expect(budgetInputs(withCells({ 'Summary!B27': { value: 'EMERGENCY', style: 0 } })).settings.trackingPlan).toBe('emergency')
    expect(budgetInputs(withCells({ 'Summary!B27': { value: ' Frugal', style: 0 } })).settings.trackingPlan).toBe('normal')
  })
})
