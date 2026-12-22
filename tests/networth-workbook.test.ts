// Step 14: net worth (src/engine/networth.ts) against Excel (D10). Every
// equity and net worth on the NetWorth sheet (H5:I17), in both made-up
// workbooks, as Excel stored them: the settlement row (from the purchase's
// estimates, as both workbooks are before settlement), the four complete
// month-ends, May (other debts blank: equity, no net worth) and the empty rows.
import { describe, expect, it } from 'vitest'
import { runBudget } from '../src/engine'
import { readBudget } from '../src/workbook/budget-inputs'
import { cellAt } from '../src/workbook/xlsx'
import { madeUp, type Variant } from './helpers/made-up'

/** As the engine tests: a millionth of a dollar, well inside half a cent. */
const CLOSE = 1e-6

describe.each<Variant>(['base', 'ready'])('the made-up workbook (%s) against Excel', (variant) => {
  const wb = madeUp(variant)
  const { inputs, problems } = readBudget(wb.workbook)
  const f = runBudget(inputs)
  const nw = f.netWorth
  /** Excel's stored figure, or null where the sheet shows "" (a blank figure). */
  const excel = (ref: string): number | null => {
    const v = cellAt(wb.workbook, ref)?.value
    if (v === undefined || v === '') return null
    if (typeof v !== 'number') throw new Error(`${ref}: ${JSON.stringify(v)}`)
    return v
  }
  const same = (ref: string, ours: number | null) => {
    const theirs = excel(ref)
    if (ours === null || theirs === null) {
      if (ours !== theirs) throw new Error(`${ref}: RJPACC ${ours}, Excel ${theirs}`)
      return
    }
    if (Math.abs(ours - theirs) >= CLOSE) throw new Error(`${ref}: RJPACC ${ours}, Excel ${theirs}`)
  }

  it('reads the sheet with nothing to list', () => {
    expect(problems.filter((p) => /NetWorth|Investing|Summary!B28/.test(p))).toEqual([])
  })

  it('reads the month-ends with any balance, in the trackers’ year (Summary B28)', () => {
    expect(inputs.netWorth?.monthEnds.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05'])
    expect(inputs.netWorth?.monthEnds[4]).toMatchObject({ otherDebts: null })
  })

  it('the settlement row: price, loan and cash from Purchase, ETFs from Investing, super and other debts typed in (B5:G5)', () => {
    const s = nw.rows.find((r) => r.kind === 'settlement')!
    expect(s.estimated).toBe(true)
    const cols = ['B', 'C', 'D', 'E', 'F', 'G'] as const
    const keys = ['property', 'loan', 'cash', 'etfs', 'super', 'otherDebts'] as const
    cols.forEach((c, i) => same(`NetWorth!${c}5`, s.balances[keys[i]]))
  })

  it('every equity and net worth matches (H5:I17)', () => {
    const settlement = nw.rows.find((r) => r.kind === 'settlement')!
    same('NetWorth!H5', settlement.equity)
    same('NetWorth!I5', settlement.netWorth)
    for (let row = 6; row <= 17; row++) {
      const month = `2027-${String(row - 5).padStart(2, '0')}`
      const r = nw.rows.find((x) => x.month === month)
      same(`NetWorth!H${row}`, r?.equity ?? null)
      same(`NetWorth!I${row}`, r?.netWorth ?? null)
    }
  })

  it('May has equity but no net worth (other debts blank), so the headline is April’s, up since March', () => {
    expect(excel('NetWorth!H10')).not.toBeNull()
    expect(excel('NetWorth!I10')).toBeNull()
    expect(nw.latest?.month).toBe('2027-04')
    expect(nw.previous?.month).toBe('2027-03')
  })
})
