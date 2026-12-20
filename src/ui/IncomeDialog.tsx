// Editing a person's regular net pay, or adding it (D24, D53): whose, how
// often it arrives, and how much each time. Irregular income (bonuses,
// refunds) is never budgeted (D26): it's tracked from step 7.
import { useState } from 'react'
import type { StoredIncome } from '../data/types'
import type { PayFrequency, Person } from '../engine/types'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, parseAmount } from './money'
import { FREQUENCY_NAMES } from './words'

const PAY_FREQUENCIES: PayFrequency[] = ['weekly', 'fortnightly', 'monthly']

export type IncomeFields = Omit<StoredIncome, 'id' | 'changed'>

export function IncomeDialog({
  income,
  people,
  owner: viewing = null,
  onSave,
  onRemove,
  onClose,
}: {
  /** The income to edit, or null to add one. */
  income: StoredIncome | null
  people: Person[]
  /** Whose view the Budget page shows: a new income starts as theirs (Riley's in the Household view). */
  owner?: string | null
  onSave: (fields: IncomeFields) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [owner, setOwner] = useState(income?.owner ?? viewing ?? people[0].id)
  const [frequency, setFrequency] = useState<PayFrequency>(income?.frequency ?? 'monthly')
  const [amount, setAmount] = useState(amountText(income?.amount ?? null))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const a = parseAmount(amount)
  const problem = !a.ok ? a.problem : a.value === null ? 'The net pay is needed' : null
  const save = () => {
    setTried(true)
    if (problem || !a.ok || a.value === null) return
    onSave({ owner, frequency, amount: a.value })
  }
  const whose = (id: string) => people.find((p) => p.id === id)?.name ?? 'Unknown'

  return (
    <Dialog
      title={income ? `Edit ${whose(income.owner)}'s pay` : 'Add income'}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Remove this pay from the budget? Take-home pay goes down by it in every plan.</p>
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
              {income && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Remove income
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {income ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <div className="form" onKeyDown={enterSaves(save)}>
        <div className="field">
          <label className="label" htmlFor="income-owner">
            Person
          </label>
          <select id="income-owner" className="input" value={owner} onChange={(ev) => setOwner(ev.target.value)}>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="income-often">
            How often
          </label>
          <select id="income-often" className="input" value={frequency} onChange={(ev) => setFrequency(ev.target.value as PayFrequency)}>
            {PAY_FREQUENCIES.map((fr) => (
              <option key={fr} value={fr}>
                {FREQUENCY_NAMES[fr]}
              </option>
            ))}
          </select>
        </div>
        <TextField id="income-amount" label="Net pay, each time" value={amount} onChange={setAmount} problem={tried ? problem : null} numeric />
        <p className="sub wide">Regular take-home pay only. Bonuses and refunds are tracked, never budgeted.</p>
      </div>
    </Dialog>
  )
}
