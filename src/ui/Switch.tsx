// Pill-shaped switches (design §11): Household / a person (D30), and the
// period the Budget page's totals are shown per (D54).
import type { View } from '../engine'
import type { Person } from '../engine/types'

export function Switch<T extends string>({ label, choices, value, onChange, soft = false }: { label: string; choices: { value: T; label: string }[]; value: T; onChange: (v: T) => void; soft?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`switch${soft ? ' soft' : ''}`}>
      {choices.map((c) => (
        <button key={c.value} type="button" className="seg" aria-pressed={c.value === value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  )
}

/** "household", or a person's ID: what App keeps for the view. */
export type ViewId = string
export const HOUSEHOLD = 'household'

/** The engine's view for an ID; Household when the person isn't there (any more). */
export function viewOf(id: ViewId, people: Person[]): View {
  return id !== HOUSEHOLD && people.length > 1 && people.some((p) => p.id === id) ? { person: id } : 'household'
}

/** Household or a person; only shown once there are two people (design §2). */
export function ViewSwitch({ people, view, onView }: { people: Person[]; view: View; onView: (id: ViewId) => void }) {
  if (people.length < 2) return null
  const value = view === 'household' ? HOUSEHOLD : view.person
  return <Switch label="Whose figures" choices={[{ value: HOUSEHOLD, label: 'Household' }, ...people.map((p) => ({ value: p.id, label: p.name }))]} value={value} onChange={onView} />
}

export const PERIODS = ['weekly', 'fortnightly', 'monthly', 'annual'] as const
export type Period = (typeof PERIODS)[number]
export const PERIOD_NAMES: Record<Period, string> = { weekly: 'Week', fortnightly: 'Fortnight', monthly: 'Month', annual: 'Year' }

export function PeriodSwitch({ period, onPeriod }: { period: Period; onPeriod: (p: Period) => void }) {
  return <Switch label="Show totals per" choices={PERIODS.map((p) => ({ value: p, label: PERIOD_NAMES[p] }))} value={period} onChange={onPeriod} soft />
}
