// Settings › People and Settings › Plans and money order (step 5), as the
// canvas's Settings board draws them.
//
// People: Riley, and at most one more (D16, D24). Adding the partner brings
// the Household / person switch to This month and Budget (design §2).
// Removing the partner waits until nothing is theirs (cantRemove), and goes on
// the removed list (D52).
//
// Plans and money order: the plan being tracked and the money order's five
// figures (workbook Summary B24 to B27, Reserve B9, and the maximum price, D20),
// each saved when you leave its box or press Enter, as Remind me after does.
// Since step 6, also Tracking starts (D56): transactions before it are kept
// but not shown or counted.
import { useEffect, useState } from 'react'
import type { SettingsChange } from '../data/budget-file'
import { isDate } from '../data/check'
import type { LoanKind, StoredPerson, StoredSettings } from '../data/types'
import { PLANS, type Plan } from '../engine/types'
import { showDate } from './dates'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, parseAmount } from './money'
import { PLAN_NAMES } from './words'

export interface PeopleProps {
  people: StoredPerson[]
  /** Why a person can't be removed, or null if they can. */
  cantRemove: (id: string) => string | null
  onAdd: (name: string) => void
  onRename: (id: string, name: string) => void
  onRemove: (id: string) => void
}

type Naming = { id: string | null; name: string } | null

export function PeopleCard({ people, cantRemove, onAdd, onRename, onRemove }: PeopleProps) {
  const [naming, setNaming] = useState<Naming>(null)
  const [removing, setRemoving] = useState<StoredPerson | null>(null)
  // Whose removal was refused. The reason is worked out afresh each time, so it goes once it no longer holds.
  const [refusedId, setRefusedId] = useState<string | null>(null)
  const refused = refusedId ? cantRemove(refusedId) : null

  const remove = (p: StoredPerson) => {
    const why = cantRemove(p.id)
    setRefusedId(why ? p.id : null)
    if (!why) setRemoving(p)
  }
  const name = (n: Naming) => {
    setRefusedId(null)
    setNaming(n)
  }

  return (
    <section className="card" aria-labelledby="people">
      <h2 id="people">People</h2>
      <div className="rows">
        {people.map((p, i) => (
          <div key={p.id} className="row">
            <div>
              <b>{p.name}</b> {i === 0 && <span className="sub">· you</span>}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={() => name({ id: p.id, name: p.name })} aria-label={`Rename ${p.name}`}>
                Rename
              </button>
              {i > 0 && (
                <button type="button" className="btn outline" onClick={() => remove(p)} aria-label={`Remove ${p.name}`}>
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
        {people.length < 2 && (
          <div className="row">
            <span className="sub">A partner can be added at any time; their own pay and lines then sit beside yours.</span>
            <button type="button" className="btn outline" onClick={() => name({ id: null, name: '' })}>
              Add a partner
            </button>
          </div>
        )}
      </div>
      {refused && (
        <p className="problem" role="alert">
          {refused}.
        </p>
      )}
      <p className="sub">Each line and income belongs to Shared or one person. The Household switch shows once there are two.</p>

      {naming && (
        <NameDialog
          adding={naming.id === null}
          name={naming.name}
          onSave={(name) => {
            if (naming.id === null) onAdd(name)
            else onRename(naming.id, name)
            setNaming(null)
          }}
          onClose={() => setNaming(null)}
        />
      )}
      {removing && (
        <Dialog
          title={`Remove ${removing.name}`}
          onClose={() => setRemoving(null)}
          foot={
            <>
              <span />
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setRemoving(null)}>
                  Keep them
                </button>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    onRemove(removing.id)
                    setRemoving(null)
                  }}
                >
                  Remove
                </button>
              </div>
            </>
          }
        >
          <p>{removing.name} owns nothing in the budget now. Removing them hides the Household switch again; they can be added back at any time.</p>
        </Dialog>
      )}
    </section>
  )
}

function NameDialog({ adding, name: start, onSave, onClose }: { adding: boolean; name: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(start)
  const [tried, setTried] = useState(false)
  const problem = name.trim() === '' ? 'A name is needed' : null
  const save = () => {
    setTried(true)
    if (!problem) onSave(name.trim())
  }
  return (
    <Dialog
      title={adding ? 'Add a partner' : `Rename ${start}`}
      onClose={onClose}
      foot={
        <>
          <span />
          <div className="buttons">
            <button type="button" className="btn outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn main" onClick={save}>
              {adding ? 'Add' : 'Save'}
            </button>
          </div>
        </>
      }
    >
      <div className="form" onKeyDown={enterSaves(save)}>
        <TextField id="person-name" label="Name" value={name} onChange={setName} problem={tried ? problem : null} wide />
      </div>
    </Dialog>
  )
}

type PlanFigure = 'cashBuffer' | 'etfTarget' | 'extraLoanTarget' | 'reserveMonths' | 'maxPrice'

const FIGURES: { key: PlanFigure; label: string; months?: boolean }[] = [
  { key: 'cashBuffer', label: 'Cash buffer to keep, a month' },
  { key: 'etfTarget', label: 'ETF target, a month' },
  { key: 'extraLoanTarget', label: 'Extra loan target, a month' },
  { key: 'reserveMonths', label: 'Reserve covers, months', months: true },
  { key: 'maxPrice', label: 'Maximum purchase price' },
]

/** What the loan has beside it (step 17, D115). */
const LOAN_KIND_CHOICES: { kind: LoanKind; label: string }[] = [
  { kind: 'redraw', label: 'Redraw' },
  { kind: 'offset', label: 'Offset account' },
]

export function PlansCard({ settings, hidden, onChange }: { settings: StoredSettings; hidden: number; onChange: (change: SettingsChange) => void }) {
  return (
    <section className="card wide" aria-labelledby="plans">
      <h2 id="plans">Plans and money order</h2>
      <div className="field">
        <span className="label" id="tracking-label">
          Plan being tracked
        </span>
        <div role="group" aria-labelledby="tracking-label" className="switch plans">
          {PLANS.map((p: Plan) => (
            <button
              key={p}
              type="button"
              className={`seg plan-seg plan-${p[0]}`}
              aria-pressed={settings.trackingPlan === p}
              onClick={() => settings.trackingPlan !== p && onChange({ trackingPlan: p })}
            >
              {PLAN_NAMES[p]}
            </button>
          ))}
        </div>
        <span className="sub">Tracking (from step 8) and the projections use it; This month marks it.</span>
      </div>
      <div className="field">
        <span className="label" id="loan-kind-label">
          The loan has
        </span>
        <div role="group" aria-labelledby="loan-kind-label" className="switch">
          {LOAN_KIND_CHOICES.map((c) => (
            <button
              key={c.kind}
              type="button"
              className="seg"
              aria-pressed={settings.loanKind === c.kind}
              onClick={() => settings.loanKind !== c.kind && onChange({ loanKind: c.kind })}
            >
              {c.label}
            </button>
          ))}
        </div>
        <span className="sub">
          {settings.loanKind === 'offset'
            ? 'Loan and what-ifs shows the offset account, and what adding to it would change. The emergency reserve is kept in it.'
            : 'Loan and what-ifs shows the redraw and extra repayments, as the spreadsheet’s Redraw sheet.'}
        </span>
      </div>
      <div className="figure-grid">
        {FIGURES.map((f) => (
          <SettingFigure key={f.key} id={`plan-${f.key}`} label={f.label} value={settings[f.key]} months={f.months ?? false} onChange={(v) => onChange({ [f.key]: v })} />
        ))}
        <TrackingStart start={settings.trackingStart} hidden={hidden} onChange={(d) => onChange({ trackingStart: d })} />
      </div>
    </section>
  )
}

/** A figure saved when you leave its box or press Enter, not on every key. */
function SettingFigure({ id, label, value, months, onChange }: { id: string; label: string; value: number; months: boolean; onChange: (v: number) => void }) {
  const [text, setText] = useState(amountText(value))
  useEffect(() => setText(amountText(value)), [value])
  const read = parseAmount(text)
  const problem = !read.ok ? read.problem : read.value === null ? (months ? 'A number of months (0 for none)' : 'An amount is needed (0 for none)') : null
  const commit = () => {
    if (read.ok && read.value !== null && read.value !== value) onChange(read.value)
  }
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input amount"
        inputMode="decimal"
        value={text}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {problem && (
        <span id={`${id}-problem`} className="problem">
          {problem}.
        </span>
      )}
    </div>
  )
}

/**
 * Tracking starts (D28, D56): a date, saved when you leave the box or press
 * Enter. Moving it later hides the transactions before it, without removing
 * them; moving it back shows them again.
 */
function TrackingStart({ start, hidden, onChange }: { start: string; hidden: number; onChange: (d: string) => void }) {
  const [text, setText] = useState(start)
  useEffect(() => setText(start), [start])
  const valid = isDate(text) && text >= '2000-01-01'
  const commit = () => {
    if (valid && text !== start) onChange(text)
  }
  return (
    <div className="field">
      <label className="label" htmlFor="tracking-start">
        Tracking starts
      </label>
      <input
        id="tracking-start"
        className="input"
        type="date"
        min="2000-01-01"
        value={text}
        aria-invalid={!valid}
        aria-describedby="tracking-start-note"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      <span id="tracking-start-note" className={valid ? 'sub' : 'problem'}>
        {!valid
          ? 'A date, from 1 Jan 2000.'
          : hidden > 0
            ? `${hidden} ${hidden === 1 ? 'transaction' : 'transactions'} before ${showDate(start)} ${hidden === 1 ? 'is' : 'are'} kept, but not shown or counted.`
            : 'An import skips anything earlier.'}
      </span>
    </div>
  )
}
