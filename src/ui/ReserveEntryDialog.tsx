// Adding or opening an emergency reserve entry (step 10, D75), a dialog as a
// budget line's is (D53): when (a day, or a whole month as the workbook's
// periods are), what it was, and the amount in or out. Nothing changes until
// Save; Cancel, Close and Escape leave it as it was; Delete entry asks first.
import { useState } from 'react'
import { entryProblem, WHAT_LENGTH, type EntryFields } from '../data/reserve'
import type { StoredMovement } from '../data/types'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, money, parseAmount, toCents } from './money'
import { Switch } from './Switch'

export interface ReserveEntryDialogProps {
  /** The entry to open, or null to add one. */
  entry: StoredMovement | null
  /** Today, YYYY-MM-DD: no entry after it. */
  today: string
  onSave: (fields: EntryFields) => void
  onRemove: () => void
  onClose: () => void
}

type When = 'day' | 'month'
type Direction = 'in' | 'out'

export function ReserveEntryDialog({ entry, today, onSave, onRemove, onClose }: ReserveEntryDialogProps) {
  // In whole cents, so a workbook row's difference (920.10 − 350.05) shows as typed, not 570.0499999.
  const net = entry ? (Math.round(entry.cashIn * 100) - Math.round(entry.cashOut * 100)) / 100 : 0
  const [when, setWhen] = useState<When>(entry && entry.date.length === 7 ? 'month' : 'day')
  const [day, setDay] = useState(entry && entry.date.length === 10 ? entry.date : today)
  const [month, setMonth] = useState(entry ? entry.date.slice(0, 7) : today.slice(0, 7))
  const [what, setWhat] = useState(entry?.what ?? '')
  const [amount, setAmount] = useState(entry ? amountText(Math.abs(net)) : '')
  const [direction, setDirection] = useState<Direction>(net < 0 ? 'out' : 'in')
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const read = parseAmount(amount)
  const cents = read.ok && read.value !== null ? toCents(read.value) : null
  const amountProblem = !read.ok ? read.problem : read.value === null || read.value === 0 ? 'An amount is needed' : cents === null ? 'Dollars and cents: at most two decimals' : null
  const dollarsTyped = (cents ?? 0) / 100
  // A workbook row can hold cash in and out at once: shown as its difference, and kept as it is unless the amount or direction changes.
  const both = entry !== null && entry.cashIn > 0 && entry.cashOut > 0
  const keepsBoth = both && amount === amountText(Math.abs(net)) && direction === (net < 0 ? 'out' : 'in')
  const fields: EntryFields = {
    date: when === 'day' ? day : month,
    what,
    cashIn: keepsBoth ? entry.cashIn : direction === 'in' ? dollarsTyped : 0,
    cashOut: keepsBoth ? entry.cashOut : direction === 'out' ? dollarsTyped : 0,
  }
  // The data's own check (entryProblem) has the last word: each problem shows by its box, the
  // date's and what it was's by theirs, anything else by the amount, so Save never does nothing silently.
  const problem = amountProblem ?? entryProblem(fields, today)
  const dateProblem = problem && /date|month|today/i.test(problem) ? problem : null
  const whatProblem = problem && /letters/.test(problem) ? problem : null
  const moneyProblem = problem && !dateProblem && !whatProblem ? problem : null
  // Switching between a day and a whole month keeps the month chosen.
  const chooseWhen = (w: When) => {
    if (w === 'month') setMonth(day.slice(0, 7))
    else if (day.slice(0, 7) !== month) setDay(`${month}-01` > today ? today : `${month}-01`)
    setWhen(w)
  }

  const save = () => {
    setTried(true)
    if (problem) return
    onSave(fields)
  }

  return (
    <Dialog
      title={entry ? 'Reserve entry' : 'Add a reserve entry'}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Delete this entry? The reserve's balance changes by it.</p>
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
              {entry && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Delete entry
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {entry ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <p className="sub">Money that has already moved into or out of the reserve: a top-up once it's transferred, or what was taken out for an emergency.</p>
      <div className="form" onKeyDown={enterSaves(save)}>
        <div className="field wide">
          <span className="label">When</span>
          <Switch
            label="A day or a whole month"
            choices={[
              { value: 'day', label: 'A day' },
              { value: 'month', label: 'A whole month' },
            ]}
            value={when}
            onChange={chooseWhen}
            soft
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="reserve-date">
            {when === 'day' ? 'Date' : 'Month'}
          </label>
          {when === 'day' ? (
            <input
              id="reserve-date"
              className="input"
              type="date"
              max={today}
              value={day}
              aria-invalid={tried && dateProblem !== null}
              aria-describedby={tried && dateProblem ? 'reserve-date-problem' : undefined}
              onChange={(e) => setDay(e.target.value)}
            />
          ) : (
            <input
              id="reserve-date"
              className="input"
              type="month"
              max={today.slice(0, 7)}
              value={month}
              aria-invalid={tried && dateProblem !== null}
              aria-describedby={tried && dateProblem ? 'reserve-date-problem' : undefined}
              onChange={(e) => setMonth(e.target.value)}
            />
          )}
          {tried && dateProblem && (
            <span id="reserve-date-problem" className="problem">
              {dateProblem}.
            </span>
          )}
        </div>
        <TextField id="reserve-what" label="What it was" value={what} onChange={setWhat} problem={tried ? whatProblem : null} placeholder="Top-up, car repair…" />
        <TextField id="reserve-amount" label="Amount" value={amount} onChange={setAmount} problem={tried ? moneyProblem : null} numeric />
        <div className="field">
          <span className="label">Money</span>
          <Switch
            label="Into or out of the reserve"
            choices={[
              { value: 'in', label: 'In' },
              { value: 'out', label: 'Out' },
            ]}
            value={direction}
            onChange={setDirection}
            soft
          />
        </div>
        {both && (
          <p className="sub wide">
            From the workbook, where this row has {money(entry.cashIn)} in and {money(entry.cashOut)} out: shown here as the difference. Changing the amount
            makes it one or the other; the month's top-up is its cash in.
          </p>
        )}
        {what.length > WHAT_LENGTH - 10 && !whatProblem && (
          <p className="sub wide">
            {WHAT_LENGTH - what.length} letters left.
          </p>
        )}
      </div>
    </Dialog>
  )
}
