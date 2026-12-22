// Step 13: the rate and levy what-ifs (src/engine/whatifs.ts) against Excel
// (D10). Every Rates figure (B5 to F12, B17 to F21) and every Levies figure
// (B7, B8, B11 to F16), in both made-up workbooks, as Excel stored them.
// Before settlement, as both workbooks are, the engine works exactly as the
// workbook. The levy's months until due are given as the workbook's count
// (B5): RJPACC keeps a due month, counted from today, and that's tested by
// hand (whatifs.test.ts).
import { describe, expect, it } from 'vitest'
import { PLANS, runBudget, whatIfFigures } from '../src/engine'
import { levyProvision, levyTable } from '../src/engine/whatifs'
import { readBudget } from '../src/workbook/budget-inputs'
import { madeUp, type Variant } from './helpers/made-up'

/** As the engine tests: a millionth of a dollar, well inside half a cent. */
const CLOSE = 1e-6
const PLAN_COLUMNS = ['D', 'E', 'F'] as const
const RATE_ROWS = [5, 6, 7, 8, 9, 10, 11, 12]
const CASH_ROWS = [17, 18, 19, 20, 21]
const LEVY_ROWS = [11, 12, 13, 14, 15, 16]

describe.each<Variant>(['base', 'ready'])('the made-up workbook (%s) against Excel', (variant) => {
  const wb = madeUp(variant)
  const { inputs, levyMonthsUntilDue, problems } = readBudget(wb.workbook)
  const f = runBudget(inputs)
  const w = whatIfFigures(inputs, f, '2027-01-10')
  const near = (ref: string, ours: number | null) => {
    const theirs = wb.figure(ref)
    if (ours === null || Math.abs(ours - theirs) >= CLOSE) throw new Error(`${ref}: RJPACC ${ours}, Excel ${theirs}`)
  }

  it("reads the Rates and Levies sheets' inputs", () => {
    expect(problems).toEqual([])
    const x = inputs.whatIfs!
    expect(x.rateChanges).toEqual(['A5', 'A6', 'A7', 'A9', 'A10', 'A11', 'A12'].map((a) => wb.input(`Rates!${a}`)))
    expect(x.cashKept).toEqual(CASH_ROWS.map((r) => wb.input(`Rates!A${r}`)))
    expect(x.levy).toEqual({
      saved: wb.input('Levies!B4'),
      dueMonth: null,
      instalments: wb.input('Levies!B6'),
      line: 'Spending!33',
      amounts: LEVY_ROWS.map((r) => wb.input(`Levies!A${r}`)),
    })
    expect(levyMonthsUntilDue).toBe(wb.input('Levies!B5'))
  })

  it('matches every rate change (Rates B5 to F12)', () => {
    expect(w.base).toMatchObject({ ok: true, settled: false })
    expect(w.rates).toHaveLength(8)
    expect(w.rates.map((r) => r.today)).toEqual([false, false, false, true, false, false, false, false])
    w.rates.forEach((row, i) => {
      const r = RATE_ROWS[i]
      near(`Rates!B${r}`, row.rate)
      near(`Rates!C${r}`, row.repayment)
      PLANS.forEach((p, j) => near(`Rates!${PLAN_COLUMNS[j]}${r}`, row.surplus![p]))
    })
    // No change is today's budget: the purchase's repayment, and Summary's left before transfers.
    expect(w.rates[3].repayment).toBeCloseTo(f.loan.repayment, 9)
    PLANS.forEach((p) => expect(w.rates[3].surplus![p]).toBeCloseTo(f.cashFlow[p].leftBeforeTransfers, 9))
  })

  it('matches every cash-kept row (Rates B17 to F21)', () => {
    w.cashKept.forEach((row, i) => {
      const r = CASH_ROWS[i]
      near(`Rates!B${r}`, row.loan)
      near(`Rates!C${r}`, row.repayment)
      PLANS.forEach((p, j) => near(`Rates!${PLAN_COLUMNS[j]}${r}`, row.surplus![p]))
    })
  })

  it('matches the levy (Levies B7, B8, B11 to F16)', () => {
    const levy = levyTable(inputs.whatIfs!.levy, levyMonthsUntilDue!, levyProvision(inputs, inputs.settings.trackingPlan), f.cashFlow)
    near('Levies!B7', levy.provision)
    near('Levies!B8', levy.expected)
    levy.rows.forEach((row, i) => {
      const r = LEVY_ROWS[i]
      near(`Levies!B${r}`, row.unfunded)
      near(`Levies!C${r}`, row.perMonth)
      PLANS.forEach((p, j) => near(`Levies!${PLAN_COLUMNS[j]}${r}`, row.surplus![p]))
    })
  })
})
