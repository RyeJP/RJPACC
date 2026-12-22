// Step 13: the rate and levy what-ifs in budget.json (src/data/whatifs.ts and
// budget-file.ts), and the Rates and Levies sheets coming in from the
// workbook (D49): with the whole import, and alone, for the Loan page's
// offer. Made-up workbooks only.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emptyBudget, importInto, isEmpty, parseBudget, removeLine, serialize, toInputs } from '../src/data/budget-file'
import type { BudgetFile } from '../src/data/types'
import { bringInWhatIfs, changeWhatIf, declineWhatIfsOffer, levyLines, offersWhatIfs, whatIfProblem } from '../src/data/whatifs'
import { NO_WHAT_IFS } from '../src/engine/types'
import { readBudget } from '../src/workbook/budget-inputs'
import { fromWorkbook, whatIfsFromWorkbook } from '../src/workbook/import'
import { readWorkbook, type Workbook } from '../src/workbook/xlsx'
import { madeUp, MADE_UP_FILES } from './helpers/made-up'

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-03-05T09:00:00.000Z'
const TODAY = '2027-05-10'

function imported(today = '2027-01-01'): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0, today)
}
const reread = (b: BudgetFile): BudgetFile => {
  const p = parseBudget(serialize(b))
  if (!p.ok) throw new Error(p.problem)
  return p.file
}
/** budget.json's text with the what-ifs record changed by hand (or taken out). */
function withWhatIfs(b: BudgetFile, change: (w: Record<string, unknown>) => Record<string, unknown> | undefined) {
  const o = JSON.parse(serialize(b))
  o.whatIfs = change(o.whatIfs)
  return parseBudget(JSON.stringify(o))
}

describe("budget.json's rate and levy what-ifs", () => {
  it('start with every box blank, not yet offered, and read back as written', () => {
    const b = emptyBudget('2027-01-01', T0)
    expect(b.whatIfs).toEqual({ id: 'whatIfs', changed: T0, ...NO_WHAT_IFS, offered: false })
    expect(offersWhatIfs(b)).toBe(true)
    expect(reread(b)).toEqual(b)
  })

  it('a file from before step 13 has none: read as blank and not yet offered', () => {
    const p = withWhatIfs(imported(), () => undefined)
    expect(p.ok && p.file.whatIfs).toMatchObject({ ...NO_WHAT_IFS, offered: false })
  })

  it('refuses a box that is out of range, or a table of the wrong length', () => {
    const b = imported()
    const bad = [
      (w: Record<string, unknown>) => ({ ...w, rateChanges: [0.6, null, null, null, null, null, null] }),
      (w: Record<string, unknown>) => ({ ...w, cashKept: [null, null] }),
      (w: Record<string, unknown>) => ({ ...w, levy: { ...(w.levy as object), instalments: 0 } }),
      (w: Record<string, unknown>) => ({ ...w, levy: { ...(w.levy as object), dueMonth: 'soon' } }),
      (w: Record<string, unknown>) => ({ ...w, levy: { ...(w.levy as object), saved: -1 } }),
    ]
    for (const change of bad) expect(withWhatIfs(b, change).ok).toBe(false)
  })

  it('a levy line no longer in the budget, or a subscription, reads as none', () => {
    const b = imported()
    const p = withWhatIfs(b, (w) => ({ ...w, levy: { ...(w.levy as object), line: 'not-a-line' } }))
    expect(p.ok && p.file.whatIfs.levy.line).toBeNull()
    const subscription = b.lines.find((l) => l.group === 'subscriptions')!.id
    const s = withWhatIfs(b, (w) => ({ ...w, levy: { ...(w.levy as object), line: subscription } }))
    expect(s.ok && s.file.whatIfs.levy.line).toBeNull()
  })

  it('the engine gets the boxes, without the stamps or the offer', () => {
    const b = imported()
    expect(toInputs(b).whatIfs).toEqual({ rateChanges: b.whatIfs.rateChanges, cashKept: b.whatIfs.cashKept, levy: b.whatIfs.levy })
  })
})

describe('the Rates and Levies sheets from the workbook', () => {
  const wb = madeUp()

  it("with the whole workbook: every box, the levy line brought in with it, the due month from today, and it isn't offered again", () => {
    const b = imported('2027-02-14')
    const w = b.whatIfs
    expect(w.rateChanges).toEqual(['A5', 'A6', 'A7', 'A9', 'A10', 'A11', 'A12'].map((a) => wb.input(`Rates!${a}`)))
    expect(w.levy.saved).toBe(wb.input('Levies!B4'))
    // Levies B5 is 9 months: from February 2027, November.
    expect(wb.input('Levies!B5')).toBe(9)
    expect(w.levy.dueMonth).toBe('2027-11')
    const line = b.lines.find((l) => l.id === w.levy.line)!
    expect(line.name).toBe(wb.input('Spending!A33'))
    expect(w.offered).toBe(true)
    expect(offersWhatIfs(b)).toBe(false)
    expect(reread(b)).toEqual(b)
  })

  it('importing again replaces them, keeping the ID; the line stays the same line', () => {
    const b = changeWhatIf(imported(), { table: 'cashKept', row: 0 }, 999, TODAY, T1)
    const r = fromWorkbook(wb.workbook)
    if (!r.ok) throw new Error(r.problem)
    const again = importInto(b, r.read, T1, TODAY)
    expect(again.whatIfs.cashKept[0]).toBe(wb.input('Rates!A17'))
    expect(again.whatIfs.id).toBe(b.whatIfs.id)
    expect(again.whatIfs.levy.line).toBe(b.whatIfs.levy.line)
  })

  it("a budget with only a what-if box filled in isn't empty, so an import keeps a copy first", () => {
    const empty = emptyBudget('2027-01-01', T0)
    expect(isEmpty(changeWhatIf(empty, { levy: 'saved' }, 100, TODAY, T1))).toBe(false)
    expect(isEmpty(declineWhatIfsOffer(empty, T1))).toBe(true)
  })

  it("alone, for the page's offer: the same checks, the two sheets' odd cells only, the line by its name", () => {
    const ok = whatIfsFromWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base)))
    if (!ok.ok) throw new Error(ok.problem)
    expect(ok.levyMonthsUntilDue).toBe(9)
    expect(ok.levyLine).toEqual({ name: wb.input('Spending!A33'), group: 'home' })
    expect(ok.problems).toEqual([])
    expect(whatIfsFromWorkbook(new Uint8Array([1, 2, 3])).ok).toBe(false)
  })

  it("finds the levy line with $ signs in Levies B7's formula, and doesn't mind a blank A8", () => {
    const fixed: Workbook = structuredClone(wb.workbook)
    const levies = fixed.sheets.Levies
    levies.B7 = { ...levies.B7, formula: "INDEX('Spending'!$F$33:$H$33, 1, Summary!$B$29)" }
    delete fixed.sheets.Rates.A8
    const { inputs, problems } = readBudget(fixed)
    expect(inputs.whatIfs!.levy.line).toBe('Spending!33')
    expect(problems).toEqual([])
  })

  it("lists and leaves blank what the workbook's own checks wouldn't take", () => {
    const bad: Workbook = structuredClone(wb.workbook)
    const rates = bad.sheets.Rates
    const levies = bad.sheets.Levies
    rates.A5 = { ...rates.A5, value: -0.75 }
    rates.A8 = { ...rates.A8, value: 0.01 }
    rates.A17 = { ...rates.A17, value: -5 }
    levies.B5 = { ...levies.B5, value: 2.5 }
    levies.B6 = { ...levies.B6, value: 0 }
    levies.B7 = { ...levies.B7, formula: '120' }
    const { inputs, levyMonthsUntilDue, problems } = readBudget(bad)
    expect(inputs.whatIfs!.rateChanges[0]).toBeNull()
    expect(inputs.whatIfs!.cashKept[0]).toBeNull()
    expect(inputs.whatIfs!.levy).toMatchObject({ instalments: null, line: null })
    expect(levyMonthsUntilDue).toBeNull()
    expect(problems).toEqual([
      'Rates!A8: not 0; RJPACC keeps this row as no change',
      "Levies!B7: not the template's formula, so RJPACC can't tell which line saves for levies; none chosen",
      'Rates!A5: not a change from −0.5 to 0.5 (−50 to +50 points); left blank',
      'Rates!A17: below 0; left blank',
      'Levies!B6: not a whole number of months from 1 to 120; left blank',
      'Levies!B5: not a whole number of months from 0 to 120; left blank',
    ])
  })
})

describe('changing the what-ifs', () => {
  it("changes one box, moves the time, and answers the offer", () => {
    const b = emptyBudget('2027-01-01', T0)
    const after = changeWhatIf(b, { table: 'rateChanges', row: 2 }, 0.0125, TODAY, T1)
    expect(after.whatIfs.rateChanges).toEqual([null, null, 0.0125, null, null, null, null])
    expect(after.whatIfs.changed).toBe(T1)
    expect(offersWhatIfs(after)).toBe(false)
    const levy = changeWhatIf(after, { table: 'levyAmounts', row: 5 }, 8000, TODAY, T1)
    expect(levy.whatIfs.levy.amounts[5]).toBe(8000)
    expect(changeWhatIf(levy, { table: 'levyAmounts', row: 5 }, null, TODAY, T1).whatIfs.levy.amounts[5]).toBeNull()
  })

  it("refuses what a box can't hold, changing nothing", () => {
    const b = imported()
    const p = (box: Parameters<typeof whatIfProblem>[0], v: number | string | null) => whatIfProblem(box, v, b, TODAY)
    expect(p({ table: 'rateChanges', row: 0 }, 0.51)).toBe('A change from −50 to +50 points')
    expect(p({ table: 'rateChanges', row: 0 }, -0.5)).toBeNull()
    expect(p({ table: 'rateChanges', row: 7 }, 0.01)).toBe('Not one of the rows')
    expect(p({ table: 'cashKept', row: 0 }, -1)).toBe("An amount can't be below zero")
    expect(p({ levy: 'instalments' }, 121)).toBe('A whole number of months, 1 to 120')
    expect(p({ levy: 'instalments' }, 1.5)).toBe('A whole number of months, 1 to 120')
    expect(p({ levy: 'dueMonth' }, '2027-04')).toBe('Not before this month')
    expect(p({ levy: 'dueMonth' }, '2027-05')).toBeNull()
    expect(p({ levy: 'dueMonth' }, '2037-06')).toBe('Up to 10 years ahead')
    expect(p({ levy: 'line' }, 'nope')).toBe("Not one of the budget's lines")
    const subscription = b.lines.find((l) => l.group === 'subscriptions')!
    expect(p({ levy: 'line' }, subscription.id)).toBe("Not one of the budget's lines")
    expect(p({ levy: 'line' }, levyLines(b)[0].id)).toBeNull()
    expect(() => changeWhatIf(b, { levy: 'instalments' }, 0, TODAY, T1)).toThrow(/instalments/)
  })

  it('removing the levy line leaves the levy with none', () => {
    const b = imported()
    const id = b.whatIfs.levy.line!
    const after = removeLine(b, id, T1)
    expect(after.whatIfs.levy.line).toBeNull()
    expect(after.whatIfs.changed).toBe(T1)
    const other = b.lines.find((l) => l.id !== id)!
    expect(removeLine(b, other.id, T1).whatIfs).toBe(b.whatIfs)
  })

  it('"No thanks" and bringing the figures in each answer the offer once', () => {
    const before = imported()
    const b: BudgetFile = { ...before, whatIfs: { ...before.whatIfs, ...structuredClone(NO_WHAT_IFS), offered: false } }
    expect(offersWhatIfs(b)).toBe(true)
    expect(offersWhatIfs(declineWhatIfsOffer(b, T1))).toBe(false)
    const read = whatIfsFromWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base)))
    if (!read.ok) throw new Error(read.problem)
    const brought = bringInWhatIfs(b, read, '2027-02-14', T1)
    expect(offersWhatIfs(brought)).toBe(false)
    expect(brought.whatIfs.levy.dueMonth).toBe('2027-11')
    expect(brought.whatIfs.levy.line).toBe(before.whatIfs.levy.line)
    expect(brought.whatIfs.rateChanges).toEqual(before.whatIfs.rateChanges)
    // A budget without the levy row's line: none chosen.
    const without = { ...b, lines: b.lines.filter((l) => l.id !== before.whatIfs.levy.line) }
    expect(bringInWhatIfs(without, read, TODAY, T1).whatIfs.levy.line).toBeNull()
  })
})
