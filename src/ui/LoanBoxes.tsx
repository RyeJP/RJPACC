// The boxes of the Loan and what-ifs page (steps 12 and 13), and the
// Investing page's (step 15): saved when left or on Enter, a blank kept
// blank, as the Purchase page's are (D85).
import { useEffect, useState } from 'react'
import { percentToRate, rateToPercent } from '../data/purchase'
import { amountText, parseAmount } from './money'

export type BoxKind = 'amount' | 'months' | 'years' | 'points' | 'percent'

/**
 * A box saved when you leave it or press Enter, not on every key. Blank stays
 * blank (null). An amount in dollars, a whole number of months or years, a rate
 * change in percentage points (kept as a fraction: +1 point is 0.01), or a
 * rate in percent (kept as a fraction too: 6.25% is 0.0625). In a
 * table, the label is for screen readers only (`hideLabel`).
 */
export function Box({
  id,
  label,
  value,
  kind = 'amount',
  hint,
  hideLabel = false,
  problemOf,
  onChange,
}: {
  id: string
  label: string
  value: number | null
  kind?: BoxKind
  hint?: string
  hideLabel?: boolean
  problemOf: (v: number | null) => string | null
  onChange: (v: number | null) => void
}) {
  const shown = boxText(value, kind)
  const [text, setText] = useState(shown)
  useEffect(() => setText(shown), [shown])
  const read = readBox(text, kind)
  const problem = !read.ok ? read.problem : problemOf(read.value)
  const commit = () => {
    if (!read.ok || problem || text === shown) return
    if (read.value !== value) onChange(read.value)
  }
  return (
    <div className="field">
      <label className={hideLabel ? 'visually-hidden' : 'label'} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`input amount${hideLabel ? ' in-table' : ''}`}
        inputMode={kind === 'months' || kind === 'years' ? 'numeric' : kind === 'points' || kind === 'percent' ? 'text' : 'decimal'}
        value={text}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : hint ? `${id}-hint` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {problem ? (
        <span id={`${id}-problem`} className="problem">
          {problem}.
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className="sub">
            {hint}
          </span>
        )
      )}
    </div>
  )
}

/** A box's value as text: a rate change in points with its sign ("+1.5", "−0.25"); a rate in percent ("6.25%", "−2%"). */
export function boxText(value: number | null, kind: BoxKind): string {
  if (value === null) return ''
  if (kind === 'points') return pointsText(value)
  if (kind === 'percent') return percentText(value)
  return amountText(value)
}

/** A rate as a percentage, as typed: "6.25%", "−2%", "0%". */
export function percentText(rate: number): string {
  const percent = rateToPercent(rate)
  return `${percent < 0 ? '−' : ''}${Math.abs(percent)}%`
}

/** A rate change as points with its sign, as typed: "+1.5", "−0.25", "0". */
export function pointsText(change: number): string {
  const points = rateToPercent(change)
  const text = String(Math.abs(points))
  return points > 0 ? `+${text}` : points < 0 ? `−${text}` : '0'
}

export function readBox(text: string, kind: BoxKind): { ok: true; value: number | null } | { ok: false; problem: string } {
  if (kind === 'amount') return parseAmount(text)
  const t = text.trim()
  if (t === '') return { ok: true, value: null }
  if (kind === 'months') return /^\d+$/.test(t) ? { ok: true, value: Number(t) } : { ok: false, problem: 'A whole number of months, like 240' }
  if (kind === 'years') return /^\d+$/.test(t) ? { ok: true, value: Number(t) } : { ok: false, problem: 'A whole number of years, like 67' }
  const points = /^([+\-−]?)(\d+(?:\.\d*)?|\.\d+)%?$/.exec(t.replace(/\s/g, ''))
  if (!points) return { ok: false, problem: kind === 'percent' ? 'A percentage, like 6.5' : 'Percentage points, like +1.5 or −0.25' }
  const n = Number(points[2])
  return { ok: true, value: percentToRate(points[1] === '' || points[1] === '+' ? n : -n) }
}

/** A month box (the window's own month chooser): saved as soon as a whole month is chosen, or cleared. */
export function MonthPicker({
  id,
  label,
  value,
  min,
  max,
  hint,
  problemOf,
  onChange,
}: {
  id: string
  label: string
  value: string | null
  min: string
  max: string
  hint?: string
  problemOf: (m: string | null) => string | null
  onChange: (m: string | null) => void
}) {
  const [text, setText] = useState(value ?? '')
  // A month typed only partly: the window's month box reports it as blank, so it's held, never saved as a blank.
  const [partial, setPartial] = useState(false)
  useEffect(() => setText(value ?? ''), [value])
  const chosen = text === '' ? null : text
  const problem = partial ? 'A whole month: its name and year' : chosen !== null && !/^\d{4}-\d{2}$/.test(chosen) ? 'A month, like 2028-06' : problemOf(chosen)
  // Saved when the box is left or Enter is pressed, as the other boxes are.
  const commit = (box: HTMLInputElement) => {
    if (box.validity.badInput) return setPartial(true)
    setPartial(false)
    const m = box.value === '' ? null : box.value
    if ((m === null || /^\d{4}-\d{2}$/.test(m)) && !problemOf(m) && m !== value) onChange(m)
  }
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type="month"
        min={min}
        max={max}
        value={text}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          setText(e.target.value)
          setPartial(false)
        }}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
      />
      {problem ? (
        <span id={`${id}-problem`} className="problem">
          {problem}.
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className="sub">
            {hint}
          </span>
        )
      )}
    </div>
  )
}

/** One figure in a breakdown list: its name, an optional note, and the value. */
export function Figure({ name, value, note, strong = false }: { name: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div>
      <dt>
        {strong ? <b>{name}</b> : name}
        {note && <span className="muted"> · {note}</span>}
      </dt>
      <dd>{strong ? <b>{value}</b> : value}</dd>
    </div>
  )
}
