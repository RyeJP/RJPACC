// Loan and what-ifs (step 12; design §5; D84–D87), as the canvas's Loan
// board: the loan's four figures, "What if I pay extra?" with the workbook's
// Redraw results and the balance chart, and "Starting point" with the Redraw
// sheet's other boxes. The figures are the engine's (src/engine/loan.ts,
// tested against the Schedule and Redraw sheets); the boxes are saved when
// left, a blank kept blank, as the Purchase page's are. Rates and levies join
// the page in step 13.
//
// Once settled, everything has a date: month 1 is the first repayment, the
// month after settlement (D84), and "Redraw in" and "Look at" are months to
// pick. Before settlement they're month numbers, as the workbook's.
//
// While every box is blank, the page offers once to bring in the Redraw
// sheet's figures from the workbook (D49).
import { useEffect, useRef, useState } from 'react'
import { loanProblem, offersRedraw, type LoanChange, type LoanField } from '../data/loan'
import { rateToPercent } from '../data/purchase'
import type { BudgetFile } from '../data/types'
import { scheduledToday, scheduleMonth, scheduleMonthNumber, type BudgetFigures, type LoanSchedule } from '../engine'
import type { LoanWhatIf } from '../engine/types'
import { redrawFromWorkbook, type RedrawRead } from '../workbook/import'
import { showDate } from './dates'
import { Dialog } from './Dialog'
import { duration, hasExtras, LoanChart, monthYear, whenText } from './LoanChart'
import { amountText, dollars, money, parseAmount } from './money'

export interface LoanEdits {
  /** Changes some of the what-if's boxes (checked first, loanProblem). */
  onChange: (change: LoanChange) => void
  /** Brings in the Redraw sheet's figures, read from the workbook. */
  onBringIn: (w: LoanWhatIf) => void
  /** "No thanks" to the offer. */
  onDecline: () => void
}

export interface LoanProps {
  budget: BudgetFile
  figures: BudgetFigures
  /** Today, YYYY-MM-DD (the dev copy can pretend). */
  today: string
  edits: LoanEdits
}

export { duration }

export function Loan({ budget, figures, today, edits }: LoanProps) {
  const s = figures.schedule
  const w = budget.loan
  const settled = budget.purchase.settlement
  const term = budget.purchase.termYears
  const problemOf = (field: LoanField) => (v: number | string | null) => loanProblem(field, v, budget, today)
  const change = (field: LoanField) => (v: number | string | null) => edits.onChange({ [field]: v })
  const dated = s.start.firstMonth !== null

  return (
    <>
      <div className="page-tools">
        <p className="sub">
          {settled
            ? `Home loan · settled ${showDate(settled.date)} · $${money(settled.loan)}${term ? ` over ${term} years` : ''}`
            : `Before settlement: the purchase's estimates, a loan of $${money(figures.loan.balance)}${term ? ` over ${term} years` : ''}. Once settlement is recorded, the loan counts from what happened, month by month.`}
        </p>
      </div>
      {offersRedraw(budget) && <RedrawOffer onBringIn={edits.onBringIn} onDecline={edits.onDecline} />}
      <div className="cards">
        <Stats schedule={s} today={today} settled={settled !== null} />

        <section className="card wide-row" aria-labelledby="pay-extra">
          <h2 id="pay-extra">What if I pay extra?</h2>
          <div className="figure-grid">
            <Box id="loan-extra" label="Extra each month" value={w.extraPerMonth} problemOf={problemOf('extraPerMonth')} onChange={change('extraPerMonth')} />
            <Box id="loan-redraw" label="One redraw" value={w.redrawAmount} problemOf={problemOf('redrawAmount')} onChange={change('redrawAmount')} />
            <MonthOf
              id="loan-redraw-in"
              label="Redraw in"
              schedule={s}
              value={w.redrawMonth}
              problemOf={problemOf('redrawMonth')}
              onChange={change('redrawMonth')}
            />
          </div>
          <Strip schedule={s} />
          <Results schedule={s} />
          <LoanChart schedule={s} />
        </section>

        <section className="card wide-row" aria-labelledby="look-at">
          <h2 id="look-at">At a month you choose</h2>
          <div className="figure-grid">
            <MonthOf
              id="loan-look"
              label="Look at"
              schedule={s}
              value={w.inspectMonth}
              problemOf={problemOf('inspectMonth')}
              onChange={change('inspectMonth')}
            />
            <Inspect schedule={s} asked={w.inspectMonth} />
          </div>
        </section>

        <section className="card wide-row" aria-labelledby="starting-point">
          <h2 id="starting-point">Starting point</h2>
          <p className="sub words">
            Where the what-if starts. Each blank box is worked out from the loan; fill one in to start from your lender's figures instead. These change only the
            what-if, never the budget's planned repayment.
          </p>
          <div className="figure-grid">
            <Box
              id="loan-available"
              label="Redraw available now"
              value={w.redrawAvailable}
              hint="Blank: none yet. Extra repayments add to it."
              problemOf={problemOf('redrawAvailable')}
              onChange={change('redrawAvailable')}
            />
            <Box
              id="loan-later"
              label="A later balance"
              value={w.laterBalance}
              hint={`Blank: from the loan, $${money(figures.loan.balance)}${settled ? ' at settlement' : ''}.`}
              problemOf={problemOf('laterBalance')}
              onChange={change('laterBalance')}
            />
            {settled && w.laterBalance !== null && (
              <AsAt
                value={w.laterBalanceAsAt}
                settledMonth={settled.date.slice(0, 7)}
                today={today}
                problemOf={problemOf('laterBalanceAsAt')}
                onChange={change('laterBalanceAsAt')}
              />
            )}
            <Box
              id="loan-months"
              label="Months left"
              kind="months"
              value={w.monthsLeft}
              hint={`Blank: ${monthsHint(s)}.`}
              problemOf={problemOf('monthsLeft')}
              onChange={change('monthsLeft')}
            />
            <Box
              id="loan-minimum"
              label="Lender's minimum repayment"
              value={w.lenderMinimum}
              hint={`Blank: ${paymentHint(s)}.`}
              problemOf={problemOf('lenderMinimum')}
              onChange={change('lenderMinimum')}
            />
          </div>
          {s.start.noTerm && (
            <p className="note">
              The purchase has no loan term, so the schedule runs a single month, as the spreadsheet's does. Fill in Months left here, or the loan term on the
              Purchase page{settled ? ' (shown again from Settings › Data and backups)' : ''}.
            </p>
          )}
          {s.start.pastSchedule && <p className="note">The months left run past 30 years: the schedule stops at 360 months, as the spreadsheet's does.</p>}
          {!dated && settled === null && (
            <p className="sub">Months are counted from the first repayment, month 1. Once settlement is recorded, they're shown as dates.</p>
          )}
        </section>
      </div>
      <p className="sub">Interest is worked out monthly at the loan's rate, as the spreadsheet does. Check redraw access and fees with your lender.</p>
    </>
  )
}

/** The board's four figures: the balance, the rate, the repayment, and when it's paid off as scheduled. */
function Stats({ schedule: s, today, settled }: { schedule: LoanSchedule; today: string; settled: boolean }) {
  const now = scheduledToday(s, today)
  const paid = s.results.paidOff.scheduled
  const later = s.start.startsFrom === 'later-balance'
  const balanceNote =
    now === null
      ? later
        ? 'the later balance'
        : 'the estimate, at settlement'
      : now.repayments === 0
        ? later
          ? 'the later balance, no repayments since'
          : 'at settlement, no repayments yet'
        : `after ${now.repayments} repayment${now.repayments === 1 ? '' : 's'}, as scheduled`
  const payment = {
    bank: "a month, the bank's",
    lender: "a month, the lender's minimum",
    'worked-out': 'a month, principal and interest',
  }[s.start.paymentFrom]
  return (
    <div className="stat-cards">
      <Stat name="Loan balance" value={dollars(now?.balance ?? s.start.balance)} note={balanceNote} />
      <Stat name="Interest rate" value={`${rateToPercent(s.start.rate).toFixed(2)}%`} note={settled ? "the settlement's" : "the estimate's"} />
      <Stat name="Repayment" value={dollars(s.start.payment)} note={payment} />
      <Stat
        name="Paid off"
        value={paid === null ? 'Not in the term' : s.start.firstMonth ? monthYear(scheduleMonth(s.start, paid)!) : `After ${duration(paid)}`}
        note={paid === null ? (s.start.balance === 0 ? 'no loan' : "the repayment doesn't clear it") : 'as scheduled'}
      />
    </div>
  )
}

function Stat({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <section className="stat">
      <h2 className="label-head">{name}</h2>
      <p className="headline">{value}</p>
      <p className="sub">{note}</p>
    </section>
  )
}

/** The board's tinted line: when it's paid off with the extras, how much sooner, and the interest saved. */
function Strip({ schedule: s }: { schedule: LoanSchedule }) {
  const r = s.results
  if (!hasExtras(s)) {
    return <p className="result-strip sub">Type an extra each month, or a redraw, to see when the loan would be paid off and the interest it saves.</p>
  }
  const paid = r.paidOff.withExtras
  const saved = r.monthsSaved
  const sooner = saved === 'Check term' ? null : saved > 0 ? `${duration(saved)} sooner` : saved < 0 ? `${duration(saved)} later` : 'no sooner'
  return (
    <div className="result-strip" role="status">
      {paid === null ? (
        <div>
          <b>Not paid off within the term:</b> the repayment and extras don't clear it. Raise the lender's minimum or the months left, or ask for a smaller
          redraw.
        </div>
      ) : (
        <div>
          <span className="muted">Paid off</span> <b>{s.start.firstMonth ? whenText(s, paid) : `after ${duration(paid)}`}</b>
          {sooner && (
            <>
              , <b>{sooner}</b>
            </>
          )}
        </div>
      )}
      <div>
        <span className="muted">{r.interestSaved < 0 ? 'Interest added' : 'Interest saved'}</span> <b>{`$${money(Math.abs(r.interestSaved))}`}</b>
      </div>
    </div>
  )
}

/** The rest of the Redraw sheet's results (B17 to B21, B25). */
function Results({ schedule: s }: { schedule: LoanSchedule }) {
  const r = s.results
  return (
    <dl className="breakdown">
      <Figure name="Interest as scheduled" value={money(r.interestWithout)} note="no extras, no redraw" />
      <Figure name="Interest with extras" value={money(r.interestWith)} note="the redraw included" />
      <Figure
        name={r.interestSaved < 0 ? 'Interest added' : 'Interest saved'}
        value={money(Math.abs(r.interestSaved))}
        note={r.interestSaved < 0 ? 'the redraw costs more than the extras save' : undefined}
        strong
      />
      <Figure name="Extra paid" value={money(r.extraPaid)} note="before it's paid off" />
      <Figure name="Redraw received" value={money(r.redrawReceived)} note="capped at what's available that month" />
      {r.unpaidAtEnd > 0.005 && (
        <Figure name="Still owed at the term's end" value={money(r.unpaidAtEnd)} note="raise the repayment or take a smaller redraw" strong />
      )}
    </dl>
  )
}

/** Redraw B23 and B24: the debt and the redraw left at the end of the month chosen (capped at the term's end). */
function Inspect({ schedule: s, asked }: { schedule: LoanSchedule; asked: number | null }) {
  const at = s.results.inspect
  if (at === null) return <p className="sub">Choose a month to see the debt and the redraw left at its end, with the extras.</p>
  return (
    <div className="field">
      <dl className="facts">
        <div>
          <dt>Debt at the end of {whenText(s, at.month)}</dt>
          <dd className="headline small">{`$${money(at.debt)}`}</dd>
        </div>
        <div>
          <dt>Redraw left then</dt>
          <dd className="headline small">{`$${money(at.redrawLeft)}`}</dd>
        </div>
      </dl>
      {asked !== null && asked > at.month && <p className="sub">The month chosen is past the term's end: this is its last month.</p>}
    </div>
  )
}

function Figure({ name, value, note, strong = false }: { name: string; value: string; note?: string; strong?: boolean }) {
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

function monthsHint(s: LoanSchedule): string {
  if (s.start.monthsFrom === 'typed') return 'worked out from the loan'
  const n = Math.floor(s.start.months)
  return s.start.monthsFrom === 'rest-of-term' ? `what's left of the term, ${n} months` : `the loan's term, ${n} months`
}

function paymentHint(s: LoanSchedule): string {
  if (s.start.paymentFrom === 'lender') return 'worked out from the balance and months left'
  return s.start.paymentFrom === 'bank' ? `the bank's repayment, $${money(s.start.payment)}` : `worked out, $${money(s.start.payment)}`
}

/**
 * A box saved when you leave it or press Enter, not on every key, as the
 * Purchase page's are. Blank stays blank (null). An amount in dollars, or a
 * whole number of months.
 */
function Box({
  id,
  label,
  value,
  kind = 'amount',
  hint,
  problemOf,
  onChange,
}: {
  id: string
  label: string
  value: number | null
  kind?: 'amount' | 'months'
  hint?: string
  problemOf: (v: number | null) => string | null
  onChange: (v: number | null) => void
}) {
  const shown = amountText(value)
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
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input amount"
        inputMode={kind === 'months' ? 'numeric' : 'decimal'}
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

function readBox(text: string, kind: 'amount' | 'months'): { ok: true; value: number | null } | { ok: false; problem: string } {
  if (kind === 'amount') return parseAmount(text)
  const t = text.trim()
  if (t === '') return { ok: true, value: null }
  return /^\d+$/.test(t) ? { ok: true, value: Number(t) } : { ok: false, problem: 'A whole number of months, like 240' }
}

/**
 * A month in the schedule: once settled, a month to pick (kept as its number
 * from month 1, D84); before, the month's number, as the workbook's.
 */
function MonthOf({
  id,
  label,
  schedule: s,
  value,
  problemOf,
  onChange,
}: {
  id: string
  label: string
  schedule: LoanSchedule
  value: number | null
  problemOf: (v: number | null) => string | null
  onChange: (v: number | null) => void
}) {
  if (s.start.firstMonth === null) {
    return (
      <Box
        id={id}
        label={`${label}, month number`}
        kind="months"
        value={value}
        hint="Month 1 is the first repayment."
        problemOf={problemOf}
        onChange={onChange}
      />
    )
  }
  const first = s.start.firstMonth
  const last = scheduleMonth(s.start, 360)!
  return (
    <MonthPicker
      id={id}
      label={label}
      value={value === null ? null : scheduleMonth(s.start, value)}
      min={first}
      max={last}
      // In months, not month numbers: the schedule runs from the first repayment for 30 years.
      problemOf={(m) =>
        m !== null && m < first
          ? `From ${monthYear(first)}, the first repayment`
          : m !== null && m > last
            ? `Up to ${monthYear(last)}, 30 years on`
            : problemOf(m === null ? null : scheduleMonthNumber(s.start, m))
      }
      onChange={(m) => onChange(m === null ? null : scheduleMonthNumber(s.start, m))}
    />
  )
}

/** The later balance's month (D84): not before settlement, not after this month. */
function AsAt({
  value,
  settledMonth,
  today,
  problemOf,
  onChange,
}: {
  value: string | null
  settledMonth: string
  today: string
  problemOf: (v: string | null) => string | null
  onChange: (v: string | null) => void
}) {
  return (
    <MonthPicker
      id="loan-later-at"
      label="The later balance, as at"
      value={value}
      min={settledMonth}
      max={today.slice(0, 7)}
      hint="Blank: at settlement. The what-if starts the month after."
      problemOf={problemOf}
      onChange={onChange}
    />
  )
}

/** A month box (the window's own month chooser): saved as soon as a whole month is chosen, or cleared. */
function MonthPicker({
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

/** Labels for the Redraw sheet's boxes, in its order, for the offer's preview. */
const REDRAW_BOXES: {
  key: Exclude<keyof LoanWhatIf, 'laterBalanceAsAt'>
  label: string
  months?: boolean
}[] = [
  { key: 'laterBalance', label: 'A later balance (Current loan override)' },
  { key: 'redrawAvailable', label: 'Redraw available' },
  {
    key: 'lenderMinimum',
    label: "Lender's minimum (Required payment override)",
  },
  { key: 'extraPerMonth', label: 'Extra each month' },
  { key: 'redrawMonth', label: 'Redraw in month', months: true },
  { key: 'redrawAmount', label: 'One redraw (Requested redraw)' },
  {
    key: 'inspectMonth',
    label: 'Look at month (Inspection month)',
    months: true,
  },
  {
    key: 'monthsLeft',
    label: 'Months left (Term override in months)',
    months: true,
  },
]

/**
 * The offer (D49), while every box is blank and it hasn't been answered:
 * bring in the Redraw sheet's figures from the workbook, chosen with the
 * window's own file chooser and read here (D51), with a preview first.
 */
function RedrawOffer({ onBringIn, onDecline }: { onBringIn: (w: LoanWhatIf) => void; onDecline: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<{ name: string; read: RedrawRead } | null>(null)
  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    try {
      setShown({
        name: file.name,
        read: redrawFromWorkbook(new Uint8Array(await file.arrayBuffer())),
      })
    } catch (e) {
      const why = String(e instanceof Error ? e.message : e)
      setShown({
        name: file.name,
        read: {
          ok: false,
          problem: `RJPACC couldn't read this file (${why}). If it's open in Excel, close it there and try again`,
        },
      })
    }
  }
  const read = shown?.read
  return (
    <section className="rule-card" aria-labelledby="redraw-offer">
      <div className="rule-card-text">
        <h2 id="redraw-offer">Bring in the Redraw sheet's figures?</h2>
        <p className="sub">
          Your workbook's Redraw sheet holds this page's what-if: the redraw available, an extra each month, a redraw and its month, and any overrides. RJPACC
          can bring them in once, from the same workbook you imported.
        </p>
      </div>
      <div className="buttons">
        <button type="button" className="btn main" onClick={choose}>
          Choose the workbook…
        </button>
        <button type="button" className="btn outline" onClick={onDecline}>
          No thanks
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        hidden
        aria-label="Budget workbook file"
        data-testid="redraw-file"
        onChange={(e) => void chosen(e.target.files?.[0])}
      />
      {shown && read && (
        <Dialog
          title="The Redraw sheet's figures"
          onClose={() => setShown(null)}
          foot={
            read.ok ? (
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setShown(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn main"
                  onClick={() => {
                    onBringIn(read.whatIf)
                    setShown(null)
                  }}
                >
                  Bring them in
                </button>
              </div>
            ) : (
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setShown(null)}>
                  Close
                </button>
                <button type="button" className="btn main" onClick={choose}>
                  Choose another file
                </button>
              </div>
            )
          }
        >
          <p className="sub file-name">{shown.name}</p>
          {read.ok ? (
            <>
              <dl className="breakdown">
                {REDRAW_BOXES.map((b) => {
                  const v = read.whatIf[b.key]
                  return <Figure key={b.key} name={b.label} value={v === null ? 'blank' : b.months ? String(v) : money(v)} />
                })}
              </dl>
              {read.problems.length > 0 && (
                <ul className="list">
                  {read.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <p className="sub">
                The workbook counts months from the first repayment; once settled, RJPACC shows them as dates from the month after settlement.
              </p>
            </>
          ) : (
            <p className="problem">{read.problem}.</p>
          )}
        </Dialog>
      )}
    </section>
  )
}
