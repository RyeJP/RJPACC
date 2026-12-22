// The loan's balance over time (step 12), as the Loan board's chart: as
// scheduled in a dashed grey line, with the extras and the redraw in the
// series blue, labelled directly, the payoff marked with a dot (design §11's
// chart rules). Pointing at the chart, or focusing it and pressing the arrow
// keys, shows both balances at that month under it. "Show as a table" swaps
// it for the schedule by year, or every month (the Schedule sheet's columns
// B to K).
//
// With an offset account (step 17, D118) the blue line is the loan with the
// offset instead, and the table shows the offset's months.
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { scheduleMonth, type LoanSchedule, type OffsetSchedule } from '../engine'
import { niceStep } from './Bills'
import { dollars, money } from './money'
import { Switch } from './Switch'
import { shortMonth } from './words'

const W = 900
const H = 290
const LEFT = 60
const RIGHT = 880
const TOP = 20
const BASE = 260

/** A month in the schedule: "Oct 2056" once settled, "month 18" before (D84). */
export function whenText(s: LoanSchedule, month: number): string {
  const m = scheduleMonth(s.start, month)
  return m === null ? `month ${month}` : monthYear(m)
}

/** "Oct 2056" from 2056-10. */
export function monthYear(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${shortMonth(m)} ${y}`
}

/** How many months the chart and table run: the term's, within the schedule. */
export const termMonths = (s: LoanSchedule): number => Math.max(1, Math.min(Math.floor(s.start.months), s.rows.length))

/** Whether the what-if changes anything: an extra paid or a redraw taken. */
export const hasExtras = (s: LoanSchedule): boolean => s.results.extraPaid > 0 || s.results.redrawReceived > 0

/** The loan with an offset (step 17), drawn in place of the extras: its schedule, and the line's name ("With the offset"). */
export interface OffsetLine {
  schedule: OffsetSchedule
  name: string
}

/** What the chart draws: the balance as scheduled, and the other line (the extras, or the offset), if there is one. */
interface Series {
  base: (m: number) => number
  other: ((m: number) => number) | null
  otherName: string
  /** When the other line is paid off; null if it isn't within the term. */
  otherPaidOff: number | null
  /** The readout's words for the other line at a month, after the balance as scheduled. */
  readout: (m: number) => string
}

function seriesOf(s: LoanSchedule, offset?: OffsetLine): Series {
  const base = (m: number) => (m === 0 ? s.start.balance : s.rows[m - 1].baseClosing)
  if (offset) {
    const rows = offset.schedule.rows
    const closing = (m: number) => (m === 0 ? s.start.balance : rows[m - 1].closing)
    return {
      base,
      other: closing,
      otherName: offset.name,
      otherPaidOff: offset.schedule.results.paidOff.withOffset,
      readout: (m) => ` · ${offset.name.toLowerCase()} $${money(closing(m))} · offset $${money(rows[Math.max(0, m - 1)].offset)}`,
    }
  }
  const withExtras = (m: number) => (m === 0 ? s.start.balance : s.rows[m - 1].closing)
  return {
    base,
    other: hasExtras(s) ? withExtras : null,
    otherName: hasExtras(s) ? extrasName(s) : '',
    otherPaidOff: s.results.paidOff.withExtras,
    readout: (m) => ` · with extras $${money(withExtras(m))} · redraw left $${money(m === 0 ? s.start.available : s.rows[m - 1].redrawLeft)}`,
  }
}

export function LoanChart({ schedule: s, offset }: { schedule: LoanSchedule; offset?: OffsetLine }) {
  const [asTable, setAsTable] = useState(false)
  const series = seriesOf(s, offset)
  return (
    <div className="loan-chart-box">
      <div className="card-head">
        <Legend series={series} />
        <button type="button" className="btn outline" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? 'Show as a chart' : 'Show as a table'}
        </button>
      </div>
      {asTable ? offset ? <OffsetTable schedule={s} offset={offset} /> : <ScheduleTable schedule={s} /> : <Chart schedule={s} series={series} />}
    </div>
  )
}

function Legend({ series }: { series: Series }) {
  return (
    <div className="chart-legend">
      {series.other && (
        <span>
          <svg width="28" height="10" aria-hidden="true">
            <line x1="0" y1="5" x2="28" y2="5" className="line-series" />
          </svg>
          {series.otherName}
        </span>
      )}
      <span>
        <svg width="28" height="10" aria-hidden="true">
          <line x1="0" y1="5" x2="28" y2="5" className="line-context" />
        </svg>
        As scheduled
      </span>
    </div>
  )
}

/** "With $400 extra a month", "With the redraw", "With $400 extra and the redraw". */
function extrasName(s: LoanSchedule): string {
  const extra = s.results.extraPaid > 0
  const redraw = s.results.redrawReceived > 0
  const each = s.rows.find((r) => r.extra > 0)?.extra ?? 0
  if (extra && redraw) return `With ${dollars(each)} extra and the redraw`
  return extra ? `With ${dollars(each)} extra a month` : 'With the redraw'
}

function Chart({ schedule: s, series }: { schedule: LoanSchedule; series: Series }) {
  const end = termMonths(s)
  const [at, setAt] = useState<number | null>(null)
  const extras = series.other !== null
  const base = series.base
  const withExtras = series.other ?? base
  let max = 0
  for (let m = 0; m <= end; m++) max = Math.max(max, base(m), withExtras(m))
  // About five grid lines (niceStep aims at three: a third of what it's given).
  const step = max > 0 ? niceStep((max * 3) / 5) : 1
  const top = max > 0 ? Math.ceil(max / step) * step : 1
  const x = (m: number) => LEFT + (m / end) * (RIGHT - LEFT)
  const y = (v: number) => BASE - (v / top) * (BASE - TOP)
  const path = (f: (m: number) => number) =>
    Array.from({ length: end + 1 }, (_, m) => `${m === 0 ? 'M' : 'L'}${x(m).toFixed(1)},${y(f(m)).toFixed(1)}`).join(' ')
  const grid = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const ticks = yearTicks(end)
  const paid = { scheduled: s.results.paidOff.scheduled, withExtras: series.otherPaidOff }
  const payoff = extras ? paid.withExtras : paid.scheduled
  /** The higher of the two lines at a point across the chart (in its own units). */
  const lineMax = (px: number) => {
    const m = Math.max(0, Math.min(end, Math.round(((px - LEFT) / (RIGHT - LEFT)) * end)))
    return Math.max(base(m), withExtras(m))
  }

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const px = ((e.clientX - box.left) / box.width) * W
    setAt(Math.max(0, Math.min(end, Math.round(((px - LEFT) / (RIGHT - LEFT)) * end))))
  }
  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    const by = e.key === 'ArrowRight' ? 12 : e.key === 'ArrowLeft' ? -12 : e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (e.key === 'Home') setAt(0)
    else if (e.key === 'End') setAt(end)
    else if (by !== 0) setAt(Math.max(0, Math.min(end, (at ?? 0) + by)))
    else return
    e.preventDefault()
  }
  const summary = `Loan balance by month. As scheduled it's ${paid.scheduled === null ? 'not paid off within the term' : `paid off in ${whenText(s, paid.scheduled)}`}${
    extras
      ? `; ${series.otherName.toLowerCase()} ${paid.withExtras === null ? "it isn't paid off within the term" : `it's paid off in ${whenText(s, paid.withExtras)}`}`
      : ''
  }. Use the arrow keys for the balance at a month, or Show as a table.`

  return (
    <>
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
        {grid.map((v) => (
          <line key={v} x1={LEFT} x2={RIGHT} y1={y(v)} y2={y(v)} className={v === 0 ? 'chart-base' : 'chart-grid'} />
        ))}
        {grid.map((v) => (
          <text key={v} x={LEFT - 8} y={y(v) + 4.5} textAnchor="end" className="chart-tick">
            {short(v)}
          </text>
        ))}
        {ticks.map((m) => (
          <text key={m} x={x(m)} y={BASE + 22} textAnchor={m === 0 ? 'start' : m === end ? 'end' : 'middle'} className="chart-tick">
            {tickText(s, m)}
          </text>
        ))}
        <path d={path(base)} className="line-context" />
        {extras && <path d={path(withExtras)} className="line-series" />}
        {payoff !== null && <circle cx={x(payoff)} cy={BASE} r={5} className="chart-dot" />}
        {payoff !== null && <PayoffLabel text={`Paid off ${paidOffWhen(s, payoff)}`} at={x(payoff)} lineAt={(px) => y(lineMax(px))} />}
        {at !== null && (
          <>
            <line x1={x(at)} x2={x(at)} y1={TOP} y2={BASE} className="chart-cursor" />
            <circle cx={x(at)} cy={y(base(at))} r={4} className="chart-dot context" />
            {extras && <circle cx={x(at)} cy={y(withExtras(at))} r={4} className="chart-dot" />}
          </>
        )}
      </svg>
      <p className="chart-readout" aria-live="polite">
        {at === null ? (
          <span className="muted">Point at the chart, or focus it and use the arrow keys, for the balance at any month.</span>
        ) : (
          <>
            <b>{at === 0 ? 'At the start' : `After ${whenText(s, at)}`}</b>{`: as scheduled $${money(base(at))}`}
            {extras && series.readout(at)}
          </>
        )}
      </p>
    </>
  )
}

/** "8 years 10 months", "1 year", "5 months" (a number of months, either sign). */
export function duration(months: number): string {
  const n = Math.abs(months)
  const y = Math.floor(n / 12)
  const m = n % 12
  const part = (v: number, word: string) => `${v} ${word}${v === 1 ? '' : 's'}`
  return [y > 0 ? part(y, 'year') : '', m > 0 || y === 0 ? part(m, 'month') : ''].filter(Boolean).join(' ')
}

/** "Sep 2047" once settled; "after 20 years" before (D84). */
function paidOffWhen(s: LoanSchedule, month: number): string {
  return s.start.firstMonth === null ? `after ${duration(month)}` : whenText(s, month)
}

/** Roughly how wide a label of 13px text is, in the chart's units. */
const labelWidth = (text: string) => text.length * 7.2

/**
 * The payoff's label, beside its dot: to the right when there's room, else to
 * the left, and raised above both lines wherever it spans, so it never
 * crosses one.
 */
function PayoffLabel({ text, at, lineAt }: { text: string; at: number; lineAt: (px: number) => number }) {
  const width = labelWidth(text)
  const right = at + 10 + width <= RIGHT
  const from = right ? at + 10 : at - 10 - width
  let highest = BASE
  for (let px = from; px <= from + width; px += 4) highest = Math.min(highest, lineAt(px))
  const y = Math.max(TOP + 12, Math.min(BASE - 10, highest - 8))
  return (
    <>
      {/* Raised above a line, it keeps a thin leader down to its dot. */}
      {y < BASE - 10 && <line x1={at} x2={at} y1={BASE - 6} y2={y - 4} className="chart-cursor" />}
      <text x={right ? at + 6 : at - 6} y={y} textAnchor={right ? 'start' : 'end'} className="chart-label">
        {text}
      </text>
    </>
  )
}

/** Month numbers to label along the bottom: about every 5 or 10 years, and the end. */
function yearTicks(end: number): number[] {
  const years = end / 12
  const every = years > 20 ? 120 : years > 8 ? 60 : years > 3 ? 12 : 3
  const ticks: number[] = []
  for (let m = 0; m <= end; m += every) ticks.push(m)
  if (end - ticks[ticks.length - 1] >= every / 2) ticks.push(end)
  return ticks
}

/** A tick's label: the year once settled, "year 5" before. */
function tickText(s: LoanSchedule, m: number): string {
  if (s.start.firstMonth === null) return m === 0 ? 'Start' : m % 12 === 0 ? `Year ${m / 12}` : `Month ${m}`
  // The start is the balance as at the month before month 1 (settlement's, or the later balance's).
  return (scheduleMonth(s.start, m) ?? '').slice(0, 4)
}

/** "$400k", "$1.2m", "0" for the chart's left edge. */
function short(v: number): string {
  if (v === 0) return '0'
  if (v >= 1_000_000) return `$${Number((v / 1_000_000).toFixed(2))}m`
  if (v >= 1000) return `$${Number((v / 1000).toFixed(1))}k`
  return `$${v}`
}

type Rows = 'years' | 'months'

/** The schedule as a table: a row a year (or a month), as the Schedule sheet's columns. */
function ScheduleTable({ schedule: s }: { schedule: LoanSchedule }) {
  const [rows, setRows] = useState<Rows>('years')
  const end = termMonths(s)
  const months = s.rows.slice(0, end)
  return (
    <>
      <Switch<Rows>
        label="Rows"
        choices={[
          { value: 'years', label: 'By year' },
          { value: 'months', label: 'Every month' },
        ]}
        value={rows}
        onChange={setRows}
        soft
      />
      <div className="table-scroll loan-table">
        {rows === 'years' ? (
          <table className="table plain">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Year
                </th>
                <th scope="col" className="right">
                  Balance as scheduled
                </th>
                <th scope="col" className="right">
                  Balance with extras
                </th>
                <th scope="col" className="right">
                  Interest as scheduled
                </th>
                <th scope="col" className="right">
                  Interest with extras
                </th>
                <th scope="col" className="right">
                  Extra paid
                </th>
                <th scope="col" className="right">
                  Redraw left
                </th>
              </tr>
            </thead>
            <tbody>
              {byYear(s, end).map((y) => (
                <tr key={y.name}>
                  <th scope="row" className="left">
                    {y.name}
                  </th>
                  <td className="right">{money(y.last.baseClosing)}</td>
                  <td className="right">{money(y.last.closing)}</td>
                  <td className="right">{money(y.baseInterest)}</td>
                  <td className="right">{money(y.interest)}</td>
                  <td className="right">{money(y.extra)}</td>
                  <td className="right">{money(y.last.redrawLeft)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="table plain">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Month
                </th>
                <th scope="col" className="right">
                  Opening
                </th>
                <th scope="col" className="right">
                  Redraw taken
                </th>
                <th scope="col" className="right">
                  Interest
                </th>
                <th scope="col" className="right">
                  Repayment
                </th>
                <th scope="col" className="right">
                  Extra
                </th>
                <th scope="col" className="right">
                  Closing
                </th>
                <th scope="col" className="right">
                  Redraw left
                </th>
                <th scope="col" className="right">
                  As scheduled
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((r) => (
                <tr key={r.month}>
                  <th scope="row" className="left">
                    {s.start.firstMonth === null ? `Month ${r.month}` : whenText(s, r.month)}
                  </th>
                  <td className="right">{money(r.opening)}</td>
                  <td className="right">{money(r.redraw)}</td>
                  <td className="right">{money(r.interest)}</td>
                  <td className="right">{money(r.required)}</td>
                  <td className="right">{money(r.extra)}</td>
                  <td className="right">{money(r.closing)}</td>
                  <td className="right">{money(r.redrawLeft)}</td>
                  <td className="right">{money(r.baseClosing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

/** The loan with the offset as a table (step 17): a row a year (or a month), beside the balance as scheduled. */
function OffsetTable({ schedule: s, offset }: { schedule: LoanSchedule; offset: OffsetLine }) {
  const [rows, setRows] = useState<Rows>('years')
  const end = termMonths(s)
  const months = offset.schedule.rows.slice(0, end)
  const name = (m: number) => (s.start.firstMonth === null ? `Month ${m}` : whenText(s, m))
  const years: { name: string; baseInterest: number; interest: number; last: (typeof months)[number] }[] = []
  for (const r of months) {
    const month = scheduleMonth(s.start, r.month)
    const year = month === null ? `Year ${Math.ceil(r.month / 12)}` : month.slice(0, 4)
    const g = years[years.length - 1]
    if (g && g.name === year) {
      g.baseInterest += r.baseInterest
      g.interest += r.interest
      g.last = r
    } else years.push({ name: year, baseInterest: r.baseInterest, interest: r.interest, last: r })
  }
  const head = (labels: string[]) => (
    <thead>
      <tr>
        {labels.map((l, i) => (
          <th key={l} scope="col" className={i === 0 ? 'left' : 'right'}>
            {l}
          </th>
        ))}
      </tr>
    </thead>
  )
  return (
    <>
      <Switch<Rows>
        label="Rows"
        choices={[
          { value: 'years', label: 'By year' },
          { value: 'months', label: 'Every month' },
        ]}
        value={rows}
        onChange={setRows}
        soft
      />
      <div className="table-scroll loan-table">
        {rows === 'years' ? (
          <table className="table plain">
            {head(['Year', 'Balance as scheduled', 'Balance with the offset', 'Interest as scheduled', 'Interest with the offset', 'Offset in its last month'])}
            <tbody>
              {years.map((y) => (
                <tr key={y.name}>
                  <th scope="row" className="left">
                    {y.name}
                  </th>
                  <td className="right">{money(y.last.baseClosing)}</td>
                  <td className="right">{money(y.last.closing)}</td>
                  <td className="right">{money(y.baseInterest)}</td>
                  <td className="right">{money(y.interest)}</td>
                  <td className="right">{money(y.last.offset)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="table plain">
            {head(['Month', 'Opening', 'Offset', 'Interest', 'Repayment', 'Closing', 'As scheduled'])}
            <tbody>
              {months.map((r) => (
                <tr key={r.month}>
                  <th scope="row" className="left">
                    {name(r.month)}
                  </th>
                  <td className="right">{money(r.opening)}</td>
                  <td className="right">{money(r.offset)}</td>
                  <td className="right">{money(r.interest)}</td>
                  <td className="right">{money(r.paid)}</td>
                  <td className="right">{money(r.closing)}</td>
                  <td className="right">{money(r.baseClosing)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

/** The months grouped by calendar year once settled, by the loan's year (12 months from month 1) before. */
function byYear(s: LoanSchedule, end: number) {
  const groups: {
    name: string
    baseInterest: number
    interest: number
    extra: number
    last: LoanSchedule['rows'][number]
  }[] = []
  for (const r of s.rows.slice(0, end)) {
    const month = scheduleMonth(s.start, r.month)
    const name = month === null ? `Year ${Math.ceil(r.month / 12)}` : month.slice(0, 4)
    const g = groups[groups.length - 1]
    if (g && g.name === name) {
      g.baseInterest += r.baseInterest
      g.interest += r.interest
      g.extra += r.extra
      g.last = r
    } else
      groups.push({
        name,
        baseInterest: r.baseInterest,
        interest: r.interest,
        extra: r.extra,
        last: r,
      })
  }
  return groups
}
