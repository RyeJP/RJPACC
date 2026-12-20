// Editing one budget line, or adding one (D53): a dialog with every field a
// line has (design §3). Nothing changes until Save; Cancel, Close and Escape
// leave the line as it was. Remove asks once more first.
//
// The plan overrides follow the workbook (05-explainers, "Blank and zero in
// the plans"): a blank Frugal or Emergency uses the Normal amount; 0 pauses
// the cost in that plan.
import { useState, type KeyboardEvent } from 'react'
import type { StoredLine } from '../data/types'
import { FREQUENCIES, SHARED, type Frequency, type Group, type Person } from '../engine/types'
import { Dialog } from './Dialog'
import { amountText, parseAmount } from './money'
import { FREQUENCY_NAMES, GROUP_NAMES, MONTHS, ownerName } from './words'

/** A line's fields, without its ID and time. */
export type LineFields = Omit<StoredLine, 'id' | 'changed'>

const ONE_NAME: Record<Group, string> = { living: 'living cost', home: 'home cost', subscriptions: 'service' }

export interface LineDialogProps {
  /** The line to edit, or null to add one to `group`. */
  line: StoredLine | null
  group: Group
  people: Person[]
  /** The other lines' names in this group, to refuse a second line with the same name. */
  takenNames: string[]
  /** How many transactions are sorted to it: removing it puts them back to Not sorted. */
  sorted?: number
  /** How many sorting rules sort to it: removing it deletes them (step 7, D65). */
  rules?: number
  onSave: (fields: LineFields) => void
  onRemove: () => void
  onClose: () => void
}

export function LineDialog({ line, group, people, takenNames, sorted = 0, rules = 0, onSave, onRemove, onClose }: LineDialogProps) {
  const [name, setName] = useState(line?.name ?? '')
  const [owner, setOwner] = useState(line?.owner ?? SHARED)
  const [frequency, setFrequency] = useState<Frequency>(line?.frequency ?? 'monthly')
  const [firstDue, setFirstDue] = useState<number | null>(line?.firstDue ?? null)
  const [normal, setNormal] = useState(amountText(line?.normal ?? null))
  const [frugal, setFrugal] = useState(amountText(line?.frugal ?? null))
  const [emergency, setEmergency] = useState(amountText(line?.emergency ?? null))
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const dueMatters = frequency === 'quarterly' || frequency === 'annual'
  const nameProblem =
    name.trim() === ''
      ? 'A name is needed'
      : takenNames.some((n) => n.trim().toLowerCase() === name.trim().toLowerCase())
        ? `There's already a line called ${name.trim()} in ${GROUP_NAMES[group]}`
        : null
  const n = parseAmount(normal)
  const normalProblem = !n.ok ? n.problem : n.value === null ? 'The Normal amount is needed (0 if it costs nothing)' : null
  const f = parseAmount(frugal)
  const e = parseAmount(emergency)
  const ok = !nameProblem && !normalProblem && f.ok && e.ok

  const save = () => {
    setTried(true)
    if (!ok || !n.ok || !f.ok || !e.ok) return
    onSave({
      name: name.trim(),
      group,
      owner,
      frequency,
      normal: n.value ?? 0,
      frugal: f.value,
      emergency: e.value,
      firstDue: dueMatters ? firstDue : null,
    })
  }

  const title = line ? `Edit ${line.name}` : `Add a ${ONE_NAME[group]}`
  const owners = [SHARED, ...people.map((p) => p.id)]

  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>
              Remove <b>{line?.name}</b> from the budget? It goes from every plan.
              {sorted > 0 && ` The ${sorted} ${sorted === 1 ? 'transaction' : 'transactions'} sorted to it go back to Not sorted, or to another sorting rule that matches.`}
              {rules > 0 && ` The ${rules === 1 ? 'sorting rule' : `${rules} sorting rules`} for it ${rules === 1 ? 'is' : 'are'} deleted.`}
              {sorted > 0 && " That's in every month: one marked complete keeps the line's plan, and its spending shows there as Not sorted."}
            </p>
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
              {line && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Remove line
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {line ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <div className="form" onKeyDown={enterSaves(save)}>
        <TextField id="line-name" label="Name" value={name} onChange={setName} problem={tried ? nameProblem : null} wide />
        <div className="field">
          <label className="label" htmlFor="line-owner">
            Owner
          </label>
          <select id="line-owner" className="input" value={owner} onChange={(ev) => setOwner(ev.target.value)}>
            {owners.map((o) => (
              <option key={o} value={o}>
                {ownerName(o, people)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="line-often">
            How often
          </label>
          <select id="line-often" className="input" value={frequency} onChange={(ev) => setFrequency(ev.target.value as Frequency)}>
            {FREQUENCIES.map((fr) => (
              <option key={fr} value={fr}>
                {FREQUENCY_NAMES[fr]}
              </option>
            ))}
          </select>
        </div>
        {dueMatters && (
          <div className="field">
            <label className="label" htmlFor="line-due">
              First due
            </label>
            <select id="line-due" className="input" value={firstDue ?? ''} onChange={(ev) => setFirstDue(ev.target.value === '' ? null : Number(ev.target.value))}>
              <option value="">Not set</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="sub wide">
          Amounts as paid: each time it's paid ({FREQUENCY_NAMES[frequency].toLowerCase()}). Leave Frugal or Emergency blank to use the Normal amount; 0
          pauses it in that plan.
        </p>
        <TextField id="line-normal" label="Normal" plan="n" value={normal} onChange={setNormal} problem={tried ? normalProblem : null} numeric />
        <TextField id="line-frugal" label="Frugal" plan="f" value={frugal} onChange={setFrugal} problem={tried && !f.ok ? f.problem : null} numeric placeholder="same" />
        <TextField
          id="line-emergency"
          label="Emergency"
          plan="e"
          value={emergency}
          onChange={setEmergency}
          problem={tried && !e.ok ? e.problem : null}
          numeric
          placeholder="same"
        />
      </div>
    </Dialog>
  )
}

/** Enter in a text box saves, as the Save button does. */
export const enterSaves = (save: () => void) => (ev: KeyboardEvent<HTMLElement>) => {
  if (ev.key === 'Enter' && ev.target instanceof HTMLInputElement) {
    ev.preventDefault()
    save()
  }
}

/** A labelled box, with its problem under it once Save has been pressed. */
export function TextField({
  id,
  label,
  value,
  onChange,
  problem,
  numeric = false,
  wide = false,
  plan,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  problem: string | null
  numeric?: boolean
  wide?: boolean
  plan?: 'n' | 'f' | 'e'
  placeholder?: string
}) {
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label className={`label${plan ? ` plan-${plan}` : ''}`} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`input${numeric ? ' amount' : ''}`}
        inputMode={numeric ? 'decimal' : undefined}
        value={value}
        placeholder={placeholder}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(ev) => onChange(ev.target.value)}
      />
      {problem && (
        <span id={`${id}-problem`} className="problem">
          {problem}.
        </span>
      )}
    </div>
  )
}
