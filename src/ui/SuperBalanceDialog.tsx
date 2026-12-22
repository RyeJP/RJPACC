// Adding or opening a super balance (step 15b, D104), a dialog as a reserve
// entry's is: whose it is (once there are two people), the day, and the
// balance the fund's statement or app gave. Nothing changes until Save;
// Cancel, Close and Escape leave it as it was; Delete asks first.
import { useState } from 'react'
import type { SuperBalanceFields, SuperBalanceProblems } from '../data/superannuation'
import type { StoredSuperBalance } from '../data/types'
import type { Person } from '../engine/types'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, parseAmount } from './money'
import { Switch } from './Switch'

export interface SuperBalanceDialogProps {
  /** The balance to open, or null to add one. */
  balance: StoredSuperBalance | null
  /** Whose a new one is, to start with. */
  person: string
  people: Person[]
  /** Today, YYYY-MM-DD: no balance after it. */
  today: string
  /** The data's own check (superBalanceProblems), with the balance's ID. */
  problemsOf: (fields: SuperBalanceFields) => SuperBalanceProblems
  onSave: (fields: SuperBalanceFields) => void
  onRemove: () => void
  onClose: () => void
}

export function SuperBalanceDialog({ balance, person: firstPerson, people, today, problemsOf, onSave, onRemove, onClose }: SuperBalanceDialogProps) {
  const [person, setPerson] = useState(balance?.person ?? firstPerson)
  const [date, setDate] = useState(balance?.date ?? today)
  const [amount, setAmount] = useState(amountText(balance?.amount ?? null))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const read = parseAmount(amount)
  // An amount typed as the balance already had it keeps its figure exactly.
  const value = balance && amount === amountText(balance.amount) ? balance.amount : read.ok ? read.value : null
  const fields: SuperBalanceFields = { person, date, amount: value }
  const problems: SuperBalanceProblems = { ...problemsOf(fields), ...(read.ok ? {} : { amount: read.problem }) }
  const name = people.find((p) => p.id === person)?.name ?? 'This person'

  const save = () => {
    setTried(true)
    if (Object.keys(problems).length > 0) return
    onSave(fields)
  }

  return (
    <Dialog
      title={balance ? `${name}’s super balance` : 'Add a super balance'}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Delete this balance? The chart and table no longer show it, and the projection starts from the newest one left.</p>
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
      <p className="sub">The balance your fund’s statement or app shows, on the day it’s for. The projection starts from each person’s newest.</p>
      <div className="form" onKeyDown={enterSaves(save)}>
        {people.length > 1 && (
          <div className="field wide">
            <span className="label">Whose</span>
            <Switch label="Whose super" choices={people.map((p) => ({ value: p.id, label: p.name }))} value={person} onChange={setPerson} soft />
            {tried && problems.person && <span className="problem">{problems.person}.</span>}
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="super-date">
            Date
          </label>
          <input
            id="super-date"
            className="input"
            type="date"
            max={today}
            value={date}
            aria-invalid={tried && problems.date !== undefined}
            aria-describedby={tried && problems.date ? 'super-date-problem' : undefined}
            onChange={(e) => setDate(e.target.value)}
          />
          {tried && problems.date && (
            <span id="super-date-problem" className="problem">
              {problems.date}.
            </span>
          )}
        </div>
        <TextField id="super-amount" label="Balance" value={amount} onChange={setAmount} problem={tried ? (problems.amount ?? null) : null} numeric />
        {people.length < 2 && tried && problems.person && <p className="problem wide">{problems.person}.</p>}
      </div>
    </Dialog>
  )
}
