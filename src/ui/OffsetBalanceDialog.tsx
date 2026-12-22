// Adding or opening an offset balance (step 17, D116), a dialog as a super
// balance's is: the day, and the balance the lender's app or statement gave.
// Nothing changes until Save; Cancel, Close and Escape leave it as it was;
// Delete asks first.
import { useState } from 'react'
import type { OffsetBalanceFields, OffsetBalanceProblems } from '../data/offset'
import type { StoredOffsetBalance } from '../data/types'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, parseAmount } from './money'

export interface OffsetBalanceDialogProps {
  /** The balance to open, or null to add one. */
  balance: StoredOffsetBalance | null
  /** Today, YYYY-MM-DD: no balance after it. */
  today: string
  /** The data's own check (offsetBalanceProblems), with the balance's ID. */
  problemsOf: (fields: OffsetBalanceFields) => OffsetBalanceProblems
  onSave: (fields: OffsetBalanceFields) => void
  onRemove: () => void
  onClose: () => void
}

export function OffsetBalanceDialog({ balance, today, problemsOf, onSave, onRemove, onClose }: OffsetBalanceDialogProps) {
  const [date, setDate] = useState(balance?.date ?? today)
  const [amount, setAmount] = useState(amountText(balance?.amount ?? null))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const read = parseAmount(amount)
  // An amount typed as the balance already had it keeps its figure exactly.
  const value = balance && amount === amountText(balance.amount) ? balance.amount : read.ok ? read.value : null
  const fields: OffsetBalanceFields = { date, amount: value }
  const problems: OffsetBalanceProblems = { ...problemsOf(fields), ...(read.ok ? {} : { amount: read.problem }) }

  const save = () => {
    setTried(true)
    if (Object.keys(problems).length > 0) return
    onSave(fields)
  }

  return (
    <Dialog
      title={balance ? 'Offset balance' : 'Add an offset balance'}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Delete this balance? The offset counts from the one before it (or the reserve, if there's none) again.</p>
            <div className="buttons">
              <button type="button" className="btn outline" autoFocus onClick={() => setConfirming(false)}>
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
              {balance && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Delete balance
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {balance ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <p className="sub">The offset account’s balance your bank’s app or statement shows, on the day it’s for. The emergency reserve is part of it.</p>
      <div className="form" onKeyDown={enterSaves(save)}>
        <div className="field">
          <label className="label" htmlFor="offset-date">
            Date
          </label>
          <input
            id="offset-date"
            className="input"
            type="date"
            max={today}
            value={date}
            aria-invalid={tried && problems.date !== undefined}
            aria-describedby={tried && problems.date ? 'offset-date-problem' : undefined}
            onChange={(e) => setDate(e.target.value)}
          />
          {tried && problems.date && (
            <span id="offset-date-problem" className="problem">
              {problems.date}.
            </span>
          )}
        </div>
        <TextField id="offset-amount" label="Balance" value={amount} onChange={setAmount} problem={tried ? (problems.amount ?? null) : null} numeric />
      </div>
    </Dialog>
  )
}
