// Sorting rules (step 7; D11, D61–D65) and the international fee pairs (D64),
// as plain functions with no screen and no files, as transactions.ts.
//
// - A rule's words match the start of a description as whole words, in any
//   case, with runs of spaces counted as one. When two rules match, the longer
//   words win (D65).
// - Sorting by hand always wins: a transaction sorted by hand (sortedBy null,
//   and not Not sorted) is never touched (D62).
// - An international fee and a rebate of the same amount in the same account,
//   the rebate within 7 days, are both Not spending, without a rule (D64).
//   Pairing comes before rules, so a rule for fees gets only those not rebated.
//
// sortAll works the whole sorting out again from scratch after every change
// (a rule made, changed or deleted, an import, an undo), so what a rule or a
// pair sorted always follows the rules and pairs as they are now (D63).
import type { Years } from './transactions'
import { PAIR, type Rule, type RuleKind, type Transaction, type TransactionsFile } from './types'

/** Words as they're compared: any case, trimmed, runs of spaces as one. */
export function normalWords(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Whether a description starts with the words, as whole words (D65): what
 * follows them is the end, or anything but a letter or digit, so COLES
 * doesn't catch COLESWORTH, nor BP every BPAY. Blank words match nothing.
 */
export function matches(words: string, description: string): boolean {
  const w = normalWords(words)
  if (w === '') return false
  const d = normalWords(description)
  return d.startsWith(w) && (d.length === w.length || !/[\p{L}\p{N}]/u.test(d[w.length]) || !/[\p{L}\p{N}]/u.test(w[w.length - 1]))
}

/** The rule that sorts a description: the matching one with the longest words, or null (D65). */
export function ruleFor(rules: readonly Rule[], description: string): Rule | null {
  let best: Rule | null = null
  for (const r of rules) {
    if (!matches(r.words, description)) continue
    if (!best || normalWords(r.words).length > normalWords(best.words).length) best = r
  }
  return best
}

/**
 * The words a rule is offered with (D65): the description up to ING's " - "
 * (" - Visa Purchase", " - BPAY", " - Direct Debit"), then cut before the first
 * word after the first that has a digit in it, which is usually a store number
 * ("COLES 0742 MARRICKVILLE" → "COLES"). Always a start of the description.
 */
export function offeredWords(description: string): string {
  const text = description.trim().replace(/\s+/g, ' ')
  const dash = text.indexOf(' - ')
  const merchant = dash > 0 ? text.slice(0, dash) : text
  const words = merchant.split(' ')
  const digit = words.findIndex((w, i) => i > 0 && /\d/.test(w))
  return (digit > 0 ? words.slice(0, digit) : words).join(' ')
}

/** What's wrong with a rule's words, in words for the screen; null if nothing. `id` is the rule being changed, if any. */
export function wordsProblem(words: string, rules: readonly Rule[], id: string | null = null): string | null {
  const w = normalWords(words)
  if (w === '') return 'Words are needed: the start of the descriptions to sort'
  const same = rules.find((r) => r.id !== id && normalWords(r.words) === w)
  if (same) return `There's already a rule for ${same.words.trim()}`
  return null
}

// ING's own wording for the fee and its rebate (log §5; checked against Riley's export's layout, log §18).
const FEE = normalWords('International Transaction Fee')
const REBATE = normalWords('International Transaction Fee Rebate')

/** An international transaction fee: money out, its description ING's fee wording (and not the rebate's). */
export function isFee(t: Pick<Transaction, 'description' | 'cents'>): boolean {
  const d = normalWords(t.description)
  return t.cents < 0 && d.startsWith(FEE) && !d.startsWith(REBATE)
}

/** A rebate of an international transaction fee: money in. */
export function isRebate(t: Pick<Transaction, 'description' | 'cents'>): boolean {
  return t.cents > 0 && normalWords(t.description).startsWith(REBATE)
}

/** How many days a rebate may come after its fee and still pair with it (D64). */
export const PAIR_DAYS = 7

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000

/** Whether sorting may change it: Not sorted, or sorted by a rule or a pair. One sorted by hand stays as it is (D62). */
export const sortable = (t: Transaction): boolean => t.kind === 'unsorted' || t.sortedBy !== null

/**
 * The IDs of the fees and rebates that pair up (D64): a fee and a rebate of
 * the same amount in the same account, the rebate on the fee's day or up to 7
 * days later. One fee to one rebate, the oldest fee first taking the earliest
 * rebate it can. Only sortable transactions take part.
 *
 * Pairs already made are matched among themselves first, so an older fee of
 * the same amount brought in later doesn't take a rebate from its fee.
 */
export function pairedIds(list: readonly Transaction[]): Set<string> {
  const byDate = (a: Transaction, b: Transaction) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
  const fees = list.filter((t) => sortable(t) && isFee(t)).sort(byDate)
  const rebates = list.filter((t) => sortable(t) && isRebate(t)).sort(byDate)
  const used = new Set<string>()
  const match = (onlyPaired: boolean) => {
    for (const fee of fees) {
      if (used.has(fee.id) || (onlyPaired && fee.sortedBy !== PAIR)) continue
      const day = dayNumber(fee.date)
      const rebate = rebates.find(
        (r) =>
          !used.has(r.id) &&
          (!onlyPaired || r.sortedBy === PAIR) &&
          r.account === fee.account &&
          r.cents === -fee.cents &&
          dayNumber(r.date) >= day &&
          dayNumber(r.date) - day <= PAIR_DAYS,
      )
      if (rebate) {
        used.add(fee.id)
        used.add(rebate.id)
      }
    }
  }
  match(true)
  match(false)
  return used
}

/** What a sortable transaction should be: its kind, line and what sorted it. */
type Sorting = { kind: Transaction['kind']; line: string | null; sortedBy: string | null }

function sortingOf(t: Transaction, paired: Set<string>, rules: readonly Rule[]): Sorting {
  if (paired.has(t.id)) return { kind: 'not-spending', line: null, sortedBy: PAIR }
  const rule = ruleFor(rules, t.description)
  if (rule) return { kind: rule.kind, line: rule.kind === 'spending' ? rule.line : null, sortedBy: rule.id }
  return { kind: 'unsorted', line: null, sortedBy: null }
}

const allOf = (years: Years): Transaction[] =>
  Object.keys(years)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((y) => years[y].transactions)

/**
 * Sorts everything again (D62–D64): every Not sorted transaction, and every one
 * a rule or a pair sorted, by the pairs and rules as they are now. One sorted
 * by hand stays. Only a transaction whose sorting changes gets `now`; a year
 * with none changed stays the same object (App saves only the files that did).
 */
export function sortAll(years: Years, rules: readonly Rule[], now: string): Years {
  const paired = pairedIds(allOf(years))
  let out: Record<number, TransactionsFile> | null = null
  for (const y of Object.keys(years).map(Number)) {
    const file = years[y]
    let changed = false
    const transactions = file.transactions.map((t) => {
      if (!sortable(t)) return t
      const s = sortingOf(t, paired, rules)
      if (s.kind === t.kind && s.line === t.line && s.sortedBy === t.sortedBy) return t
      changed = true
      return { ...t, ...s, changed: now }
    })
    if (changed) {
      out ??= { ...years }
      out[y] = { ...file, transactions }
    }
  }
  return out ?? years
}

/** What a new or changed rule would sort, for the screens: its words, kind and line, and the ID it replaces (if changing one). */
export interface RuleDraft {
  id: string | null
  words: string
  kind: RuleKind
  line: string | null
}

/**
 * How many transactions a new or changed rule would sort, as sortAll would
 * (pairs first, then the longest words), among those sorting may change.
 */
export function wouldSort(years: Years, draft: RuleDraft, rules: readonly Rule[]): number {
  if (normalWords(draft.words) === '') return 0
  const id = draft.id ?? '(new rule)'
  const next: Rule[] = [...rules.filter((r) => r.id !== draft.id), { id, changed: '', words: draft.words, kind: draft.kind, line: draft.line }]
  const all = allOf(years)
  const paired = pairedIds(all)
  return all.filter((t) => sortable(t) && !paired.has(t.id) && ruleFor(next, t.description)?.id === id).length
}

/**
 * An import's new rows as they'll be sorted once added (the preview, design
 * §4): by the pairs (with the transactions already kept, since a rebate can
 * pair with a fee from an earlier import) and the rules, as sortAll will.
 */
export function sortNew(existing: readonly Transaction[], toAdd: readonly Transaction[], rules: readonly Rule[]): Transaction[] {
  const paired = pairedIds([...existing, ...toAdd])
  return toAdd.map((t) => (sortable(t) ? { ...t, ...sortingOf(t, paired, rules) } : t))
}

/** How many transactions a rule sorts now. */
export function sortedByRule(years: Years, id: string): number {
  return allOf(years).filter((t) => t.sortedBy === id).length
}

/**
 * What was last sorted by hand for descriptions starting with the words: the
 * newest such transaction's kind and line, to start the "New rule?" card's
 * choice with; null if none.
 */
export function lastHandChoice(list: readonly Transaction[], words: string): { kind: RuleKind; line: string | null } | null {
  for (let i = list.length - 1; i >= 0; i--) {
    const t = list[i]
    if (t.kind === 'unsorted' || t.sortedBy !== null || !matches(words, t.description)) continue
    return { kind: t.kind, line: t.line }
  }
  return null
}
