// Tracking's "New rule?" card (step 7, D61), as the canvas's Tracking board
// draws it: a tinted card above the transactions, offering a rule from the
// newest Not sorted one shown. Its words start as the description's merchant
// part (D65), and can be changed; what it sorts as starts as what was last
// chosen by hand for descriptions starting so, or Choose…. Make the rule sorts
// this one and every other Not sorted match (D62); Skip passes over the words
// until RJPACC closes.
import { useState } from 'react'
import { allTransactions, type Years } from '../data/transactions'
import { lastHandChoice, matches, offeredWords, wordsProblem, wouldSort } from '../data/rules'
import type { BudgetFile, StoredLine, Transaction } from '../data/types'
import { TextField } from './LineDialog'
import { draftOf, WhatField } from './TransactionDialog'
import { KIND_NAMES } from './words'

export interface NewRuleProps {
  /** The Not sorted transaction the rule is offered from. */
  t: Transaction
  budget: BudgetFile
  years: Years
  /** Makes the rule; returns whether it was made. */
  onMake: (draft: ReturnType<typeof draftOf>) => boolean
  onSkip: (words: string) => void
  /** Says what was made, under the transactions. */
  onMade: (message: string) => void
}

/** The select box's value for what was last chosen by hand, or "" for Choose…. */
function startingWhat(years: Years, words: string): string {
  const last = lastHandChoice(allTransactions(years), words)
  if (!last) return ''
  return last.kind === 'spending' ? `line:${last.line}` : last.kind
}

/** What a select box's value names: a line's name, or the kind's. */
export function whatName(value: string, lines: StoredLine[]): string {
  if (value.startsWith('line:')) return lines.find((l) => `line:${l.id}` === value)?.name ?? 'A removed line'
  return KIND_NAMES[value as keyof typeof KIND_NAMES] ?? value
}

export function NewRule({ t, budget, years, onMake, onSkip, onMade }: NewRuleProps) {
  const offered = offeredWords(t.description)
  const [words, setWords] = useState(offered)
  // What's chosen on the card; until then, what was last chosen by hand (which can change while the card is shown).
  const [chosen, setWhat] = useState<string | null>(null)
  const last = startingWhat(years, words)
  // A line that's gone isn't offered.
  const what = chosen ?? (last.startsWith('line:') && !budget.lines.some((l) => `line:${l.id}` === last) ? '' : last)
  const [tried, setTried] = useState(false)

  const problem = wordsProblem(words, budget.rules) ?? (matches(words, t.description) ? null : 'The words should be the start of this description, as whole words')
  // How many it sorts doesn't depend on what it sorts as, so it's shown before that's chosen.
  const n = problem ? 0 : wouldSort(years, draftOf(what || 'not-spending', words), budget.rules)
  const make = () => {
    setTried(true)
    if (problem || what === '') return
    const shown = words.trim().replace(/\s+/g, ' ')
    if (onMake(draftOf(what, shown))) onMade(`Made the rule ${shown} → ${whatName(what, budget.lines)}: ${n} sorted.`)
  }

  return (
    <section className="rule-card wide-row" aria-labelledby="new-rule">
      <div className="rule-card-text">
        <h2 id="new-rule">New rule?</h2>
        <p className="sub">
          Sort descriptions starting with these words, this one ({t.description}) and {n <= 1 ? 'every later one' : `${n - 1} more not sorted yet, and every later one`}.
        </p>
        <div className="form">
          <TextField id="rule-words" label="Descriptions starting" value={words} onChange={setWords} problem={tried || words !== offered ? problem : null} />
          <WhatField id="rule-what" label="Sorted as" value={what} onChange={setWhat} lines={budget.lines} forRule wide={false} />
        </div>
        {tried && what === '' && (
          <p className="problem" role="alert">
            Choose what they're sorted as.
          </p>
        )}
      </div>
      <div className="buttons">
        <button type="button" className="btn outline" onClick={() => onSkip(offered)}>
          Skip
        </button>
        <button type="button" className="btn main" onClick={make}>
          Make the rule
        </button>
      </div>
    </section>
  )
}
