// The rate and levy what-ifs in budget.json (step 13; design §5; log §27):
// the workbook's Rates and Levies sheets, their boxes changed one at a time on
// the Loan and what-ifs page. The maths is the engine's (src/engine/whatifs.ts);
// this is the part that knows the file, and what each box may hold.
import { isMonth } from './check'
import { dueMonthFrom, storedWhatIfs, whatIfsBlank, whatIfsOf } from './budget-file'
import { addMonth } from '../engine/loan'
import { CASH_ROWS, LEVY_ROWS, RATE_ROWS, type Group, type WhatIfs } from '../engine/types'
import type { BudgetFile } from './types'

/** How far ahead a levy's due month may be: 120 months, as the workbook's months until due. */
export const DUE_MONTHS_AHEAD = 120

/** One box: a row of a table, or one of the levy's own boxes. */
export type WhatIfBox =
  | { table: 'rateChanges' | 'cashKept' | 'levyAmounts'; row: number }
  | { levy: 'saved' | 'dueMonth' | 'instalments' | 'line' }

const ROWS = { rateChanges: RATE_ROWS, cashKept: CASH_ROWS, levyAmounts: LEVY_ROWS }

/** The lines a levy can be saved into: the living and home costs (the workbook's Spending rows). */
export function levyLines(b: BudgetFile) {
  return b.lines.filter((l) => l.group !== 'subscriptions')
}

/**
 * Why a box can't hold this, in words for the screen; null if it can. Every
 * box may be blank. A rate change is −50 to +50 points (the workbook's −0.5
 * to 0.5); an amount is from 0; instalments are whole, 1 to 120; the due
 * month is from this month to 120 months ahead; the levy line is one of the
 * budget's living or home lines.
 */
export function whatIfProblem(box: WhatIfBox, value: number | string | null, b: BudgetFile, today: string): string | null {
  if (value === null) return null
  if ('table' in box) {
    if (!Number.isInteger(box.row) || box.row < 0 || box.row >= ROWS[box.table]) return 'Not one of the rows'
    if (typeof value !== 'number' || !Number.isFinite(value)) return box.table === 'rateChanges' ? 'A change in percentage points' : 'An amount in dollars'
    if (box.table === 'rateChanges') return value < -0.5 || value > 0.5 ? 'A change from −50 to +50 points' : null
    return value < 0 ? "An amount can't be below zero" : null
  }
  switch (box.levy) {
    case 'saved':
      return typeof value !== 'number' || !Number.isFinite(value) ? 'An amount in dollars' : value < 0 ? "An amount can't be below zero" : null
    case 'instalments':
      return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 120 ? null : 'A whole number of months, 1 to 120'
    case 'dueMonth': {
      if (!isMonth(value)) return 'A month, like September 2027'
      const now = today.slice(0, 7)
      if (value < now) return 'Not before this month'
      return value > addMonth(now, DUE_MONTHS_AHEAD) ? 'Up to 10 years ahead' : null
    }
    case 'line':
      return levyLines(b).some((l) => l.id === value) ? null : "Not one of the budget's lines"
  }
}

/**
 * Changes one box; the record's time moves. A box changed answers the page's
 * offer to bring in the workbook's figures too (it's offered once, D49).
 * Fails, changing nothing, if the box can't hold the value.
 */
export function changeWhatIf(b: BudgetFile, box: WhatIfBox, value: number | string | null, today: string, now: string): BudgetFile {
  const problem = whatIfProblem(box, value, b, today)
  if (problem) throw new Error(`the what-if's ${'table' in box ? `${box.table}[${box.row}]` : box.levy}: ${problem}`)
  const w = whatIfsOf(b)
  let next: WhatIfs
  if ('table' in box) {
    const set = (list: (number | null)[]) => list.map((v, i) => (i === box.row ? (value as number | null) : v))
    next =
      box.table === 'levyAmounts'
        ? { ...w, levy: { ...w.levy, amounts: set(w.levy.amounts) } }
        : { ...w, [box.table]: set(w[box.table]) }
  } else {
    next = { ...w, levy: { ...w.levy, [box.levy]: value } }
  }
  return { ...b, whatIfs: storedWhatIfs(next, now, true, b.whatIfs.id) }
}

/** "No thanks" to bringing in the workbook's Rates and Levies figures: not offered again. */
export function declineWhatIfsOffer(b: BudgetFile, now: string): BudgetFile {
  return b.whatIfs.offered ? b : { ...b, whatIfs: { ...b.whatIfs, offered: true, changed: now } }
}

/** What the page's offer brings in (src/workbook/import.ts, whatIfsFromWorkbook). */
export interface WorkbookWhatIfs {
  whatIfs: WhatIfs
  levyMonthsUntilDue: number | null
  levyLine: { name: string; group: Group } | null
}

/**
 * Brings in the Rates and Levies sheets' figures (the page's offer, D49):
 * every box as the workbook has it, in place of what's there. The levy line
 * is the budget's line with the workbook's levy row's name and group (none if
 * it isn't there); the due month is the workbook's months until due counted
 * from this month.
 */
export function bringInWhatIfs(b: BudgetFile, read: WorkbookWhatIfs, today: string, now: string): BudgetFile {
  const named = read.levyLine
  const line = named === null ? null : (levyLines(b).find((l) => l.group === named.group && l.name === named.name)?.id ?? null)
  const w: WhatIfs = { ...read.whatIfs, levy: { ...read.whatIfs.levy, line, dueMonth: dueMonthFrom(read.levyMonthsUntilDue, today) } }
  return { ...b, whatIfs: storedWhatIfs(w, now, true, b.whatIfs.id) }
}

/** Whether the page offers the workbook's figures: not yet offered, and every box still blank. */
export function offersWhatIfs(b: BudgetFile): boolean {
  return !b.whatIfs.offered && whatIfsBlank(whatIfsOf(b))
}
