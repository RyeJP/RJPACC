// Typing a transaction in, or opening one (step 6; D5, D57, D58): a dialog,
// as a budget line's is (D53). Nothing changes until Save; Cancel, Close and
// Escape leave it as it was; Remove asks once more first.
//
// A typed-in transaction can change in every field. An imported one is the
// bank's record: its date, description, amount and account are shown but stay
// as they are, and only what it is can change (D58).
//
// Sorting a Not sorted one here offers a rule from it (step 7, D61): "Also
// make a rule", unticked, with the words to match. Ticked, the rule sorts this
// one and every other match (D62). Choosing here is otherwise by hand, and no
// rule changes it after.
import { useState } from 'react'
import { matches, offeredWords, ruleFor, wordsProblem, type RuleDraft } from '../data/rules'
import { PAIR, type Account, type BudgetFile, type RuleKind, type StoredLine, type Transaction } from '../data/types'
import { dateProblem as dateCheck, typedProblem, type TypedFields, type What } from '../data/transactions'
import { GROUPS } from '../engine/types'
import { showDate } from './dates'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { centsText, parseAmount, toCents } from './money'
import { Switch } from './Switch'
import { GROUP_NAMES, KIND_NAMES } from './words'

export interface TransactionDialogProps {
  /** The transaction to open, or null to type one in. */
  transaction: Transaction | null
  budget: BudgetFile
  /** The account a new one starts in. */
  account: string
  trackingStart: string
  today: string
  onSave: (fields: TypedFields) => void
  /** An imported transaction's one change: what it is. */
  onWhat: (what: What) => void
  onRemove: () => void
  onClose: () => void
  /** How many transactions a rule would sort (the tick box's count). */
  wouldSort: (draft: RuleDraft) => number
  /** Makes a rule; returns whether it was made. */
  onMakeRule: (draft: RuleDraft) => boolean
}

/** What it is, as the select box holds it: a kind, or "line:" and the line's ID. */
const whatValue = (t: Transaction | null): string => (!t ? 'unsorted' : t.kind === 'spending' ? `line:${t.line}` : t.kind)
export const whatOf = (v: string): What => (v.startsWith('line:') ? { kind: 'spending', line: v.slice(5) } : { kind: v as Exclude<What['kind'], 'spending'> })

/** A rule's draft from the select box's value and the words (the value isn't Not sorted). */
export const draftOf = (v: string, words: string, id: string | null = null): RuleDraft => {
  const what = whatOf(v)
  return { id, words, kind: what.kind as RuleKind, line: what.kind === 'spending' ? what.line : null }
}

export function TransactionDialog({
  transaction: t,
  budget,
  account: startAccount,
  trackingStart,
  today,
  onSave,
  onWhat,
  onRemove,
  onClose,
  wouldSort,
  onMakeRule,
}: TransactionDialogProps) {
  const imported = t !== null && t.imported !== null
  const [date, setDate] = useState(t?.date ?? (today < trackingStart ? trackingStart : today))
  const [description, setDescription] = useState(t?.description ?? '')
  const [amount, setAmount] = useState(t ? (Math.abs(t.cents) / 100).toFixed(2) : '')
  const [direction, setDirection] = useState<'out' | 'in'>(t && t.cents > 0 ? 'in' : 'out')
  const [account, setAccount] = useState(t?.account ?? startAccount)
  const [what, setWhat] = useState(whatValue(t))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // The rule offered (D61): ticked or not, and its words (until changed, the description's offered words).
  const [ruling, setRuling] = useState(false)
  const [ownWords, setWords] = useState<string | null>(null)

  const read = parseAmount(amount)
  const cents = read.ok && read.value !== null ? toCents(read.value) : null
  const amountProblem = !read.ok ? read.problem : read.value === null || read.value === 0 ? 'An amount is needed' : cents === null ? 'Dollars and cents: at most two decimals' : null
  const fields: TypedFields = { date, description, cents: (cents ?? 0) * (direction === 'out' ? -1 : 1), account, what: whatOf(what) }
  // Each box's own problem, all shown at once; typedProblem (the data's own check) has the last word.
  const dateProblem = dateCheck(date, trackingStart, today)
  const descriptionProblem = description.trim() === '' ? 'A description is needed' : null
  const problem = amountProblem ?? typedProblem(fields, trackingStart, today)

  // A rule is offered when a Not sorted one (or a new one) is sorted here.
  const offersRule = (t === null || t.kind === 'unsorted') && what !== 'unsorted' && description.trim() !== ''
  const words = ownWords ?? offeredWords(description)
  const rule = offersRule && ruling ? draftOf(what, words) : null
  // A longer rule already there would sort this one first (D65), so the new rule wouldn't sort it.
  const longer = rule ? ruleFor([...budget.rules, { ...rule, id: '(new rule)', changed: '' }], description) : null
  const ruleProblem = rule
    ? (wordsProblem(words, budget.rules) ??
      (!matches(words, description)
        ? 'The words should be the start of this description, as whole words'
        : longer && longer.id !== '(new rule)'
          ? `The rule ${longer.words} sorts this one, its words being longer: untick this to sort it here by hand, or change that rule in Settings › Sorting rules`
          : null))
    : null

  const save = () => {
    setTried(true)
    if (ruleProblem) return
    if (imported) {
      if (what === whatValue(t)) return onClose()
      // The rule sorts this one with the rest; if it can't be made, this one is sorted by hand all the same.
      if (rule && onMakeRule(rule)) return onClose()
      return onWhat(whatOf(what))
    }
    if (amountProblem || problem) return
    // Saved Not sorted, the new rule then sorts it with the rest (App sorts after every change).
    if (rule && onMakeRule(rule)) return onSave({ ...fields, what: { kind: 'unsorted' } })
    onSave(fields)
  }
  const sortedBy = t?.sortedBy === PAIR ? 'pair' : t?.sortedBy ? (budget.rules.find((r) => r.id === t.sortedBy) ?? null) : null

  const accountName = (id: string) => budget.accounts.find((a) => a.id === id)?.name ?? 'An account no longer there'
  const title = !t ? 'Add a transaction' : imported ? 'Imported transaction' : 'Edit transaction'

  // What sorted it, when not by hand; choosing again here sorts it by hand.
  const sortedNote = sortedBy && what === whatValue(t) && (
    <p className="sub wide" data-testid="sorted-by">
      {sortedBy === 'pair' ? (
        <>Paired with its {t!.cents < 0 ? 'rebate' : 'fee'}: an international fee that ING gave back, so not spending.</>
      ) : (
        <>
          Sorted by the rule <span className="mono">{sortedBy.words}</span>. Choosing here sorts this one by hand, and the rule stays (Settings › Sorting rules).
        </>
      )}
    </p>
  )
  // The others it would sort: a Not sorted one already kept counts itself in wouldSort; a new one isn't kept yet.
  const n = rule && !ruleProblem ? wouldSort(rule) : 0
  const others = t !== null && t.kind === 'unsorted' && matches(words, t.description) ? Math.max(0, n - 1) : n
  const ruleOffer = offersRule && (
    <div className="rule-offer wide">
      <label className="check">
        <input type="checkbox" checked={ruling} onChange={(e) => setRuling(e.target.checked)} />
        <span>Also make a rule: descriptions starting with these words are sorted as this, now and in later imports</span>
      </label>
      {ruling && (
        <>
          <TextField id="tx-rule-words" label="Descriptions starting" value={words} onChange={setWords} problem={tried ? ruleProblem : null} wide />
          {!ruleProblem && (
            <span className="sub">
              {others === 0 ? 'It sorts this one.' : `It sorts this one and ${others} more not sorted yet.`} Rules are in Settings › Sorting rules.
            </span>
          )}
        </>
      )}
    </div>
  )

  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Remove this transaction? It goes from Tracking.</p>
            <div className="buttons">
              <button type="button" className="btn outline" autoFocus onClick={() => setConfirming(false)}>
                Keep it
              </button>
              <button type="button" className="btn danger" onClick={onRemove}>
                Remove
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="buttons">
              {t && !imported && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Remove
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {t ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      {imported && t ? (
        <>
          <dl className="facts">
            <div>
              <dt>Date</dt>
              <dd>{showDate(t.date)}</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd className={t.cents > 0 ? 'money-in' : undefined}>{centsText(t.cents)}</dd>
            </div>
            <div className="wide">
              <dt>Description</dt>
              <dd>{t.description}</dd>
            </div>
            <div className="wide">
              <dt>Account</dt>
              <dd>{accountName(t.account)}</dd>
            </div>
          </dl>
          <p className="sub">
            Imported from the bank's export, so its date, description and amount stay as the bank has them. If an import went wrong, undo it on Tracking.
          </p>
          <div className="form" onKeyDown={enterSaves(save)}>
            <WhatField value={what} onChange={setWhat} lines={budget.lines} />
            {sortedNote}
            {ruleOffer}
          </div>
        </>
      ) : (
        <div className="form" onKeyDown={enterSaves(save)}>
          <div className="field">
            <label className="label" htmlFor="tx-date">
              Date
            </label>
            <input
              id="tx-date"
              className="input"
              type="date"
              min={trackingStart}
              max={today}
              value={date}
              aria-invalid={tried && dateProblem !== null}
              aria-describedby={tried && dateProblem ? 'tx-date-problem' : undefined}
              onChange={(e) => setDate(e.target.value)}
            />
            {tried && dateProblem && (
              <span id="tx-date-problem" className="problem">
                {dateProblem}.
              </span>
            )}
          </div>
          <AccountField accounts={budget.accounts} value={account} onChange={setAccount} />
          <TextField id="tx-description" label="Description" value={description} onChange={setDescription} problem={tried ? descriptionProblem : null} wide />
          <TextField id="tx-amount" label="Amount" value={amount} onChange={setAmount} problem={tried ? amountProblem : null} numeric />
          <div className="field">
            <span className="label">Money</span>
            <Switch
              label="Money out or in"
              choices={[
                { value: 'out', label: 'Out' },
                { value: 'in', label: 'In' },
              ]}
              value={direction}
              onChange={setDirection}
              soft
            />
          </div>
          <WhatField value={what} onChange={setWhat} lines={budget.lines} />
          {sortedNote}
          {ruleOffer}
        </div>
      )}
    </Dialog>
  )
}

function AccountField({ accounts, value, onChange }: { accounts: Account[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label className="label" htmlFor="tx-account">
        Account
      </label>
      <select id="tx-account" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
        {!accounts.some((a) => a.id === value) && <option value={value}>An account no longer there: choose one</option>}
      </select>
    </div>
  )
}

/**
 * What it is: Not sorted, a budget line (by group), Pay, Irregular income,
 * Mortgage (D66), ETF contribution and Extra repayment (D73), Not spending
 * (design §4). For a rule (step 7) there's no Not sorted: until one
 * is chosen, the value is "" and the box reads Choose….
 */
export function WhatField({
  value,
  onChange,
  lines,
  id = 'tx-what',
  label = 'What it is',
  forRule = false,
  wide = true,
}: {
  value: string
  onChange: (v: string) => void
  lines: StoredLine[]
  id?: string
  label?: string
  forRule?: boolean
  /** Across the form (the dialogs), or beside the box before it (the "New rule?" card). */
  wide?: boolean
}) {
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {forRule ? (
          value === '' && (
            <option value="" disabled>
              Choose…
            </option>
          )
        ) : (
          <option value="unsorted">{KIND_NAMES.unsorted}</option>
        )}
        {value.startsWith('line:') && !lines.some((l) => `line:${l.id}` === value) && <option value={value}>A removed line: choose another</option>}
        {GROUPS.map((g) => {
          const inGroup = lines.filter((l) => l.group === g)
          return (
            inGroup.length > 0 && (
              <optgroup key={g} label={GROUP_NAMES[g]}>
                {inGroup.map((l) => (
                  <option key={l.id} value={`line:${l.id}`}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            )
          )
        })}
        <optgroup label="Not a budget line">
          <option value="income">{KIND_NAMES.income}</option>
          <option value="irregular-income">{KIND_NAMES['irregular-income']}</option>
          <option value="mortgage">{KIND_NAMES.mortgage}</option>
          <option value="etf">{KIND_NAMES.etf}</option>
          <option value="extra-repayment">{KIND_NAMES['extra-repayment']}</option>
          <option value="not-spending">{KIND_NAMES['not-spending']}</option>
        </optgroup>
      </select>
      {!forRule && (
        <span className="sub">
          Not spending: transfers between your own accounts (a top-up to the emergency reserve too: it goes in the reserve's ledger), and fees with their
          rebates. ETF contribution and Extra repayment: the money order's transfers out. None of them count as spending.
        </span>
      )}
    </div>
  )
}
