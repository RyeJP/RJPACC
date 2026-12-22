// Step 17: the offset account in budget.json (src/data/offset.ts and
// budget-file.ts; log §34, D115–D120): the loan's kind, the typed balances
// and what they may hold, the offset on a day (typed, else the reserve, else
// planned), a file from before step 17, the workbook import keeping it all,
// and the figures the Loan page shows. Made-up figures only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { changeSettings, emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import {
  addOffsetBalance,
  changeOffsetAdd,
  changeOffsetBalance,
  offsetAddProblem,
  offsetBalanceProblems,
  offsetBalancesOf,
  offsetFigures,
  offsetOn,
  removeOffsetBalance,
} from '../src/data/offset'
import { settle } from '../src/data/purchase'
import { addEntry } from '../src/data/reserve'
import type { BudgetFile } from '../src/data/types'
import { offsetSchedule, runBudget, scheduleMonth } from '../src/engine'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-06-05T09:00:00.000Z'
const TODAY = '2027-06-10'
const SETTLED = { date: '2027-02-14', loan: 455_000, cashKept: 15_000, rate: 0.0612, repayment: 2_965.4 }

function imported(file: string = MADE_UP_FILES.base): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(file))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}
const reread = (b: BudgetFile): BudgetFile => {
  const p = parseBudget(serialize(b))
  if (!p.ok) throw new Error(p.problem)
  return p.file
}
/** budget.json's text changed by hand. */
function edited(b: BudgetFile, change: (o: Record<string, any>) => void) {
  const o = JSON.parse(serialize(b))
  change(o)
  return parseBudget(JSON.stringify(o))
}
/** The made-up budget, settled on 14 February 2027 with $15,000 kept, with an offset. */
const settledWithOffset = () => changeSettings(settle(imported(), SETTLED, TODAY, T0), { loanKind: 'offset' }, T0)
const figuresOf = (b: BudgetFile) => runBudget(toInputs(b))

describe("budget.json's offset", () => {
  it('a new budget has a redraw, nothing added each month and no balances, and reads back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.settings.loanKind).toBe('redraw')
    expect(b.offset).toEqual({ id: 'offset', changed: T0, addEachMonth: null })
    expect(b.offsetBalances).toEqual([])
    const withAll = addOffsetBalance(changeOffsetAdd(settle(changeSettings(b, { loanKind: 'offset' }, T1), SETTLED, TODAY, T1), 250, T1), { date: '2027-05-31', amount: 21_400.5 }, TODAY, T1)
    expect(serialize(reread(withAll))).toBe(serialize(withAll))
  })

  it('a file from before step 17 reads as a redraw, with nothing added and no balances (D115)', () => {
    const p = edited(imported(), (o) => {
      delete o.settings.loanKind
      delete o.offset
      delete o.offsetBalances
    })
    expect(p.ok).toBe(true)
    if (!p.ok) return
    expect(p.file.settings.loanKind).toBe('redraw')
    expect(p.file.offset.addEachMonth).toBeNull()
    expect(p.file.offsetBalances).toEqual([])
  })

  it.each([
    ['a loan kind it doesn\'t know', (o: Record<string, any>) => (o.settings.loanKind = 'interest-only'), 'loanKind'],
    ['an amount added below 0', (o: Record<string, any>) => (o.offset.addEachMonth = -1), 'addEachMonth'],
    ['a balance below 0', (o: Record<string, any>) => (o.offsetBalances = [{ id: 'a', changed: T0, date: '2027-03-01', amount: -1 }]), 'amount'],
    ['a balance without a date', (o: Record<string, any>) => (o.offsetBalances = [{ id: 'a', changed: T0, date: 'soon', amount: 1 }]), 'date'],
    [
      'two balances on one day',
      (o: Record<string, any>) =>
        (o.offsetBalances = [
          { id: 'a', changed: T0, date: '2027-03-01', amount: 1 },
          { id: 'b', changed: T0, date: '2027-03-01', amount: 2 },
        ]),
      'second balance on the same day',
    ],
  ])('a file with %s is refused, saying where', (_, change, where) => {
    const p = edited(imported(), change)
    expect(p.ok).toBe(false)
    if (!p.ok) expect(p.problem).toContain(where)
  })

  it('the workbook import keeps the loan kind, the amount added and the balances (D120)', () => {
    const b = addOffsetBalance(changeOffsetAdd(settledWithOffset(), 300, T1), { date: '2027-05-31', amount: 18_000 }, TODAY, T1)
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.ready))))
    if (!r.ok) throw new Error(r.problem)
    const again = importInto(b, r.read, T1)
    expect(again.settings.loanKind).toBe('offset')
    expect(again.offset).toEqual(b.offset)
    expect(again.offsetBalances).toEqual(b.offsetBalances)
  })
})

describe('offset balances (D116)', () => {
  it("can't be typed before settlement: the offset opens then", () => {
    const b = changeSettings(imported(), { loanKind: 'offset' }, T0)
    expect(offsetBalanceProblems({ date: '2027-05-01', amount: 100 }, b, TODAY).date).toBe('The offset opens at settlement: record the settlement first, on the Purchase page')
    expect(() => addOffsetBalance(b, { date: '2027-05-01', amount: 100 }, TODAY, T1)).toThrow('opens at settlement')
  })

  it('once settled, a day from the settlement to today, one a day, in dollars and cents from 0', () => {
    const b = addOffsetBalance(settledWithOffset(), { date: '2027-04-30', amount: 17_250.25 }, TODAY, T1)
    const problems = (date: string, amount: number | null) => offsetBalanceProblems({ date, amount }, b, TODAY)
    expect(problems('2027-06-10', 1)).toEqual({})
    expect(problems('2027-02-14', 0)).toEqual({})
    expect(problems('2027-06-11', 1).date).toBe('Not after today: a balance is what the bank said')
    expect(problems('2027-02-13', 1).date).toBe('Not before settlement: the offset opens then')
    expect(problems('2027-04-30', 1).date).toBe('There’s already a balance on that day: open it from the list to change it')
    expect(problems('', 1).date).toBe('A date is needed')
    expect(problems('2027-05-01', null).amount).toBe('An amount is needed')
    expect(problems('2027-05-01', -0.01).amount).toBe("A balance can't be below zero")
    expect(problems('2027-05-01', 1.005).amount).toBe('Dollars and cents: at most two decimals')
    // The balance itself, opened and saved on its own day, is fine.
    expect(offsetBalanceProblems({ date: '2027-04-30', amount: 17_250.25 }, b, TODAY, b.offsetBalances[0].id)).toEqual({})
  })

  it('are added, changed and deleted, a deletion going on the removed list (D52), and listed newest first', () => {
    let b = addOffsetBalance(settledWithOffset(), { date: '2027-03-31', amount: 16_000 }, TODAY, T1)
    b = addOffsetBalance(b, { date: '2027-05-31', amount: 19_500 }, TODAY, T1)
    expect(offsetBalancesOf(b).map((x) => x.date)).toEqual(['2027-05-31', '2027-03-31'])
    const id = b.offsetBalances[0].id
    b = changeOffsetBalance(b, id, { date: '2027-04-01', amount: 16_100 }, TODAY, T1)
    expect(b.offsetBalances[0]).toMatchObject({ id, date: '2027-04-01', amount: 16_100, changed: T1 })
    b = removeOffsetBalance(b, id, T1)
    expect(b.offsetBalances.map((x) => x.date)).toEqual(['2027-05-31'])
    expect(b.removed.at(-1)).toEqual({ id, list: 'offsetBalances', changed: T1 })
    expect(reread(b).removed.at(-1)).toEqual({ id, list: 'offsetBalances', changed: T1 })
  })
})

describe('the amount added each month (D119)', () => {
  it('is blank, or from $0 in dollars and cents', () => {
    expect(offsetAddProblem(null)).toBeNull()
    expect(offsetAddProblem(0)).toBeNull()
    expect(offsetAddProblem(450.5)).toBeNull()
    expect(offsetAddProblem(-1)).toBe("An amount can't be below zero")
    expect(offsetAddProblem(1.001)).toBe('Dollars and cents: at most two decimals')
    expect(offsetAddProblem(100_000_001)).toBe('At most $100,000,000 a month')
    expect(() => changeOffsetAdd(emptyBudget('2027-01-01', T0), -1, T1)).toThrow('below zero')
    expect(changeOffsetAdd(emptyBudget('2027-01-01', T0), 500, T1).offset).toEqual({ id: 'offset', changed: T1, addEachMonth: 500 })
  })
})

describe('the offset on a day (D117)', () => {
  it('before settlement: planned, the cash the purchase keeps', () => {
    const b = changeSettings(imported(), { loanKind: 'offset' }, T0)
    const f = figuresOf(b)
    expect(offsetOn(b, f.loan, TODAY)).toEqual({ amount: Math.max(0, f.loan.cashKept), from: 'planned', date: null })
  })

  it("once settled, before any balance is typed: the reserve's balance then, the cash kept and the ledger's entries to that day", () => {
    let b = settledWithOffset()
    // The made-up workbook's own ledger entries are dated at tracking start's month; take them out for clear figures.
    b = { ...b, reserve: [] }
    b = addEntry(b, { date: '2027-03-01', what: 'Top-up', cashIn: 1_200, cashOut: 0 }, TODAY, T1)
    b = addEntry(b, { date: '2027-04', what: 'Top-up', cashIn: 800, cashOut: 0 }, TODAY, T1)
    b = addEntry(b, { date: '2027-05-20', what: 'Car repair', cashIn: 0, cashOut: 650.4 }, TODAY, T1)
    const f = figuresOf(b)
    expect(offsetOn(b, f.loan, '2027-02-14')).toEqual({ amount: 15_000, from: 'reserve', date: null })
    expect(offsetOn(b, f.loan, '2027-03-01').amount).toBe(16_200)
    // An entry for a whole month counts from its 1st.
    expect(offsetOn(b, f.loan, '2027-04-01').amount).toBe(17_000)
    expect(offsetOn(b, f.loan, '2027-05-19').amount).toBe(17_000)
    expect(offsetOn(b, f.loan, TODAY).amount).toBe(16_349.6)
  })

  it("a balance left before a settlement corrected to a later day isn't counted", async () => {
    const { changeSettlement } = await import('../src/data/purchase')
    const { balanceCounts } = await import('../src/data/offset')
    let b: BudgetFile = { ...settledWithOffset(), reserve: [] }
    b = addOffsetBalance(b, { date: '2027-02-20', amount: 30_000 }, TODAY, T1)
    b = changeSettlement(b, { ...SETTLED, date: '2027-03-01' }, TODAY, T1)
    expect(balanceCounts(b, b.offsetBalances[0])).toBe(false)
    expect(offsetOn(b, figuresOf(b).loan, TODAY)).toEqual({ amount: 15_000, from: 'reserve', date: null })
  })

  it('a typed balance is used from its day on; before it, the reserve still counts', () => {
    let b: BudgetFile = { ...settledWithOffset(), reserve: [] }
    b = addOffsetBalance(b, { date: '2027-04-15', amount: 22_000 }, TODAY, T1)
    b = addOffsetBalance(b, { date: '2027-05-31', amount: 24_500.75 }, TODAY, T1)
    const f = figuresOf(b)
    expect(offsetOn(b, f.loan, '2027-04-14')).toEqual({ amount: 15_000, from: 'reserve', date: null })
    expect(offsetOn(b, f.loan, '2027-04-15')).toEqual({ amount: 22_000, from: 'typed', date: '2027-04-15' })
    expect(offsetOn(b, f.loan, TODAY)).toEqual({ amount: 24_500.75, from: 'typed', date: '2027-05-31' })
  })
})

describe('the figures the Loan page shows (D118, D119)', () => {
  it('before settlement: months are numbers, the planned offset held, the amount added from month 2', () => {
    const b = changeOffsetAdd(changeSettings(imported(), { loanKind: 'offset' }, T0), 400, T1)
    const f = figuresOf(b)
    const o = offsetFigures(b, f, TODAY)
    const planned = Math.max(0, f.loan.cashKept)
    expect(o.today).toEqual({ amount: planned, from: 'planned', date: null })
    expect(o.held.rows.slice(0, 3).map((r) => r.offset)).toEqual([planned, planned, planned])
    expect(o.added!.rows.slice(0, 3).map((r) => r.offset)).toEqual([planned, planned + 400, planned + 800])
    expect(o.add).toBe(400)
    expect(o.repayments).toBe(0)
    expect(o.owedNow).toBe(f.schedule.start.balance)
    expect(o.savingNow).toBeCloseTo((Math.min(f.schedule.start.balance, planned) * f.schedule.start.rate) / 12, 10)
    expect(o.savedSoFar).toBeNull()
    // Nothing added: no what-if copy.
    expect(offsetFigures(changeOffsetAdd(b, null, T1), f, TODAY).added).toBeNull()
  })

  it('once settled: past months as recorded, from next month today’s offset held plus the amount added', () => {
    let b: BudgetFile = { ...settledWithOffset(), reserve: [] }
    b = addOffsetBalance(b, { date: '2027-04-15', amount: 22_000 }, TODAY, T1)
    b = addOffsetBalance(b, { date: '2027-06-01', amount: 25_000 }, TODAY, T1)
    b = changeOffsetAdd(b, 1_000, T1)
    const f = figuresOf(b)
    const s = f.schedule.start
    const o = offsetFigures(b, f, TODAY)
    // Month 1 is March 2027, the month after settlement.
    expect(scheduleMonth(s, 1)).toBe('2027-03')
    const offsets = (sch: typeof o.held) => sch.rows.slice(0, 6).map((r) => r.offset)
    // March and April start from the reserve (no balance yet on the 1st); May from 15 April's; June (this month) from 1 June's;
    // July on, today's ($25,000) held, or plus $1,000 for each month after this one.
    expect(offsets(o.held)).toEqual([15_000, 15_000, 22_000, 25_000, 25_000, 25_000])
    expect(offsets(o.added!)).toEqual([15_000, 15_000, 22_000, 25_000, 26_000, 27_000])
    expect(o.today).toEqual({ amount: 25_000, from: 'typed', date: '2027-06-01' })
    // Repayments on the 14th: March, April and May are made by 10 June; June's isn't yet.
    expect(o.repayments).toBe(3)
    expect(o.owedNow).toBe(o.held.rows[2].closing)
    expect(o.savedSoFar).toBeCloseTo(o.held.rows.slice(0, 3).reduce((sum, r) => sum + r.baseInterest - r.interest, 0), 10)
    expect(o.savedSoFar!).toBeGreaterThan(0)
    expect(o.savingNow).toBeCloseTo((25_000 * SETTLED.rate) / 12, 10)
    // The same as the engine with those offsets.
    const expected = offsetSchedule(s, (m) => [15_000, 15_000, 22_000, 25_000][m - 1] ?? 25_000)
    expect(o.held.results).toEqual(expected.results)
  })
})
