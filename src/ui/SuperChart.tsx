// A person's super over time (step 15b, D109): the balances typed in as dots,
// then the projection to retirement as a line in the dollars of each year
// (series blue), with the same in today's dollars as a dashed line, each end
// labelled directly (design §11's chart rules, as the Loan board's chart).
// The scale starts at 0. Pointing at the chart, or focusing it and pressing
// the arrow keys, steps through the balances and each birthday's projection,
// with its figures under the chart.
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { monthEndDay, type SuperProjection } from '../engine'
import type { SuperBalance } from '../engine/types'
import { niceStep } from './Bills'
import { showDate } from './dates'
import { monthYear } from './LoanChart'
import { dollars } from './money'
import { day, short } from './NetWorthChart'

const W = 900
const H = 280
const LEFT = 64
const RIGHT = 820
const TOP = 30
const BASE = 236

/** A place the readout can stop: a balance, or a birthday in the projection. */
interface Stop {
  kind: 'balance' | 'projected'
  key: string
  date: string
  value: number
  when: string
  text: string
}

export function SuperChart({ name, balances, projection }: { name: string; balances: SuperBalance[]; projection: SuperProjection | null }) {
  const [pointed, setAt] = useState<number | null>(null)
  const p = projection?.ok ? projection : null
  // Month 0 is the newest balance, on its own day; the others at their month's end.
  const path = p ? p.months.map((m, i) => ({ date: i === 0 ? p.start.date : monthEndDay(m.month), balance: m.balance, todays: m.todays })) : []
  const oldestFirst = [...balances].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const stops: Stop[] = [
    ...oldestFirst.map((b) => ({ kind: 'balance' as const, key: b.id, date: b.date, value: b.amount, when: showDate(b.date), text: `balance ${dollars(b.amount)}` })),
    ...(p?.rows ?? []).map((r) => ({
      kind: 'projected' as const,
      key: r.month,
      date: monthEndDay(r.month),
      value: r.balance,
      when: `Age ${r.age}, ${monthYear(r.month)}`,
      text: `projected ${dollars(r.balance)} then, ${dollars(r.todays)} in today’s dollars`,
    })),
  ]
  if (stops.length === 0) return null
  // A setting changed while the readout is showing can leave fewer stops (a lower retirement age): past the last, none.
  const at = pointed !== null && pointed < stops.length ? pointed : null

  const dates = [...stops.map((s) => s.date), ...path.map((m) => m.date)]
  const first = Math.min(...dates.map(day))
  const last = Math.max(...dates.map(day))
  const max = Math.max(...stops.map((s) => s.value), ...path.map((m) => Math.max(m.balance, m.todays)), 1)
  // About four grid lines (niceStep aims at three: a third of what it's given).
  const step = niceStep(max * (3 / 4))
  const hi = Math.max(Math.ceil(max / step) * step, step)
  const x = (date: string) => (last === first ? (LEFT + RIGHT) / 2 : LEFT + ((day(date) - first) / (last - first)) * (RIGHT - LEFT))
  const y = (v: number) => BASE - (v / hi) * (BASE - TOP)
  const grid = Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => i * step)
  const years = yearTicks(first, last)
  const line = (key: 'balance' | 'todays') => path.map((m, i) => `${i === 0 ? 'M' : 'L'}${x(m.date).toFixed(1)},${y(m[key]).toFixed(1)}`).join(' ')
  const end = path.at(-1)

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const px = ((e.clientX - box.left) / box.width) * W
    let nearest = 0
    stops.forEach((s, i) => {
      if (Math.abs(x(s.date) - px) < Math.abs(x(stops[nearest].date) - px)) nearest = i
    })
    if (nearest !== at) setAt(nearest)
  }
  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    const endAt = stops.length - 1
    if (e.key === 'Home') setAt(0)
    else if (e.key === 'End') setAt(endAt)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setAt(at === null ? endAt : Math.min(endAt, at + 1))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setAt(at === null ? endAt : Math.max(0, at - 1))
    else return
    e.preventDefault()
  }
  const summary =
    `${name}’s super: ${oldestFirst.map((b) => `${showDate(b.date)} ${dollars(b.amount)}`).join('; ')}` +
    (p ? `; projected ${dollars(p.atRetirement.balance)} at ${p.retireAge} (${dollars(p.atRetirement.todays)} in today’s dollars)` : '') +
    '. Use the arrow keys for each point’s figures.'

  return (
    <div className="loan-chart-box">
      <div className="chart-legend">
        <span>
          <svg width="12" height="12" aria-hidden="true">
            <circle cx="6" cy="6" r="5" className="chart-dot" />
          </svg>
          Balances from the fund
        </span>
        {p && (
          <>
            <span>
              <svg width="28" height="10" aria-hidden="true">
                <line x1="0" y1="5" x2="28" y2="5" className="line-series" />
              </svg>
              Projected, in dollars then
            </span>
            <span>
              <svg width="28" height="10" aria-hidden="true">
                <line x1="0" y1="5" x2="28" y2="5" className="line-context" />
              </svg>
              In today’s dollars
            </span>
          </>
        )}
      </div>
      <svg
        className="loan-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={summary}
        tabIndex={0}
        onPointerMove={move}
        onPointerLeave={() => setAt(null)}
        onKeyDown={keys}
        onBlur={() => setAt(null)}
      >
        {grid.map((v, i) => (
          <line key={v} x1={LEFT} x2={RIGHT} y1={y(v)} y2={y(v)} className={i === 0 ? 'chart-base' : 'chart-grid'} />
        ))}
        {grid.map((v) => (
          <text key={v} x={LEFT - 8} y={y(v) + 4.5} textAnchor="end" className="chart-tick">
            {short(v)}
          </text>
        ))}
        {years.map((yr) => (
          <text key={yr} x={x(`${yr}-01-01`)} y={BASE + 24} textAnchor="middle" className="chart-tick">
            {yr}
          </text>
        ))}
        {p && path.length > 1 && (
          <>
            <path d={line('todays')} className="line-context" />
            <path d={line('balance')} className="line-series" />
          </>
        )}
        {at !== null && <line x1={x(stops[at].date)} x2={x(stops[at].date)} y1={TOP} y2={BASE} className="chart-cursor" />}
        {oldestFirst.map((b) => (
          <circle key={b.id} cx={x(b.date)} cy={y(b.amount)} r={stops[at ?? -1]?.key === b.id ? 6 : 5} className="chart-dot" />
        ))}
        {at !== null && stops[at].kind === 'projected' && <circle cx={x(stops[at].date)} cy={y(stops[at].value)} r={5} className="chart-dot" />}
        {p && end ? (
          <>
            <text x={x(end.date) + 8} y={y(end.balance) + 4.5} textAnchor="start" className="chart-label strong">
              {short(end.balance)}
            </text>
            <text x={x(end.date) + 8} y={Math.max(y(end.todays), y(end.balance) + 18) + 4.5} textAnchor="start" className="chart-label">
              {short(end.todays)}
            </text>
          </>
        ) : (
          <text
            x={x(oldestFirst.at(-1)!.date)}
            y={y(oldestFirst.at(-1)!.amount) - 14}
            textAnchor={oldestFirst.length > 1 ? 'end' : 'middle'}
            className="chart-label strong"
          >
            {dollars(oldestFirst.at(-1)!.amount)}
          </text>
        )}
      </svg>
      <p className="chart-readout" aria-live="polite">
        {at === null ? (
          <span className="muted">Point at the chart, or focus it and use the arrow keys, for each balance and birthday’s figures.</span>
        ) : (
          <>
            <b>{stops[at].when}</b>
            {`: ${stops[at].text}`}
          </>
        )}
      </p>
    </div>
  )
}

/** The years to label along the bottom (each 1 January between the first and last day): about six, evenly. */
function yearTicks(first: number, last: number): number[] {
  const from = new Date(first * 86_400_000).getUTCFullYear() + 1
  const to = new Date(last * 86_400_000).getUTCFullYear()
  if (to < from) return []
  const every = Math.max(1, Math.ceil((to - from + 1) / 6))
  const out: number[] = []
  for (let yr = from; yr <= to; yr += every) out.push(yr)
  return out
}
