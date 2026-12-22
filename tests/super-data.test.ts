// Step 15b: super in budget.json (src/data/superannuation.ts and
// budget-file.ts; log §30, D104–D110): the household's inflation, each
// person's settings and balances, what each may hold, a file from before step
// 15b, the partner's removal, the workbook import keeping super, and Net
// worth's Add a month-end suggesting the people's super added up (D108).
// Made-up figures only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addPartner, cantRemove, emptyBudget, importInto, parseBudget, removeRecord, serialize, toInputs } from '../src/data/budget-file'
import { addMonthEnd, suggestedBalances, suggestedSuper } from '../src/data/networth'
import {
  addSuperBalance,
  balancesOf,
  bornProblem,
  changeInflation,
  changeSuperBalance,
  changeSuperSetting,
  inflationProblem,
  removeSuperBalance,
  superAt,
  superBalanceProblems,
  superFor,
  superProblem,
  superSettingsOf,
  superSumAt,
} from '../src/data/superannuation'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { NEW_SUPER_SETTINGS } from '../src/engine/types'
import { RILEY } from '../src/workbook/budget-inputs'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-06-05T09:00:00.000Z'
const TODAY = '2027-06-10'
const R = RILEY.id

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
/** Riley and a partner, Sam (made up), with a balance each. */
function twoPeople(): { b: BudgetFile; sam: string } {
  let b = addPartner(emptyBudget('2027-01-01', T0), 'Sam', T0)
  const sam = b.people[1].id
  b = addSuperBalance(b, { person: R, date: '2027-03-15', amount: 48_250.4 }, TODAY, T1)
  b = addSuperBalance(b, { person: R, date: '2027-05-20', amount: 51_020.15 }, TODAY, T1)
  b = addSuperBalance(b, { person: sam, date: '2027-04-02', amount: 33_100.25 }, TODAY, T1)
  return { b, sam }
}

describe("budget.json's super", () => {
  it('starts with inflation at 2.5%, no one’s settings and no balances, and reads back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.super).toEqual({ id: 'super', changed: T0, inflation: 0.025 })
    expect(b.superPeople).toEqual([])
    expect(b.superBalances).toEqual([])
    expect(superSettingsOf(b, R)).toEqual(NEW_SUPER_SETTINGS)
    const { b: two, sam } = twoPeople()
    const changed = changeSuperSetting(changeSuperSetting(changeInflation(two, 0.03, T1), R, 'born', '1990-06', TODAY, T1), sam, 'annualReturn', 0.065, TODAY, T1)
    expect(reread(changed)).toEqual(changed)
  })

  it('a file from before step 15b has none: read as inflation at 2.5%, the starting settings, no balances', () => {
    const p = edited(emptyBudget('2027-01-01', T0), (o) => {
      delete o.super
      delete o.superPeople
      delete o.superBalances
    })
    if (!p.ok) throw new Error(p.problem)
    expect(p.file.super.inflation).toBe(0.025)
    expect(p.file.superPeople).toEqual([])
    expect(p.file.superBalances).toEqual([])
    expect(superSettingsOf(p.file, R)).toEqual({ ...NEW_SUPER_SETTINGS, retireAge: 67, employerRate: 0.12 })
  })

  it('refuses what a box can’t hold, a person who isn’t one of the people, and a second record or balance', () => {
    const { b } = twoPeople()
    const withRiley = changeSuperSetting(b, R, 'salary', 80_000, TODAY, T1)
    const bad: ((o: Record<string, any>) => void)[] = [
      (o) => (o.super.inflation = 0.25),
      (o) => (o.superPeople[0].retireAge = 49),
      (o) => (o.superPeople[0].retireAge = 67.5),
      (o) => (o.superPeople[0].employerRate = 1.1),
      (o) => (o.superPeople[0].annualReturn = -1),
      (o) => (o.superPeople[0].salaryGrowth = 0.25),
      (o) => (o.superPeople[0].salary = -1),
      (o) => (o.superPeople[0].born = '1899-12'),
      (o) => (o.superPeople[0].born = '1990-6'),
      (o) => (o.superPeople[0].person = 'someone'),
      (o) => o.superPeople.push({ ...o.superPeople[0], id: 'another' }),
      (o) => (o.superBalances[0].amount = -1),
      (o) => (o.superBalances[0].date = '2027-03'),
      (o) => (o.superBalances[0].person = 'shared'),
      (o) => o.superBalances.push({ ...o.superBalances[0], id: 'another' }),
    ]
    for (const change of bad) expect(edited(withRiley, change).ok).toBe(false)
    // The edges are fine.
    const fine = edited(withRiley, (o: Record<string, any>) => {
      o.super.inflation = null
      Object.assign(o.superPeople[0], { retireAge: 80, employerRate: 1, annualReturn: -0.99, salaryGrowth: -0.2, born: '1900-01', fees: null })
    })
    expect(fine.ok).toBe(true)
  })
})

describe("a person's settings", () => {
  it('the first change makes their record from the starting settings; later ones change it', () => {
    const b0 = emptyBudget('2027-01-01', T0)
    const b1 = changeSuperSetting(b0, R, 'born', '1990-06', TODAY, T1)
    expect(b1.superPeople).toHaveLength(1)
    expect(b1.superPeople[0]).toMatchObject({ person: R, changed: T1, ...NEW_SUPER_SETTINGS, born: '1990-06' })
    const b2 = changeSuperSetting(b1, R, 'retireAge', 60, TODAY, '2027-06-06T09:00:00.000Z')
    expect(b2.superPeople).toHaveLength(1)
    expect(superSettingsOf(b2, R)).toEqual({ ...NEW_SUPER_SETTINGS, born: '1990-06', retireAge: 60 })
    expect(b2.superPeople[0].changed).toBe('2027-06-06T09:00:00.000Z')
    // Blank again: kept blank.
    expect(superSettingsOf(changeSuperSetting(b2, R, 'employerRate', null, TODAY, T1), R).employerRate).toBeNull()
  })

  it('each box’s checks (D110)', () => {
    expect(bornProblem(null, TODAY)).toBeNull()
    expect(bornProblem('1990-06', TODAY)).toBeNull()
    expect(bornProblem('2027-06', TODAY)).toBeNull()
    expect(bornProblem('2027-07', TODAY)).toMatch(/not after this month/)
    expect(bornProblem('1899-12', TODAY)).toMatch(/from 1900/)
    expect(bornProblem('June 1990', TODAY)).toMatch(/A month/)
    expect(superProblem('retireAge', 67)).toBeNull()
    expect(superProblem('retireAge', 49)).toMatch(/50 to 80/)
    expect(superProblem('retireAge', 67.5)).toMatch(/whole number/)
    expect(superProblem('salary', 0)).toBeNull()
    expect(superProblem('salary', -1)).toMatch(/below zero/)
    expect(superProblem('fees', 100_000_001)).toMatch(/100,000,000/)
    expect(superProblem('employerRate', 1.01)).toMatch(/0% to 100%/)
    expect(superProblem('annualReturn', -0.995)).toMatch(/−99% to 100%/)
    expect(superProblem('salaryGrowth', 0.21)).toMatch(/−20% to 20%/)
    expect(superProblem('salaryGrowth', null)).toBeNull()
    expect(inflationProblem(0.025)).toBeNull()
    expect(inflationProblem(-0.11)).toMatch(/−10% to 20%/)
  })

  it('refuses a value a box can’t hold, or someone who isn’t one of the people, changing nothing', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(() => changeSuperSetting(b, R, 'retireAge', 90, TODAY, T1)).toThrow(/50 to 80/)
    expect(() => changeSuperSetting(b, R, 'born', '2030-01', TODAY, T1)).toThrow(/not after this month/)
    expect(() => changeSuperSetting(b, 'nobody', 'salary', 1, TODAY, T1)).toThrow(/one of the people/)
    expect(() => changeInflation(b, 0.5, T1)).toThrow(/−10% to 20%/)
  })
})

describe("a person's balances", () => {
  it('added, newest first, changed and removed onto the removed list', () => {
    const { b, sam } = twoPeople()
    expect(balancesOf(b, R).map((x) => x.date)).toEqual(['2027-05-20', '2027-03-15'])
    expect(balancesOf(b, sam).map((x) => x.amount)).toEqual([33_100.25])
    const id = balancesOf(b, R)[0].id
    const changed = changeSuperBalance(b, id, { person: R, date: '2027-05-31', amount: 51_500 }, TODAY, '2027-06-06T09:00:00.000Z')
    expect(changed.superBalances.find((x) => x.id === id)).toMatchObject({ date: '2027-05-31', amount: 51_500, changed: '2027-06-06T09:00:00.000Z' })
    const removed = removeSuperBalance(changed, id, T1)
    expect(balancesOf(removed, R)).toHaveLength(1)
    expect(removed.removed.at(-1)).toEqual({ id, list: 'superBalances', changed: T1 })
  })

  it('each box’s checks: whose, a day up to today and not one they have, an amount to the cent', () => {
    const { b } = twoPeople()
    const ok = { person: R, date: '2027-06-01', amount: 52_000 }
    expect(superBalanceProblems(ok, b, TODAY)).toEqual({})
    expect(superBalanceProblems({ ...ok, person: 'nobody' }, b, TODAY).person).toBeDefined()
    expect(superBalanceProblems({ ...ok, date: '2027-06-11' }, b, TODAY).date).toMatch(/Not after today/)
    expect(superBalanceProblems({ ...ok, date: '' }, b, TODAY).date).toMatch(/date is needed/)
    expect(superBalanceProblems({ ...ok, date: '2027-05-20' }, b, TODAY).date).toMatch(/Riley already has a balance on that day/)
    expect(superBalanceProblems({ ...ok, amount: null }, b, TODAY).amount).toMatch(/needed/)
    expect(superBalanceProblems({ ...ok, amount: -5 }, b, TODAY).amount).toMatch(/below zero/)
    expect(superBalanceProblems({ ...ok, amount: 10.005 }, b, TODAY).amount).toMatch(/two decimals/)
    expect(superBalanceProblems({ ...ok, amount: 0 }, b, TODAY)).toEqual({})
    // The same day for the other person is fine; so is a balance's own day when changing it.
    const own = balancesOf(b, R)[0]
    expect(superBalanceProblems({ ...ok, date: '2027-05-20' }, b, TODAY, own.id)).toEqual({})
    expect(() => addSuperBalance(b, { ...ok, date: '2027-05-20' }, TODAY, T1)).toThrow(/already has a balance/)
  })

  it('a balance already finer than cents (typed into the file) saves unchanged', () => {
    const p = edited(twoPeople().b, (o: Record<string, any>) => (o.superBalances[0].amount = 48_250.405))
    if (!p.ok) throw new Error(p.problem)
    const s = p.file.superBalances[0]
    expect(superBalanceProblems({ person: s.person, date: s.date, amount: s.amount }, p.file, TODAY, s.id)).toEqual({})
  })

  it('the newest by a day, and the people’s added up (D108)', () => {
    const { b, sam } = twoPeople()
    expect(superAt(b, R, '2027-03-14')).toBeNull()
    expect(superAt(b, R, '2027-03-15')!.amount).toBe(48_250.4)
    expect(superAt(b, R, '2027-05-31')!.amount).toBe(51_020.15)
    // End of March: Riley's March balance only (Sam's is April's).
    expect(superSumAt(b, '2027-03-31')).toMatchObject({ total: 48_250.4, parts: [{ person: R }] })
    // End of May: both, to the cent.
    const may = superSumAt(b, '2027-05-31')!
    expect(may.total).toBe(84_120.4)
    expect(may.parts.map((p) => p.person)).toEqual([R, sam])
    expect(superSumAt(b, '2027-02-28')).toBeNull()
  })

  it('each person’s projection starts from their own newest balance, on their own settings', () => {
    let { b, sam } = twoPeople()
    expect(superFor(b, R, TODAY)).toMatchObject({ ok: false, why: 'no-born' })
    b = changeSuperSetting(b, R, 'born', '1990-06', TODAY, T1)
    b = changeSuperSetting(b, sam, 'born', '1993-11', TODAY, T1)
    b = changeSuperSetting(b, sam, 'retireAge', 60, TODAY, T1)
    const riley = superFor(b, R, TODAY)
    const samX = superFor(b, sam, TODAY)
    if (!riley?.ok || !samX?.ok) throw new Error('no projection')
    expect(riley.start).toEqual({ date: '2027-05-20', amount: 51_020.15 })
    expect(riley.retireMonth).toBe('2057-06')
    expect(samX.start).toEqual({ date: '2027-04-02', amount: 33_100.25 })
    expect(samX.retireMonth).toBe('2053-11')
    expect(superFor(emptyBudget('2027-01-01', T0), R, TODAY)).toBeNull()
  })
})

describe('the people, and the workbook import', () => {
  it('the partner can’t be removed while they have super balances; then their settings go with them', () => {
    let { b, sam } = twoPeople()
    b = changeSuperSetting(b, sam, 'salary', 70_000, TODAY, T1)
    expect(cantRemove(b, 'people', sam)).toBe('Sam still has 1 super balance: delete it on the Super page first')
    expect(() => removeRecord(b, 'people', sam, T1)).toThrow(/super balance/)
    b = removeSuperBalance(b, balancesOf(b, sam)[0].id, T1)
    const settingsId = b.superPeople[0].id
    const gone = removeRecord(b, 'people', sam, T1)
    expect(gone.people.map((p) => p.id)).toEqual([R])
    expect(gone.superPeople).toEqual([])
    expect(gone.removed.slice(-2)).toEqual([
      { id: sam, list: 'people', changed: T1 },
      { id: settingsId, list: 'superPeople', changed: T1 },
    ])
    expect(reread(gone)).toEqual(gone)
  })

  it('the workbook import keeps super as it is: it isn’t in the workbook', () => {
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
    if (!r.ok) throw new Error(r.problem)
    let { b } = twoPeople()
    b = changeInflation(changeSuperSetting(b, R, 'born', '1990-06', TODAY, T1), 0.03, T1)
    const after = importInto(b, r.read, '2027-06-07T09:00:00.000Z', TODAY)
    expect(after.super).toEqual(b.super)
    expect(after.superPeople).toEqual(b.superPeople)
    expect(after.superBalances).toEqual(b.superBalances)
  })
})

describe("Net worth's Add a month-end (D108)", () => {
  it('starts Super from the people’s balances by the month’s end, added up; with none, from the row before', () => {
    const { b: two } = twoPeople()
    // A January month-end with its own super, so the fallback has something to fall back to.
    let b = addMonthEnd(two, { month: '2027-01', property: null, loan: null, cash: 9_000, etfs: null, super: 40_000, otherDebts: null }, TODAY, T1)
    const f = runBudget(toInputs(b))
    // February: no one has a balance by its end: the row before's (January's).
    expect(suggestedBalances('2027-02', f, b).super).toBe(40_000)
    // March: Riley has one (15 March) but Sam's first is April's: one person's super doesn't stand for two.
    expect(suggestedBalances('2027-03', f, b).super).toBe(40_000)
    expect(suggestedSuper('2027-03', f, b)).toBeNull()
    // April and May: both, Riley's newest by then and Sam's 2 April.
    expect(suggestedBalances('2027-04', f, b).super).toBe(81_350.65)
    expect(suggestedBalances('2027-05', f, b).super).toBe(84_120.4)
    // With only Riley, Riley's alone.
    const riley = addSuperBalance(emptyBudget('2027-01-01', T0), { person: R, date: '2027-03-15', amount: 48_250.4 }, TODAY, T1)
    expect(suggestedBalances('2027-03', runBudget(toInputs(riley)), riley).super).toBe(48_250.4)
    // Without the budget (as before step 15b): the row before's.
    expect(suggestedBalances('2027-05', f).super).toBe(40_000)
    // The other boxes still come from the row before.
    expect(suggestedBalances('2027-05', f, b).cash).toBe(9_000)
    b = addMonthEnd(b, { month: '2027-05', ...suggestedBalances('2027-05', f, b) }, TODAY, T1)
    expect(b.monthEnds.at(-1)!.super).toBe(84_120.4)
  })

  it('a newer figure on the row before isn’t replaced by older Super-page balances', () => {
    let b = addSuperBalance(emptyBudget('2027-01-01', T0), { person: R, date: '2027-01-10', amount: 40_000 }, TODAY, T1)
    b = addMonthEnd(b, { month: '2027-02', property: null, loan: null, cash: 9_000, etfs: null, super: 45_000, otherDebts: null }, TODAY, T1)
    const f = runBudget(toInputs(b))
    // March: the 10 January balance is older than February's month-end: February's $45,000.
    expect(suggestedBalances('2027-03', f, b).super).toBe(45_000)
    expect(suggestedSuper('2027-03', f, b)).toBeNull()
    // A balance after February's end: the Super page's.
    b = addSuperBalance(b, { person: R, date: '2027-03-05', amount: 46_100 }, TODAY, T1)
    expect(suggestedBalances('2027-03', runBudget(toInputs(b)), b).super).toBe(46_100)
    // A row before with Super blank: the Super page's, however old.
    const blank = addMonthEnd(addSuperBalance(emptyBudget('2027-01-01', T0), { person: R, date: '2027-01-10', amount: 40_000 }, TODAY, T1), { month: '2027-02', property: null, loan: null, cash: 9_000, etfs: null, super: null, otherDebts: null }, TODAY, T1)
    expect(suggestedBalances('2027-03', runBudget(toInputs(blank)), blank).super).toBe(40_000)
  })
})
