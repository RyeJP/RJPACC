// Step 15: ETF projections and ETFs first or loan first (src/engine/investing.ts)
// against Excel (D10). Every Schedule cell in columns L to P (360 months) and
// every Investing figure (B8 to B10, B13 to F16, B21 to F24), in both made-up
// workbooks, as Excel stored them. Both are before settlement, when the
// engine works exactly as the workbook; once settled it starts from today
// (D100), tested by hand (investing.test.ts). The Ready workbook has its own
// opening ETFs, return and monthly amount, so two sets are tested: in the
// base one ETFs first comes out ahead, in the Ready one loan first.
import { describe, expect, it } from 'vitest'
import { investingFigures, PROJECTION_YEARS, runBudget } from '../src/engine'
import { readBudget } from '../src/workbook/budget-inputs'
import { madeUp, type Variant } from './helpers/made-up'

/** As the engine tests: a millionth of a dollar, well inside half a cent. */
const CLOSE = 1e-6
const PROJECTION_ROWS = [13, 14, 15, 16]
const COMPARISON_ROWS = [21, 22, 23, 24]

describe.each<Variant>(['base', 'ready'])('the made-up workbook (%s) against Excel', (variant) => {
  const wb = madeUp(variant)
  const { inputs, problems } = readBudget(wb.workbook)
  const f = runBudget(inputs)
  const x = investingFigures(inputs, f, '2027-01-10')
  const near = (ref: string, ours: number) => {
    const theirs = wb.figure(ref)
    if (Math.abs(ours - theirs) >= CLOSE) throw new Error(`${ref}: RJPACC ${ours}, Excel ${theirs}`)
  }

  it("reads the Investing sheet's inputs", () => {
    expect(problems).toEqual([])
    expect(inputs.investing).toEqual({ annualReturn: wb.input('Investing!B6'), monthly: wb.input('Investing!B7') })
    // The opening ETF value is the settlement row's ETFs (D94).
    expect(inputs.netWorth!.settlement.etfs).toBe(wb.input('Investing!B5'))
    expect(x.etfs).toEqual({ from: 'settlement', amount: wb.input('Investing!B5'), blank: false })
  })

  it('matches the monthly return and the plan’s amounts (Investing B8 to B10)', () => {
    near('Investing!B8', x.planNow)
    near('Investing!B9', x.onceFunded)
    near('Investing!B10', x.monthlyReturn)
  })

  it('matches every month of the Schedule’s columns L to P', () => {
    expect(x.loan).toMatchObject({ ok: true, settled: false })
    const months = x.comparison!.months
    expect(months).toHaveLength(360)
    months.forEach((m, i) => {
      const row = i + 5
      expect(m.month).toBe(i + 1)
      near(`Schedule!L${row}`, m.loanFirstDebt)
      near(`Schedule!M${row}`, m.loanFirstPaid)
      near(`Schedule!N${row}`, m.etfFirstValue)
      near(`Schedule!O${row}`, m.loanFirstValue)
      near(`Schedule!P${row}`, m.etfFirstDebt)
    })
  })

  it('matches the projections (Investing B13 to F16)', () => {
    expect(x.projections.map((p) => p.years)).toEqual([...PROJECTION_YEARS])
    x.projections.forEach((p, i) => {
      const r = PROJECTION_ROWS[i]
      near(`Investing!B${r}`, p.paidIn)
      near(`Investing!C${r}`, p.growth)
      near(`Investing!D${r}`, p.worth)
      near(`Investing!E${r}`, p.planNow)
      near(`Investing!F${r}`, p.onceFunded)
    })
  })

  it('matches ETFs first or loan first (Investing B21 to F24)', () => {
    x.comparison!.rows.forEach((c, i) => {
      const r = COMPARISON_ROWS[i]
      near(`Investing!B${r}`, c.etfFirst.etfs)
      near(`Investing!C${r}`, c.etfFirst.debt)
      near(`Investing!D${r}`, c.loanFirst.etfs)
      near(`Investing!E${r}`, c.loanFirst.debt)
      near(`Investing!F${r}`, c.advantage)
      expect(c.etfFirst.net - c.loanFirst.net).toBeCloseTo(c.advantage, 9)
    })
  })

  it('finds when each side’s loan is paid off, from Excel’s columns L and P', () => {
    const paidOff = (col: 'L' | 'P') => {
      for (let row = 5; row <= 364; row++) if (wb.figure(`Schedule!${col}${row}`) <= 0.01) return row - 4
      return null
    }
    expect(x.comparison!.paidOff).toEqual({ loanFirst: paidOff('L'), etfFirst: paidOff('P') })
  })
})

describe('the two made-up workbooks', () => {
  it('test both answers: ETFs first ahead in the base one, loan first in the Ready one', () => {
    const at30 = (v: Variant) => madeUp(v).figure('Investing!F24')
    expect(at30('base')).toBeGreaterThan(0)
    expect(at30('ready')).toBeLessThan(0)
  })
})
