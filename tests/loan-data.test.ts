// Step 12: the loan's what-if in budget.json (src/data/loan.ts and
// budget-file.ts), and the Redraw sheet coming in from the workbook (D49):
// with the whole import, and alone, for the Loan page's offer. Made-up
// workbooks only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, isEmpty, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { bringInRedraw, changeLoanWhatIf, declineLoanOffer, loanProblem, offersRedraw } from '../src/data/loan'
import { changeSettlement, settle } from '../src/data/purchase'
import type { BudgetFile } from '../src/data/types'
import { NO_LOAN_WHAT_IF } from '../src/engine/types'
import { readBudget } from '../src/workbook/budget-inputs'
import { fromWorkbook, redrawFromWorkbook } from '../src/workbook/import'
import { readWorkbook, type Workbook } from '../src/workbook/xlsx'
import { madeUp, MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-03-05T09:00:00.000Z'
const TODAY = '2027-05-10'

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
/** budget.json's text with the loan record changed by hand (or taken out). */
function withLoan(b: BudgetFile, change: (loan: Record<string, unknown>) => Record<string, unknown> | undefined) {
  const o = JSON.parse(serialize(b))
  o.loan = change(o.loan)
  return parseBudget(JSON.stringify(o))
}

describe("budget.json's loan what-if", () => {
  it('starts with every box blank, not yet offered, and reads back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.loan).toEqual({ id: 'loan', changed: T0, ...NO_LOAN_WHAT_IF, offered: false })
    expect(serialize(reread(b))).toBe(serialize(b))
    expect(offersRedraw(b)).toBe(true)
  })

  it('a file from before step 12 has none: read as blank and not yet offered', () => {
    const b = imported()
    const p = withLoan(b, () => undefined)
    expect(p.ok).toBe(true)
    if (!p.ok) return
    expect(p.file.loan).toMatchObject({ ...NO_LOAN_WHAT_IF, offered: false })
    expect(offersRedraw(p.file)).toBe(true)
  })

  it.each([
    ['an amount below 0', (l: Record<string, unknown>) => ({ ...l, extraPerMonth: -1 }), 'extraPerMonth'],
    ['a month of 0', (l: Record<string, unknown>) => ({ ...l, redrawMonth: 0 }), 'redrawMonth'],
    ['a month past 360', (l: Record<string, unknown>) => ({ ...l, monthsLeft: 361 }), 'monthsLeft'],
    ['part of a month', (l: Record<string, unknown>) => ({ ...l, inspectMonth: 12.5 }), 'inspectMonth'],
    ['an "as at" that isn\'t a month', (l: Record<string, unknown>) => ({ ...l, laterBalanceAsAt: '2027-13' }), 'laterBalanceAsAt'],
    ['no offered', (l: Record<string, unknown>) => ({ ...l, offered: undefined }), 'offered'],
    ['words for a figure', (l: Record<string, unknown>) => ({ ...l, laterBalance: 'lots' }), 'laterBalance'],
  ])('refuses %s, naming the field', (_, change, name) => {
    const p = withLoan(imported(), change)
    expect(p.ok).toBe(false)
    if (!p.ok) expect(p.problem).toContain(`loan › ${name}`)
  })

  it('the engine gets the boxes, without the stamps or the offer', () => {
    const b = imported(MADE_UP_FILES.ready)
    const w = toInputs(b).loanWhatIf!
    expect(Object.keys(w).sort()).toEqual(Object.keys(NO_LOAN_WHAT_IF).sort())
    expect(w.laterBalance).toBe(448213.37)
  })
})

describe('the import brings Redraw in (D49, D50)', () => {
  it("with the whole workbook: every box as the sheet has it, and it isn't offered again", () => {
    const wb = madeUp('ready')
    const b = imported(MADE_UP_FILES.ready)
    expect(b.loan).toMatchObject({
      laterBalance: wb.input('Redraw!B5'),
      laterBalanceAsAt: null,
      redrawAvailable: wb.input('Redraw!B7'),
      lenderMinimum: wb.input('Redraw!B9'),
      extraPerMonth: wb.input('Redraw!B11'),
      redrawMonth: wb.input('Redraw!B12'),
      redrawAmount: wb.input('Redraw!B13'),
      inspectMonth: wb.input('Redraw!B14'),
      monthsLeft: wb.input('Redraw!B15'),
      offered: true,
    })
    expect(offersRedraw(b)).toBe(false)
  })

  it('importing again replaces it, keeping its ID', () => {
    const b = changeLoanWhatIf(imported(), { extraPerMonth: 999, laterBalanceAsAt: null }, TODAY, T1)
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
    if (!r.ok) throw new Error(r.problem)
    const again = importInto(b, r.read, T1)
    expect(again.loan.id).toBe(b.loan.id)
    expect(again.loan.extraPerMonth).toBe(madeUp().input('Redraw!B11'))
    expect(again.loan.changed).toBe(T1)
  })

  it('a budget with only a what-if box filled in isn\'t empty, so an import keeps a copy first', () => {
    const empty = emptyBudget('2027-01-01', T0)
    expect(isEmpty(empty)).toBe(true)
    expect(isEmpty(changeLoanWhatIf(empty, { extraPerMonth: 100 }, TODAY, T1))).toBe(false)
    expect(isEmpty(declineLoanOffer(empty, T1))).toBe(true)
  })

  it("alone, for the page's offer: the same checks, Redraw's odd cells only", () => {
    const ok = redrawFromWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.ready)))
    expect(ok.ok && ok.whatIf.monthsLeft).toBe(276)
    expect(ok.ok && ok.problems).toEqual([])
    const bad = redrawFromWorkbook(new Uint8Array([1, 2, 3]))
    expect(bad.ok).toBe(false)
  })

  it('lists and leaves blank an amount below 0 or a month that isn\'t 1 to 360', () => {
    const wb: Workbook = structuredClone(madeUp().workbook)
    const r = wb.sheets.Redraw
    r.B11 = { ...r.B11, value: -50 }
    r.B12 = { ...r.B12, value: 18.5 }
    r.B14 = { ...r.B14, value: 400 }
    r.B13 = { ...r.B13, value: 'lots' }
    // 0 is the workbook's "not set": blank, not listed.
    r.B15 = { ...r.B15, value: 0 }
    const { inputs, problems } = readBudget(wb)
    expect(inputs.loanWhatIf).toMatchObject({ extraPerMonth: null, redrawMonth: null, inspectMonth: null, redrawAmount: null })
    // In the order readRedraw reads the cells: B11, B12, B13, B14.
    expect(problems).toEqual([
      'Redraw!B11: below 0; left blank',
      'Redraw!B12: not a whole number of months from 1 to 360; left blank',
      'Redraw!B13: text where a figure belongs; counted as blank',
      'Redraw!B14: not a whole number of months from 1 to 360; left blank',
    ])
  })
})

describe('changing the what-if', () => {
  it("changes only what's given, moves the time, and answers the offer", () => {
    const b = emptyBudget('2027-01-01', T0)
    const c = changeLoanWhatIf(b, { extraPerMonth: 400, redrawMonth: 18 }, TODAY, T1)
    expect(c.loan).toMatchObject({ extraPerMonth: 400, redrawMonth: 18, redrawAmount: null, changed: T1, offered: true })
    expect(changeLoanWhatIf(c, { extraPerMonth: null }, TODAY, T1).loan.extraPerMonth).toBeNull()
  })

  it.each([
    ['extraPerMonth', -1, "An amount can't be below zero"],
    ['redrawMonth', 0, 'A whole number of months, 1 to 360'],
    ['monthsLeft', 361, 'A whole number of months, 1 to 360'],
    ['inspectMonth', 2.5, 'A whole number of months, 1 to 360'],
    ['laterBalanceAsAt', '2027-06', 'Not after this month: the balance the loan had then'],
    ['laterBalanceAsAt', 'June', 'A month, like March 2028'],
  ] as const)('refuses %s of %s', (field, value, problem) => {
    const b = emptyBudget('2027-01-01', T0)
    expect(loanProblem(field, value, b, TODAY)).toBe(problem)
    expect(() => changeLoanWhatIf(b, { [field]: value }, TODAY, T1)).toThrow(problem)
  })

  it("once settled, a later balance's month isn't before the settlement's", () => {
    const b = settle(imported(), { date: '2027-02-14', loan: 455000, cashKept: 12000, rate: 0.06, repayment: 2950 }, TODAY, T1)
    expect(loanProblem('laterBalanceAsAt', '2027-01', b, TODAY)).toBe('Not before the settlement')
    expect(loanProblem('laterBalanceAsAt', '2027-02', b, TODAY)).toBeNull()
  })

  it("clearing the later balance clears its month", () => {
    const b = settle(imported(), { date: '2027-02-14', loan: 455000, cashKept: 12000, rate: 0.06, repayment: 2950 }, TODAY, T1)
    const later = changeLoanWhatIf(b, { laterBalance: 440000, laterBalanceAsAt: '2027-04' }, TODAY, T1)
    expect(changeLoanWhatIf(later, { laterBalance: null }, TODAY, T1).loan.laterBalanceAsAt).toBeNull()
  })

  it('once settled, moving month 1 keeps "Redraw in" and "Look at" on the months chosen (D84)', () => {
    // Settled Feb 2027: month 1 is Mar 2027, so the workbook's 18 is Aug 2028 and 60 is Feb 2032.
    const b = settle(imported(), { date: '2027-02-14', loan: 455000, cashKept: 12000, rate: 0.06, repayment: 2950 }, TODAY, T1)
    expect(b.loan).toMatchObject({ redrawMonth: 18, inspectMonth: 60 })
    // A later balance as at April 2027: month 1 becomes May 2027, two months on.
    const later = changeLoanWhatIf(b, { laterBalance: 440000, laterBalanceAsAt: '2027-04' }, TODAY, T1)
    expect(later.loan).toMatchObject({ redrawMonth: 16, inspectMonth: 58 })
    // Settlement corrected to a month later: month 1 moves on again only for the loan without a later balance.
    const corrected = changeSettlement(b, { date: '2027-03-01', loan: 455000, cashKept: 12000, rate: 0.06, repayment: 2950 }, TODAY, T1)
    expect(corrected.loan).toMatchObject({ redrawMonth: 17, inspectMonth: 59 })
    // A month that would fall before month 1 is cleared.
    const early = changeLoanWhatIf(changeLoanWhatIf(b, { redrawMonth: 1 }, TODAY, T1), { laterBalance: 440000, laterBalanceAsAt: '2027-04' }, TODAY, T1)
    expect(early.loan.redrawMonth).toBeNull()
    // Before settlement the numbers are the workbook's, and stay.
    expect(changeLoanWhatIf(imported(), { laterBalance: 440000 }, TODAY, T1).loan).toMatchObject({ redrawMonth: 18, inspectMonth: 60 })
  })

  it('"No thanks" and bringing the figures in each answer the offer once', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(offersRedraw(declineLoanOffer(b, T1))).toBe(false)
    const w = { ...NO_LOAN_WHAT_IF, extraPerMonth: 345, laterBalanceAsAt: '2027-03' }
    const brought = bringInRedraw(b, w, T1)
    expect(brought.loan).toMatchObject({ id: b.loan.id, extraPerMonth: 345, laterBalanceAsAt: null, offered: true, changed: T1 })
    expect(serialize(reread(brought))).toBe(serialize(brought))
  })
})
