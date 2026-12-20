// Settings › Sorting rules (step 7; D11, D61–D65), as the canvas's Settings
// board draws it: each rule's words, what it sorts as, and how many it sorts.
// Add a rule, or click one to change it, in a dialog (as an account, D53).
// Changing a rule re-sorts what it sorted; deleting one sends what it sorted
// back to Not sorted (or to another rule that matches), after saying how many
// (D63). Sorted by hand is never touched (D62).
import { useState } from 'react'
import { normalWords, wordsProblem, type RuleDraft } from '../data/rules'
import type { Rule, StoredLine } from '../data/types'
import { RowButton } from './Budget'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { whatName } from './NewRule'
import { draftOf, WhatField } from './TransactionDialog'

export interface RulesProps {
  rules: Rule[]
  lines: StoredLine[]
  /** How many transactions a rule sorts now. */
  sorted: (id: string) => number
  /** How many a new or changed rule would sort. */
  wouldSort: (draft: RuleDraft) => number
  /** Makes or changes a rule; returns whether it was made. */
  onSave: (draft: RuleDraft) => boolean
  /** Deletes a rule; returns whether it was deleted. */
  onRemove: (id: string) => boolean
}

/** The select box's value for a rule's kind and line. */
const valueOf = (r: Pick<Rule, 'kind' | 'line'>) => (r.kind === 'spending' ? `line:${r.line}` : r.kind)

export function RulesCard({ rules, lines, sorted, wouldSort, onSave, onRemove }: RulesProps) {
  const [editing, setEditing] = useState<{ rule: Rule | null } | null>(null)
  const close = () => setEditing(null)
  const shown = [...rules].sort((a, b) => normalWords(a.words).localeCompare(normalWords(b.words)))
  return (
    <section className="card wide-row" aria-labelledby="rules">
      <div className="card-head">
        <h2 id="rules">Sorting rules</h2>
        <button type="button" className="btn outline" onClick={() => setEditing({ rule: null })}>
          Add a rule
        </button>
      </div>
      <p className="sub">
        Made from Tracking's "New rule?" offers, or here. A rule sorts every transaction whose description starts with its words, now and in later imports;
        the longest words win, and one you've sorted by hand stays as you sorted it. International fees and their rebates are paired without a rule.
      </p>
      <div className="table-scroll">
        <table className="table plain">
          <thead>
            <tr>
              <th scope="col" className="left">
                Description starts with
              </th>
              <th scope="col" className="left">
                Sorted as
              </th>
              <th scope="col" className="right">
                Sorts
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="clickable" onClick={() => setEditing({ rule: r })}>
                <th scope="row" className="left">
                  <RowButton label={r.words} onOpen={() => setEditing({ rule: r })} />
                </th>
                <td className="left">
                  <span className={`chip${r.kind === 'not-spending' ? ' quiet' : ''}`}>{whatName(valueOf(r), lines)}</span>
                </td>
                <td className="right">{sorted(r.id)}</td>
              </tr>
            ))}
            {rules.length === 0 && (
              <tr>
                <td colSpan={3} className="left muted">
                  No rules yet. Tracking offers one from each Not sorted transaction.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editing && (
        <RuleDialog
          key={editing.rule?.id ?? 'new'}
          rule={editing.rule}
          rules={rules}
          lines={lines}
          sorted={editing.rule ? sorted(editing.rule.id) : 0}
          wouldSort={wouldSort}
          onSave={(draft) => {
            if (onSave(draft)) close()
          }}
          onRemove={() => {
            // Refused (a year still opening or unreadable), the dialog stays, and the message at the top says why.
            if (editing.rule && onRemove(editing.rule.id)) close()
          }}
          onClose={close}
        />
      )}
    </section>
  )
}

function RuleDialog({
  rule,
  rules,
  lines,
  sorted,
  wouldSort,
  onSave,
  onRemove,
  onClose,
}: {
  rule: Rule | null
  rules: Rule[]
  lines: StoredLine[]
  sorted: number
  wouldSort: (draft: RuleDraft) => number
  onSave: (draft: RuleDraft) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [words, setWords] = useState(rule?.words ?? '')
  const [what, setWhat] = useState(rule ? valueOf(rule) : '')
  const [tried, setTried] = useState(false)
  const [removing, setRemoving] = useState(false)

  const problem = wordsProblem(words, rules, rule?.id ?? null)
  const draft = draftOf(what || 'not-spending', words.trim().replace(/\s+/g, ' '), rule?.id ?? null)
  const n = problem ? 0 : wouldSort(draft)
  const save = () => {
    setTried(true)
    if (!problem && what !== '') onSave(draftOf(what, draft.words, rule?.id ?? null))
  }

  return (
    <Dialog
      title={rule ? `Edit the rule ${rule.words}` : 'Add a rule'}
      onClose={onClose}
      foot={
        removing ? (
          <div className="confirm" role="alert">
            <p>
              Delete the rule <b>{rule?.words}</b>?{' '}
              {sorted === 0
                ? "It doesn't sort anything now."
                : `The ${sorted} ${sorted === 1 ? 'transaction' : 'transactions'} it sorted go back to Not sorted, unless another rule matches them.`}
            </p>
            <div className="buttons">
              <button type="button" className="btn outline" autoFocus onClick={() => setRemoving(false)}>
                Keep it
              </button>
              <button type="button" className="btn danger" onClick={onRemove}>
                Delete
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="buttons">
              {rule && (
                <button type="button" className="btn outline" onClick={() => setRemoving(true)}>
                  Delete rule
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {rule ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <div className="form" onKeyDown={enterSaves(save)}>
        <TextField id="rule-dialog-words" label="Descriptions starting" value={words} onChange={setWords} problem={tried ? problem : null} wide />
        <WhatField id="rule-dialog-what" label="Sorted as" value={what} onChange={setWhat} lines={lines} forRule />
        {tried && what === '' && (
          <p className="problem wide" role="alert">
            Choose what they're sorted as.
          </p>
        )}
        {!problem && (
          <p className="sub wide" role="status">
            {rule
              ? `It sorts ${sorted} now; saved, it would sort ${n}. Transactions you've sorted by hand stay as they are.`
              : `It would sort ${n} not sorted yet, and every later import that matches.`}
          </p>
        )}
      </div>
    </Dialog>
  )
}
