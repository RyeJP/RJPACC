// Step 14: net worth in budget.json (src/data/networth.ts and budget-file.ts):
// the month-ends and the settlement row's boxes, what each may hold, the
// suggestion for a new one (D96), and the NetWorth sheet coming in from the
// workbook (D49, D98): with the whole import, and alone, for the page's offer.
// Made-up workbooks only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, isEmpty, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import {
  addMonthEnd,
  bringInNetWorth,
  changeMonthEnd,
  changeSettlementBalances,
  declineNetWorthOffer,
  monthEndProblem,
  monthEndProblems,
  offersNetWorth,
  removeMonthEnd,
  suggestedBalances,
  suggestedMonth,
  type MonthEndFields,
} from '../src/data/networth'
import { settle } from '../src/data/purchase'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { fromWorkbook, netWorthFromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-06-05T09:00:00.000Z'
const TODAY = '2027-06-10'

function imported(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}
const reread = (b: BudgetFile): BudgetFile => {
  const p = parseBudget(serialize(b))
  if (!p.ok) throw new Error(p.problem)
  return p.file
}
/** budget.json's text changed by hand. */
function edited(b: BudgetFile, change: (o: Record<string, unknown>) => void) {
  const o = JSON.parse(serialize(b))
  change(o)
  return parseBudget(JSON.stringify(o))
}
const JUNE: MonthEndFields = { month: '2027-06', property: 550_000, loan: 456_800.15, cash: 17_000, etfs: 2_750, super: 51_900, otherDebts: 2_500 }

describe("budget.json's net worth", () => {
  it('starts with no month-ends, the settlement’s boxes blank, not yet offered, and reads back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.netWorth).toEqual({ id: 'netWorth', changed: T0, etfs: null, super: null, otherDebts: null, offered: false })
    expect(b.monthEnds).toEqual([])
    expect(offersNetWorth(b)).toBe(true)
    expect(serialize(reread(b))).toBe(serialize(b))
  })

  it('a file from before step 14 has none: read as blank and not yet offered', () => {
    const p = edited(imported(), (o) => {
      delete o.netWorth
      delete o.monthEnds
    })
    expect(p.ok).toBe(true)
    if (!p.ok) return
    expect(p.file.monthEnds).toEqual([])
    expect(p.file.netWorth).toMatchObject({ etfs: null, super: null, otherDebts: null, offered: false })
    expect(offersNetWorth(p.file)).toBe(true)
  })

  it('refuses a balance below 0, a month that isn’t one, or two rows for a month', () => {
    const b = imported()
    const bad: ((o: Record<string, any>) => void)[] = [
      (o) => (o.monthEnds[0].cash = -1),
      (o) => (o.monthEnds[0].month = '2027-13'),
      (o) => (o.monthEnds[1].month = o.monthEnds[0].month),
      (o) => (o.netWorth.super = -5),
      (o) => (o.netWorth.offered = 'yes'),
    ]
    for (const change of bad) expect(edited(b, change).ok).toBe(false)
    expect(serialize(reread(b))).toBe(serialize(b))
  })
})

describe('the whole import (D98)', () => {
  it('brings in the month-ends and the settlement’s boxes, and the page doesn’t offer them again', () => {
    const b = imported()
    expect(b.monthEnds.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05'])
    expect(b.monthEnds[0]).toMatchObject({ property: 545_000, loan: 459_120.4, cash: 13_150, etfs: 2_540, super: 48_620, otherDebts: 3_320, changed: T0 })
    expect(b.netWorth).toMatchObject({ etfs: 2_500, super: 48_000, otherDebts: 3_500, offered: true })
    expect(offersNetWorth(b)).toBe(false)
    expect(toInputs(b).netWorth?.monthEnds).toHaveLength(5)
  })

  it('a second import replaces them, the old ones onto the removed list', () => {
    const b = addMonthEnd(imported(), JUNE, TODAY, T1)
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
    if (!r.ok) throw new Error(r.problem)
    const again = importInto(b, r.read, T1)
    expect(again.monthEnds.map((m) => m.month)).not.toContain('2027-06')
    expect(again.removed.filter((x) => x.list === 'monthEnds').map((x) => x.id).sort()).toEqual(b.monthEnds.map((m) => m.id).sort())
  })

  it('a budget with only a month-end isn’t empty: an import keeps it as budget.before-import.json first', () => {
    const b = addMonthEnd(emptyBudget('2027-01-01', T0), JUNE, TODAY, T1)
    expect(isEmpty(b)).toBe(false)
  })
})

describe('a month-end’s boxes (D94, D95)', () => {
  const b = imported()

  it('takes a month up to this one, not one another row has, and balances from 0 to the cent', () => {
    expect(monthEndProblem(JUNE, b, TODAY)).toBeNull()
    expect(monthEndProblems({ ...JUNE, month: '2027-07' }, b, TODAY).month).toMatch(/Not after this month/)
    expect(monthEndProblems({ ...JUNE, month: '2027-05' }, b, TODAY).month).toMatch(/May 2027 already has a row/)
    expect(monthEndProblems({ ...JUNE, month: '' }, b, TODAY).month).toMatch(/A month/)
    expect(monthEndProblems({ ...JUNE, cash: -1 }, b, TODAY).cash).toMatch(/below zero/)
    expect(monthEndProblems({ ...JUNE, super: 1.005 }, b, TODAY).super).toMatch(/two decimals/)
    expect(monthEndProblems({ month: '2027-06', property: null, loan: null, cash: null, etfs: null, super: null, otherDebts: null }, b, TODAY).row).toMatch(/At least one/)
    // Any box may be blank.
    expect(monthEndProblem({ ...JUNE, otherDebts: null }, b, TODAY)).toBeNull()
  })

  it('a row brought in for a month after this one, or with a figure finer than cents, saves unchanged', () => {
    const may = b.monthEnds[4]
    const odd = { ...b, monthEnds: b.monthEnds.map((m) => (m.id === may.id ? { ...m, loan: 457_325.123 } : m)) }
    expect(monthEndProblem({ ...may, loan: 457_325.123 }, odd, '2027-01-10', may.id)).toBeNull()
    expect(monthEndProblems({ ...may, loan: 457_325.124 }, odd, '2027-01-10', may.id).loan).toMatch(/two decimals/)
    expect(monthEndProblems({ ...may, month: '2027-06' }, odd, '2027-01-10', may.id).month).toMatch(/Not after/)
  })

  it('adds, changes and removes one; the removed onto the removed list, the offer answered', () => {
    const fresh = emptyBudget('2027-01-01', T0)
    const added = addMonthEnd(fresh, JUNE, TODAY, T1)
    expect(added.monthEnds).toHaveLength(1)
    expect(added.monthEnds[0]).toMatchObject({ ...JUNE, changed: T1 })
    expect(added.netWorth.offered).toBe(true)
    const id = added.monthEnds[0].id
    const changed = changeMonthEnd(added, id, { ...JUNE, cash: 18_000 }, TODAY, T1)
    expect(changed.monthEnds[0].cash).toBe(18_000)
    const gone = removeMonthEnd(changed, id, T1)
    expect(gone.monthEnds).toEqual([])
    expect(gone.removed).toContainEqual({ id, list: 'monthEnds', changed: T1 })
    expect(offersNetWorth(gone)).toBe(false)
    expect(() => addMonthEnd(added, JUNE, TODAY, T1)).toThrow(/already has a row/)
    expect(serialize(reread(changed))).toBe(serialize(changed))
  })

  it('the settlement row’s own boxes: from 0, blank allowed', () => {
    const b2 = changeSettlementBalances(emptyBudget('2027-01-01', T0), { etfs: 0, super: 40_000.5, otherDebts: null }, T1)
    expect(b2.netWorth).toMatchObject({ etfs: 0, super: 40_000.5, otherDebts: null, offered: true, changed: T1 })
    expect(() => changeSettlementBalances(b2, { etfs: -1, super: null, otherDebts: null }, T1)).toThrow(/below zero/)
  })
})

describe('a new month-end’s suggestion (D96)', () => {
  it('the month: after the newest, never after this month, stepping back past a month with a row', () => {
    const b = imported()
    expect(suggestedMonth(b, null, TODAY)).toBe('2027-06')
    // This month (May) has a row, and so has every month back to the first: May, which the dialog says has one.
    expect(suggestedMonth(b, null, '2027-05-20')).toBe('2027-05')
    // A gap (no March): back to it.
    expect(suggestedMonth({ ...b, monthEnds: b.monthEnds.filter((m) => m.month !== '2027-03') }, null, '2027-05-20')).toBe('2027-03')
    const none = emptyBudget('2027-01-01', T0)
    expect(suggestedMonth(none, null, TODAY)).toBe('2027-05')
    expect(suggestedMonth(none, '2027-02-14', TODAY)).toBe('2027-02')
  })

  it('the boxes: the row before, the loan as scheduled once settled', () => {
    // Settled 14 February: $455,000 at 6% (0.5% a month), the bank's $2,950; month 1 is March.
    const b = settle(imported(), { date: '2027-02-14', loan: 455_000, cashKept: 12_000, rate: 0.06, repayment: 2_950 }, TODAY, T1)
    const f = runBudget(toInputs(b))
    const may = b.monthEnds[4]
    const june = suggestedBalances('2027-06', f)
    expect(june).toMatchObject({ property: may.property, cash: may.cash, etfs: may.etfs, super: may.super, otherDebts: null })
    // March to June: four repayments.
    let owed = 455_000
    for (let i = 0; i < 4; i++) owed = owed * 1.005 - 2_950
    // To the cent, so Add takes it as it is.
    expect(june.loan).toBe(Math.round(owed * 100) / 100)
    expect(monthEndProblem({ month: '2027-06', ...june, otherDebts: 2_500 }, b, TODAY)).toBeNull()
    // Settlement's month: the row before is the settlement, with what's owed at settlement and the cash kept.
    expect(suggestedBalances('2027-02', f)).toMatchObject({ loan: 455_000, cash: 12_000, etfs: b.netWorth.etfs })
    // Before settlement: the row before's loan, nothing scheduled (January: no row before it).
    expect(suggestedBalances('2027-01', f).loan).toBeNull()
  })

  it('nothing before the first row: every box blank, the loan as scheduled', () => {
    const b = settle(emptyBudget('2027-01-01', T0), { date: '2027-02-14', loan: 455_000, cashKept: 12_000, rate: 0.06, repayment: 2_950 }, TODAY, T1)
    const f = runBudget(toInputs(b))
    // The settlement row is the row before February's end: the cash kept, the loan at settlement.
    expect(suggestedBalances('2027-02', f)).toMatchObject({ property: null, loan: 455_000, cash: 12_000, etfs: null })
    expect(suggestedBalances('2027-01', f)).toEqual({ property: null, loan: null, cash: null, etfs: null, super: null, otherDebts: null })
  })

  it('settled on a month’s last day: that month starts from the settlement row', () => {
    const b = settle(emptyBudget('2027-01-01', T0), { date: '2027-03-31', loan: 455_000, cashKept: 12_000, rate: 0.06, repayment: 2_950 }, TODAY, T1)
    const f = runBudget(toInputs(b))
    expect(suggestedMonth(b, '2027-03-31', TODAY)).toBe('2027-03')
    expect(suggestedBalances('2027-03', f)).toMatchObject({ loan: 455_000, cash: 12_000 })
  })
})

describe("the page's offer (D49, D98)", () => {
  const bytes = new Uint8Array(readFileSync(MADE_UP_FILES.base))

  it('reads the NetWorth sheet alone, with Investing’s opening ETF value', () => {
    const r = netWorthFromWorkbook(bytes)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.netWorth.monthEnds).toHaveLength(5)
    expect(r.netWorth.settlement).toEqual({ etfs: 2_500, super: 48_000, otherDebts: 3_500 })
    expect(r.problems).toEqual([])
  })

  it('refuses a file that isn’t the workbook', () => {
    expect(netWorthFromWorkbook(new Uint8Array([1, 2, 3])).ok).toBe(false)
  })

  it('brings them in, or is declined; either way not offered again', () => {
    const r = netWorthFromWorkbook(bytes)
    if (!r.ok) throw new Error(r.problem)
    const b = emptyBudget('2027-01-01', T0)
    const brought = bringInNetWorth(b, r.netWorth, T1)
    expect(brought.monthEnds).toHaveLength(5)
    expect(brought.netWorth).toMatchObject({ etfs: 2_500, offered: true })
    expect(offersNetWorth(brought)).toBe(false)
    expect(offersNetWorth(declineNetWorthOffer(b, T1))).toBe(false)
  })
})
