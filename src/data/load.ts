// Opening the data when RJPACC starts.
//
// - No budget.json yet (the first run): a new one is made and saved straight
//   away, so the folder holds it from the start and the backup count has a
//   first day (D45).
// - budget.json reads back right: that's the budget.
// - budget.json can't be read, or isn't right: RJPACC says what's wrong and
//   saves nothing, so the file is left exactly as it is for Riley to look at
//   (or to put back budget.previous.json, D46).
import { BUDGET_FILE, changeSettings, emptyBudget, parseBudget, serialize } from './budget-file'
import type { SaveState } from './saver'
import type { Store } from './store'
import { emptyYear, parseYear, transactionsFile } from './transactions-file'
import type { BudgetFile, Theme, TransactionsFile } from './types'

export type Loaded =
  | { budget: BudgetFile; save: SaveState }
  | { budget: null; problem: string }

/**
 * `legacyTheme` is a theme chosen before step 3, from the window's storage
 * (D34): carried into the file once if the file is still on Match Windows.
 */
export async function loadBudget(store: Store, today: string, now: string, legacyTheme: Theme | null = null): Promise<Loaded> {
  let text: string | null
  try {
    text = await store.read(BUDGET_FILE)
  } catch (e) {
    return { budget: null, problem: `RJPACC couldn't open ${BUDGET_FILE}: ${String(e instanceof Error ? e.message : e)}` }
  }

  let budget: BudgetFile
  let dirty = false
  if (text === null) {
    budget = emptyBudget(today, now)
    dirty = true
  } else {
    const parsed = parseBudget(text)
    if (!parsed.ok) return { budget: null, problem: parsed.problem }
    budget = parsed.file
  }

  if (legacyTheme && legacyTheme !== 'system' && budget.settings.theme === 'system') {
    budget = changeSettings(budget, { theme: legacyTheme }, now)
    dirty = true
  }

  if (!dirty) return { budget, save: { state: 'saved' } }
  try {
    await store.write(BUDGET_FILE, serialize(budget))
    return { budget, save: { state: 'saved' } }
  } catch (e) {
    return { budget, save: { state: 'failed', problem: String(e instanceof Error ? e.message : e) } }
  }
}

/** A year of transactions as opened: its file, or what's wrong with it. */
export type YearState = { ok: true; file: TransactionsFile } | { ok: false; problem: string }

/**
 * Opens the years' transaction files (step 6). A year with no file yet is an
 * empty year, written only once something is added to it. A file that can't
 * be read, or isn't right, is said and never saved over (D47); the other
 * years still work.
 */
export async function loadYears(store: Store, years: number[]): Promise<Record<number, YearState>> {
  const out: Record<number, YearState> = {}
  await Promise.all(
    years.map(async (y) => {
      const name = transactionsFile(y)
      let text: string | null
      try {
        text = await store.read(name)
      } catch (e) {
        out[y] = { ok: false, problem: `RJPACC couldn't open ${name}: ${String(e instanceof Error ? e.message : e)}` }
        return
      }
      if (text === null) {
        out[y] = { ok: true, file: emptyYear(y) }
        return
      }
      const parsed = parseYear(text, y)
      out[y] = parsed.ok ? { ok: true, file: parsed.file } : { ok: false, problem: parsed.problem }
    }),
  )
  return out
}
