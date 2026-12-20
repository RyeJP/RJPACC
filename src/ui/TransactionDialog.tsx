// Typing a transaction in, or opening one (step 6; D5, D57, D58): a dialog,
// as a budget line's is (D53). Nothing changes until Save; Cancel, Close and
// Escape leave it as it was; Remove asks once more first.
//
// A typed-in transaction can change in every field. An imported one is the
// bank's record: its date, description, amount and account are shown but stay
// as they are, and only what it is can change (D58).
import { useState } from 'react'
import type { Account, BudgetFile, Transaction } from '../data/types'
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
}

/** What it is, as the select box holds it: a kind, or "line:" and the line's ID. */
const whatValue = (t: Transaction | null): string => (!t ? 'unsorted' : t.kind === 'spending' ? `line:${t.line}` : t.kind)
const whatOf = (v: string): What => (v.startsWith('line:') ? { kind: 'spending', line: v.slice(5) } : { kind: v as Exclude<What['kind'], 'spending'> })

export function TransactionDialog({ transaction: t, budget, account: startAccount, trackingStart, today, onSave, onWhat, onRemove, onClose }: TransactionDialogProps) {
  const imported = t !== null && t.imported !== null
  const [date, setDate] = useState(t?.date ?? (today < trackingStart ? trackingStart : today))
  const [description, setDescription] = useState(t?.description ?? '')
  const [amount, setAmount] = useState(t ? (Math.abs(t.cents) / 100).toFixed(2) : '')
  const [direction, setDirection] = useState<'out' | 'in'>(t && t.cents > 0 ? 'in' : 'out')
  const [account, setAccount] = useState(t?.account ?? startAccount)
  const [what, setWhat] = useState(whatValue(t))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const read = parseAmount(amount)
  const cents = read.ok && read.value !== null ? toCents(read.value) : null
  const amountProblem = !read.ok ? read.problem : read.value === null || read.value === 0 ? 'An amount is needed' : cents === null ? 'Dollars and cents: at most two decimals' : null
  const fields: TypedFields = { date, description, cents: (cents ?? 0) * (direction === 'out' ? -1 : 1), account, what: whatOf(what) }
  // Each box's own problem, all shown at once; typedProblem (the data's own check) has the last word.
  const dateProblem = dateCheck(date, trackingStart, today)
  const descriptionProblem = description.trim() === '' ? 'A description is needed' : null
  const problem = amountProblem ?? typedProblem(fields, trackingStart, today)

  const save = () => {
    setTried(true)
    if (imported) return what === whatValue(t) ? onClose() : onWhat(whatOf(what))
    if (!amountProblem && !problem) onSave(fields)
  }

  const accountName = (id: string) => budget.accounts.find((a) => a.id === id)?.name ?? 'An account no longer there'
  const title = !t ? 'Add a transaction' : imported ? 'Imported transaction' : 'Edit transaction'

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
          <div className="form">
            <WhatField value={what} onChange={setWhat} budget={budget} />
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
          <WhatField value={what} onChange={setWhat} budget={budget} />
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

/** What it is: Not sorted, a budget line (by group), Pay, Irregular income, Not spending (design §4). */
function WhatField({ value, onChange, budget }: { value: string; onChange: (v: string) => void; budget: BudgetFile }) {
  return (
    <div className="field wide">
      <label className="label" htmlFor="tx-what">
        What it is
      </label>
      <select id="tx-what" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="unsorted">{KIND_NAMES.unsorted}</option>
        {value.startsWith('line:') && !budget.lines.some((l) => `line:${l.id}` === value) && <option value={value}>A removed line: choose another</option>}
        {GROUPS.map((g) => {
          const lines = budget.lines.filter((l) => l.group === g)
          return (
            lines.length > 0 && (
              <optgroup key={g} label={GROUP_NAMES[g]}>
                {lines.map((l) => (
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
          <option value="not-spending">{KIND_NAMES['not-spending']}</option>
        </optgroup>
      </select>
      <span className="sub">Not spending: transfers between your own accounts, and fees with their rebates. They're shown, but never counted as spending.</span>
    </div>
  )
}
