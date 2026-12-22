// The offset's balance over time (step 17, D118): one series-blue line
// through the cash kept at settlement and each typed balance, placed by date,
// the newest labelled directly (design §11's chart rules), the scale from 0.
// Pointing at the chart, or focusing it and pressing the arrow keys, picks the
// nearest point: its figure shows under the chart. As Net worth's chart.
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { niceStep } from './Bills'
import { showDate } from './dates'
import { dollars } from './money'
import { day, short } from './NetWorthChart'

const W = 900
const H = 240
const LEFT = 64
const RIGHT = 870
const TOP = 30
const BASE = 200

export interface OffsetPoint {
  id: string
  /** YYYY-MM-DD. */
  date: string
  amount: number
  /** The cash kept at settlement, the offset's first figure. */
  settlement: boolean
}

const when = (p: OffsetPoint) => (p.settlement ? `At settlement, ${showDate(p.date)}` : showDate(p.date))

export function OffsetChart({ points }: { points: OffsetPoint[] }) {
  const [at, setAt] = useState<number | null>(null)
  const max = Math.max(...points.map((p) => p.amount), 1)
  // About four grid lines (niceStep aims at three: a third of what it's given).
  const step = niceStep((max * 3) / 4)
  const top = Math.ceil(max / step) * step
  const first = day(points[0].date)
  const span = day(points[points.length - 1].date) - first
  const x = (p: OffsetPoint) => (span === 0 ? (LEFT + RIGHT) / 2 : LEFT + ((day(p.date) - first) / span) * (RIGHT - LEFT))
  const y = (v: number) => BASE - (v / top) * (BASE - TOP)
  const grid = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const last = points[points.length - 1]
  const ends = [points[0], last]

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
  const summary = `The offset's balance: ${points.map((p) => `${when(p)} ${dollars(p.amount)}`).join('; ')}. Use the arrow keys for each balance.`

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
        {ends.map((p, i) => (
          <text key={p.id} x={x(p)} y={BASE + 24} textAnchor={i === 0 ? 'start' : 'end'} className="chart-tick">
            {p.settlement ? 'Settled' : showDate(p.date)}
          </text>
        ))}
        <path d={points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p).toFixed(1)},${y(p.amount).toFixed(1)}`).join(' ')} className="line-series" />
        {at !== null && <line x1={x(points[at])} x2={x(points[at])} y1={TOP} y2={BASE} className="chart-cursor" />}
        {points.map((p, i) => (
          <circle key={p.id} cx={x(p)} cy={y(p.amount)} r={i === at ? 6 : 5} className="chart-dot" />
        ))}
        <text x={Math.min(x(last), RIGHT)} y={y(last.amount) - 14} textAnchor="end" className="chart-label strong">
          {dollars(last.amount)}
        </text>
      </svg>
      <p className="chart-readout" aria-live="polite">
        {at === null ? (
          <span className="muted">Point at the chart, or focus it and use the arrow keys, for each balance.</span>
        ) : (
          <>
            <b>{when(points[at])}</b>
            {`: ${dollars(points[at].amount)}`}
          </>
        )}
      </p>
    </div>
  )
}
