// Net worth over time (step 14, D99), as the Net worth board's chart: one
// series-blue line through each month-end with a net worth (and settlement,
// once recorded), placed by date, the newest labelled directly (design §11's
// chart rules). The scale fits the figures rather than starting at 0, so a
// month's change shows; the note under it says so. Pointing at the chart, or
// focusing it and pressing the arrow keys, picks the nearest point: its
// figures show under the chart, and the page marks its row in the table.
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { niceStep } from './Bills'
import { showDate } from './dates'
import { dollars } from './money'
import { shortMonth } from './words'

const W = 900
const H = 260
const LEFT = 64
const RIGHT = 870
const TOP = 30
const BASE = 220

export interface ChartPoint {
  /** The table row's ID. */
  id: string
  /** YYYY-MM-DD: the month's last day, or the settlement day. */
  date: string
  settlement: boolean
  netWorth: number
  equity: number
}

/** Days since 1970, to place points by date. */
export const day = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

/** "$170k", "−$5k", "$1.2m", "$800". */
export function short(v: number): string {
  const sign = v < 0 ? '−' : ''
  const a = Math.abs(v)
  if (a >= 1_000_000) return `${sign}$${Number((a / 1_000_000).toFixed(2))}m`
  if (a >= 1000) return `${sign}$${Number((a / 1000).toFixed(1))}k`
  return `${sign}$${a}`
}

/** "End of March 2027", or "At settlement, 14 Nov 2026". */
export function pointWhen(p: Pick<ChartPoint, 'date' | 'settlement'>): string {
  if (p.settlement) return `At settlement, ${showDate(p.date)}`
  const [y, m] = p.date.split('-').map(Number)
  return `End of ${MONTH_NAMES[m - 1]} ${y}`
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** The points to label along the bottom: all of them up to eight, else about six, evenly, with the last. */
function labelled(count: number): number[] {
  if (count <= 8) return Array.from({ length: count }, (_, i) => i)
  const every = Math.ceil(count / 6)
  const out: number[] = []
  for (let i = 0; i < count; i += every) out.push(i)
  if (count - 1 - out[out.length - 1] >= every / 2) out.push(count - 1)
  return out
}

/** A point's label along the bottom: "Settled", or the month, with its year on the first and each January. */
function tickText(points: ChartPoint[], i: number, shown: number[]): string {
  const p = points[i]
  if (p.settlement) return 'Settled'
  const [y, m] = p.date.split('-').map(Number)
  const first = shown.indexOf(i) === 0 || points[shown[shown.indexOf(i) - 1]]?.date.slice(0, 4) !== p.date.slice(0, 4)
  return first || m === 1 ? `${shortMonth(m)} ${y}` : shortMonth(m)
}

export function NetWorthChart({ points, onPoint }: { points: ChartPoint[]; onPoint: (id: string | null) => void }) {
  const [at, setAtState] = useState<number | null>(null)
  const setAt = (i: number | null) => {
    setAtState(i)
    onPoint(i === null ? null : points[i].id)
  }
  const values = points.map((p) => p.netWorth)
  const min = Math.min(...values)
  const max = Math.max(...values)
  // About four grid lines over the figures' range (niceStep aims at three: a third of what it's given).
  const step = niceStep(Math.max(max - min, Math.abs(max) / 20, 1) * (3 / 4))
  const lo = Math.floor(min / step) * step
  const hi = Math.max(Math.ceil(max / step) * step, lo + step)
  const first = day(points[0].date)
  const span = day(points[points.length - 1].date) - first
  const x = (p: ChartPoint) => (span === 0 ? (LEFT + RIGHT) / 2 : LEFT + ((day(p.date) - first) / span) * (RIGHT - LEFT))
  const y = (v: number) => BASE - ((v - lo) / (hi - lo)) * (BASE - TOP)
  const grid = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step)
  const shown = labelled(points.length)
  const last = points[points.length - 1]
  const lastText = dollars(last.netWorth)

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const px = ((e.clientX - box.left) / box.width) * W
    let nearest = 0
    points.forEach((p, i) => {
      if (Math.abs(x(p) - px) < Math.abs(x(points[nearest]) - px)) nearest = i
    })
    if (nearest !== at) setAt(nearest)
  }
  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    const end = points.length - 1
    if (e.key === 'Home') setAt(0)
    else if (e.key === 'End') setAt(end)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setAt(at === null ? end : Math.min(end, at + 1))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setAt(at === null ? end : Math.max(0, at - 1))
    else return
    e.preventDefault()
  }
  const summary = `Net worth: ${points.map((p) => `${pointWhen(p)} ${dollars(p.netWorth)}`).join('; ')}. Use the arrow keys for each point's figures.`

  return (
    <div className="loan-chart-box">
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
        {shown.map((i) => (
          <text
            key={points[i].id}
            x={x(points[i])}
            y={BASE + 24}
            textAnchor={points.length > 1 && i === 0 ? 'start' : points.length > 1 && i === points.length - 1 ? 'end' : 'middle'}
            className="chart-tick"
          >
            {tickText(points, i, shown)}
          </text>
        ))}
        {points.length > 1 && <path d={points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p).toFixed(1)},${y(p.netWorth).toFixed(1)}`).join(' ')} className="line-series" />}
        {at !== null && <line x1={x(points[at])} x2={x(points[at])} y1={TOP} y2={BASE} className="chart-cursor" />}
        {points.map((p, i) => (
          <circle key={p.id} cx={x(p)} cy={y(p.netWorth)} r={i === at ? 6 : 5} className="chart-dot" />
        ))}
        <text x={Math.min(x(last), RIGHT)} y={y(last.netWorth) - 14} textAnchor={points.length > 1 ? 'end' : 'middle'} className="chart-label strong">
          {lastText}
        </text>
      </svg>
      <p className="chart-readout" aria-live="polite">
        {at === null ? (
          <span className="muted">Point at the chart, or focus it and use the arrow keys, for each month-end's figures.</span>
        ) : (
          <>
            <b>{pointWhen(points[at])}</b>
            {`: net worth ${dollars(points[at].netWorth)} · equity ${dollars(points[at].equity)}`}
          </>
        )}
      </p>
      {lo > 0 && <p className="sub">The scale starts at {short(lo)} so the change from month to month shows.</p>}
    </div>
  )
}
