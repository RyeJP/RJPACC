// Step 15: Investing's return and monthly amount in budget.json
// (src/data/investing.ts and budget-file.ts), and the Investing sheet coming
// in from the workbook (D49): with the whole import, and alone, for the
// Investing page's offer. Made-up workbooks only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, isEmpty, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { bringInInvesting, changeInvesting, declineInvestingOffer, investingProblem, offersInvesting } from '../src/data/investing'
import type { BudgetFile } from '../src/data/types'
import { NO_INVESTING } from '../src/engine/types'
import { readBudget } from '../src/workbook/budget-inputs'
import { fromWorkbook, investingFromWorkbook } from '../src/workbook/import'
import { readWorkbook, type Workbook } from '../src/workbook/xlsx'
import { madeUp, MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-03-05T09:00:00.000Z'

function imported(file = MADE_UP_FILES.base): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(file))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0, '2027-01-01')
}
const reread = (b: BudgetFile): BudgetFile => {
  const p = parseBudget(serialize(b))
  if (!p.ok) throw new Error(p.problem)
  return p.file
}
/** budget.json's text with the investing record changed by hand (or taken out). */
function withInvesting(b: BudgetFile, change: (i: Record<string, unknown>) => Record<string, unknown> | undefined) {
  const o = JSON.parse(serialize(b))
  o.investing = change(o.investing)
  return parseBudget(JSON.stringify(o))
}

describe("budget.json's Investing boxes", () => {
  it('start blank, not yet offered, and read back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.investing).toEqual({ id: 'investing', changed: T0, ...NO_INVESTING, offered: false })
    const changed = changeInvesting(changeInvesting(b, 'annualReturn', 0.055, T1), 'monthly', 500, T1)
    expect(reread(changed)).toEqual(changed)
  })

  it('a file from before step 15 has none: read as blank and not yet offered', () => {
    const p = withInvesting(imported(), () => undefined)
    if (!p.ok) throw new Error(p.problem)
    expect(p.file.investing).toMatchObject({ ...NO_INVESTING, offered: false })
    expect(offersInvesting(p.file)).toBe(true)
  })

  it('refuses a return outside −99% to 100%, or an amount below 0 or over 100,000,000', () => {
    const b = emptyBudget('2027-01-01', T0)
    for (const bad of [{ annualReturn: -0.995 }, { annualReturn: 1.01 }, { monthly: -1 }, { monthly: 100_000_001 }, { annualReturn: '5%' }]) {
      const p = withInvesting(b, (i) => ({ ...i, ...bad }))
      expect(p.ok).toBe(false)
    }
    expect(withInvesting(b, (i) => ({ ...i, annualReturn: -0.99, monthly: 0 })).ok).toBe(true)
  })

  it('the engine gets the boxes, without the stamps or the offer', () => {
    const b = changeInvesting(emptyBudget('2027-01-01', T0), 'monthly', 450, T1)
    expect(toInputs(b).investing).toEqual({ annualReturn: null, monthly: 450 })
  })
})

describe('the Investing sheet from the workbook', () => {
  const wb = madeUp()

  it("with the whole workbook: the return and monthly amount, the opening ETFs as the settlement row's, and it isn't offered again", () => {
    const b = imported()
    expect(b.investing).toMatchObject({ annualReturn: wb.input('Investing!B6'), monthly: wb.input('Investing!B7'), offered: true })
    expect(b.netWorth.etfs).toBe(wb.input('Investing!B5'))
    expect(offersInvesting(b)).toBe(false)
  })

  it('importing again replaces them, keeping the ID', () => {
    const first = changeInvesting(imported(), 'monthly', 999, T1)
    const r = fromWorkbook(madeUp('ready').workbook)
    if (!r.ok) throw new Error(r.problem)
    const again = importInto(first, r.read, T1, '2027-03-05')
    expect(again.investing).toEqual({ id: first.investing.id, changed: T1, annualReturn: madeUp('ready').input('Investing!B6'), monthly: madeUp('ready').input('Investing!B7'), offered: true })
  })

  it("a budget with only an Investing box filled in isn't empty, so an import keeps a copy first", () => {
    const empty = emptyBudget('2027-01-01', T0)
    expect(isEmpty(changeInvesting(empty, 'monthly', 100, T1))).toBe(false)
    expect(isEmpty(declineInvestingOffer(empty, T1))).toBe(true)
  })

  it("alone, for the page's offer: the same checks, Investing's own odd cells only", () => {
    const ok = investingFromWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.ready)))
    if (!ok.ok) throw new Error(ok.problem)
    expect(ok.investing).toEqual({ annualReturn: madeUp('ready').input('Investing!B6'), monthly: madeUp('ready').input('Investing!B7') })
    expect(ok.problems).toEqual([])
    expect(investingFromWorkbook(new Uint8Array([1, 2, 3])).ok).toBe(false)
  })

  it("lists and leaves blank what the workbook's own checks wouldn't take; a blank stays blank", () => {
    const bad: Workbook = structuredClone(wb.workbook)
    const sheet = bad.sheets.Investing
    sheet.B6 = { ...sheet.B6, value: 1.5 }
    sheet.B7 = { ...sheet.B7, value: -20 }
    const { inputs, problems } = readBudget(bad)
    expect(inputs.investing).toEqual(NO_INVESTING)
    expect(problems).toEqual(['Investing!B6: not a return from −99% to 100%; left blank', 'Investing!B7: not an amount from 0 to 100,000,000; left blank'])
    delete sheet.B6
    delete sheet.B7
    expect(readBudget(bad).inputs.investing).toEqual(NO_INVESTING)
  })

  it('a workbook with its Investing labels moved is refused', () => {
    const moved: Workbook = structuredClone(wb.workbook)
    moved.sheets.Investing.A7 = { ...moved.sheets.Investing.A7, value: 'Something else' }
    const r = fromWorkbook(moved)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.problem).toContain('Investing!A7')
  })
})

describe('changing the Investing boxes', () => {
  it('changes one box, moves the time, and answers the offer', () => {
    const b = emptyBudget('2027-01-01', T0)
    const c = changeInvesting(b, 'annualReturn', 0.07, T1)
    expect(c.investing).toEqual({ id: 'investing', changed: T1, annualReturn: 0.07, monthly: null, offered: true })
    expect(changeInvesting(c, 'annualReturn', null, T1).investing.annualReturn).toBeNull()
  })

  it("refuses what a box can't hold, changing nothing", () => {
    expect(investingProblem('annualReturn', -0.991)).toBe('A return from −99% to 100% a year')
    expect(investingProblem('annualReturn', 1)).toBeNull()
    expect(investingProblem('monthly', -0.01)).toBe("An amount can't be below zero")
    expect(investingProblem('monthly', 100_000_001)).toBe('At most $100,000,000 a month')
    expect(investingProblem('monthly', null)).toBeNull()
    const b = emptyBudget('2027-01-01', T0)
    expect(() => changeInvesting(b, 'monthly', -5, T1)).toThrow()
  })

  it('"No thanks" and bringing the figures in each answer the offer once', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(offersInvesting(b)).toBe(true)
    const declined = declineInvestingOffer(b, T1)
    expect(offersInvesting(declined)).toBe(false)
    expect(declineInvestingOffer(declined, '2027-04-01T00:00:00.000Z')).toBe(declined)
    const brought = bringInInvesting(b, { annualReturn: 0.06, monthly: null }, T1)
    expect(brought.investing).toEqual({ id: 'investing', changed: T1, annualReturn: 0.06, monthly: null, offered: true })
    expect(offersInvesting(brought)).toBe(false)
  })
})
