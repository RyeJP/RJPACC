// The Purchase page (step 11; design §5; D6, D18, D20, D77–D79): the
// workbook's Purchase sheet, its estimates typed into boxes and its checks
// worked out as they change. Three cards as the sheet's three parts (price and
// loan, settlement costs, funding), under the funding check. Every figure is
// the engine's (runBudget's purchase, tested against Excel); a blank box stays
// blank, and makes the check say "Check inputs", as the workbook's does.
//
// "Settlement has happened…" records what actually happened
// (SettlementDialog.tsx); the page then leaves the side menu (D77). Shown
// again from Settings, it keeps working as a what-if, with a note that RJPACC
// counts with the settlement's figures (D79).
import { useEffect, useState } from 'react'
import { percentToRate, rateToPercent, type PurchaseChange, type SettlementFields } from '../data/purchase'
import type { BudgetFile } from '../data/types'
import type { BudgetFigures } from '../engine'
import type { PurchaseInputs } from '../engine/types'
import { showDate } from './dates'
import { amountText, dollars, money, parseAmount } from './money'
import { SettlementDialog } from './SettlementDialog'

export interface PurchaseEdits {
  onChange: (change: PurchaseChange) => void
  /** Records the settlement; returns whether it was made. */
  onSettle: (fields: SettlementFields) => boolean
  onGoToSettings: () => void
}

export interface PurchaseProps {
  budget: BudgetFile
  figures: BudgetFigures
  /** Today, YYYY-MM-DD (the dev copy can pretend): settlement isn't after it. */
  today: string
  edits: PurchaseEdits
}

type Cost = keyof PurchaseInputs['costs']
type Top = Exclude<keyof PurchaseInputs, 'costs'>

/** The boxes, with the workbook's labels (Purchase A5 to A30). */
const LOAN: { key: Top; label: string; kind?: 'percent' | 'years' }[] = [
  { key: 'price', label: 'Purchase price' },
  { key: 'rate', label: 'Annual interest rate, %', kind: 'percent' },
  { key: 'termYears', label: 'Loan term in years', kind: 'years' },
  { key: 'loanLimit', label: 'Approved loan limit' },
]
const COSTS: { key: Cost; label: string }[] = [
  { key: 'legal', label: 'Legal and conveyancing' },
  { key: 'inspections', label: 'Building and strata checks' },
  { key: 'moving', label: 'Moving and other fees' },
  { key: 'transferDuty', label: 'Transfer duty' },
  { key: 'lenderCharges', label: 'LMI and lender charges' },
  { key: 'registration', label: 'Registration and settlement' },
  { key: 'adjustments', label: 'Settlement adjustments' },
]
const FUNDING: { key: Top; label: string }[] = [
  { key: 'gift', label: 'Family gift' },
  { key: 'savings', label: 'Personal savings' },
  { key: 'cashToKeep', label: 'Cash to retain' },
]
const NAMES: Record<Top, string> = {
  price: 'the purchase price',
  rate: 'the interest rate',
  termYears: 'the loan term',
  loanLimit: 'the approved loan limit',
  gift: 'the family gift',
  savings: 'personal savings',
  cashToKeep: 'the cash to retain',
}

export function Purchase({ budget, figures, today, edits }: PurchaseProps) {
  const [settling, setSettling] = useState(false)
  const p = budget.purchase
  const f = figures.purchase
  const settled = p.settlement
  const box = (key: Top, label: string, kind?: 'percent' | 'years') => (
    <Estimate key={key} id={`purchase-${key}`} label={label} value={p[key]} kind={kind} onChange={(v) => edits.onChange({ [key]: v })} />
  )
  return (
    <>
      {settled && (
        <p className="note" role="note">
          {`Settled on ${showDate(settled.date)}. RJPACC now counts with the settlement's figures: a loan of $${money(settled.loan)} at ${rateToPercent(settled.rate)}%, $${money(settled.repayment)} a month, and $${money(settled.cashKept)} kept as cash.`} These are the estimates, still here to
          try figures with. Change the settlement, or hide this page, in Settings › Data and backups.
        </p>
      )}
      <div className="page-tools">
        <p className="sub">The home purchase, as the spreadsheet's Purchase sheet: change any figure and the checks follow.</p>
        {!settled && (
          <button type="button" className="btn main" onClick={() => setSettling(true)}>
            Settlement has happened…
          </button>
        )}
      </div>
      <div className="cards">
        <CheckCard budget={budget} figures={figures} onGoToSettings={edits.onGoToSettings} />
        <section className="card" aria-labelledby="price-loan">
          <h2 id="price-loan">Price and loan</h2>
          <div className="figure-grid">{LOAN.map((b) => box(b.key, b.label, b.kind))}</div>
          <dl className="breakdown">
            <Figure name="Mortgage required" value={money(f.loan)} note="Price less deposit" />
            <Figure name="Loan-to-value ratio" value={`${(f.lvr * 100).toFixed(1)}%`} />
            <Figure name="Monthly repayment" value={money(f.repayment)} note="Principal and interest, no extras" />
            <Figure
              name="Limit remaining"
              value={money(f.limitRemaining)}
              note={f.limitRemaining < -0.004 ? 'Over the limit: more funding needed' : undefined}
            />
          </dl>
        </section>
        <section className="card" aria-labelledby="costs">
          <h2 id="costs">Settlement costs</h2>
          <div className="figure-grid">
            {COSTS.map((c) => (
              <Estimate
                key={c.key}
                id={`purchase-${c.key}`}
                label={c.label}
                value={p.costs[c.key]}
                onChange={(v) => edits.onChange({ costs: { [c.key]: v } })}
              />
            ))}
          </div>
          <dl className="breakdown">
            <Figure name="Total costs" value={money(f.costs)} note="Paid from the gift and savings" strong />
          </dl>
        </section>
        <section className="card" aria-labelledby="funding">
          <h2 id="funding">Funding and cash retained</h2>
          <div className="figure-grid">{FUNDING.map((b) => box(b.key, b.label))}</div>
          <dl className="breakdown">
            <Figure name="Total available" value={money(f.available)} note="Gift plus savings" />
            <Figure name="Deposit applied" value={money(f.deposit)} note="After the costs and the cash retained" />
            <Figure name="Cash after settlement" value={money(f.cashAfterSettlement)} note="The emergency reserve's opening balance" />
            <Figure name="Funding gap" value={money(f.fundingGap)} strong />
          </dl>
        </section>
      </div>
      <p className="sub">Amounts in dollars; a blank box is an estimate not filled in yet, and the check waits for it.</p>
      {settling && (
        <SettlementDialog
          settlement={null}
          purchase={budget.purchase}
          estimate={figures.purchase}
          today={today}
          onSave={(fields) => {
            if (edits.onSettle(fields)) setSettling(false)
          }}
          onClose={() => setSettling(false)}
        />
      )}
    </>
  )
}

/** The funding check (Purchase B28 and B29), with what it means. */
function CheckCard({ budget, figures, onGoToSettings }: { budget: BudgetFile; figures: BudgetFigures; onGoToSettings: () => void }) {
  const f = figures.purchase
  const max = budget.settings.maxPrice
  const reasons = checkReasons(budget.purchase, max)
  const overLimit = Math.max(0, f.loan - (budget.purchase.loanLimit ?? 0))
  const keep = budget.purchase.cashToKeep ?? 0
  const cashShort = Math.max(0, keep - f.cashAfterSettlement)
  const text =
    f.status === 'Funded'
      ? `The gift and savings cover the costs and a deposit of ${dollars(f.deposit)}, and the loan of ${dollars(f.loan)} is within the approved limit. ${dollars(f.cashAfterSettlement)} is kept as cash: the emergency reserve's opening balance.`
      : f.status === 'Shortfall'
        ? // Each part that's above 0, in cents, as the gap adds both up (a part under half a cent still counts).
          `Short by $${money(f.fundingGap)}: ${[
            overLimit > 0 ? `the loan is $${money(overLimit)} over the approved limit` : '',
            cashShort > 0 ? `the cash after settlement is $${money(cashShort)} short of the $${money(keep)} to retain` : '',
          ]
            .filter(Boolean)
            .join(', and ')}. Until it's funded, nothing goes to the reserve, ETFs or extra repayments.`
        : `It can't be checked yet: ${reasons.join('; ')}. Until it can, nothing goes to the reserve, ETFs or extra repayments.`
  return (
    <section className="card wide-row" aria-labelledby="funding-check">
      <div className="card-head">
        <h2 id="funding-check">Funding check</h2>
        <span className={`chip ${f.status === 'Funded' ? 'good' : 'warn'}`}>{f.status}</span>
      </div>
      <p>{text}</p>
      <p className="sub">
        Maximum price {max > 0 ? dollars(max) : 'not set'}, a setting.{' '}
        <button type="button" className="row-link" onClick={onGoToSettings}>
          Change it in Settings
        </button>
      </p>
    </section>
  )
}

/** Why the check says "Check inputs", as the workbook's B29 tests them, in words. */
export function checkReasons(p: PurchaseInputs, maxPrice: number): string[] {
  const blank = (Object.keys(NAMES) as Top[]).filter((k) => p[k] === null).map((k) => NAMES[k])
  const out: string[] = []
  if (blank.length > 0) out.push(`${join(blank)} ${blank.length === 1 ? 'is' : 'are'} blank`)
  if (p.price !== null && p.price < 1) out.push('the purchase price should be at least $1')
  if (p.price !== null && p.price > maxPrice) out.push(`the purchase price is above the maximum, ${dollars(maxPrice)}`)
  if (p.termYears !== null && !(p.termYears >= 1 && p.termYears <= 30)) out.push('the loan term should be 1 to 30 years')
  if (p.rate !== null && p.rate > 1) out.push('the interest rate should be 100% or less')
  return out
}

/** "a", "a and b", "a, b and c". */
const join = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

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

/**
 * One of the estimates: saved when you leave the box or press Enter, not on
 * every key, as Settings' figures are. Blank stays blank (null). The rate is
 * typed as a percentage (5.89) and kept as a fraction (0.0589), as the
 * workbook's cell holds it.
 */
function Estimate({
  id,
  label,
  value,
  kind,
  onChange,
}: {
  id: string
  label: string
  value: number | null
  kind?: 'percent' | 'years'
  onChange: (v: number | null) => void
}) {
  const shown = value === null ? '' : amountText(kind === 'percent' ? rateToPercent(value) : value)
  const [text, setText] = useState(shown)
  useEffect(() => setText(shown), [shown])
  const read = parseAmount(kind === 'percent' ? text.replace(/%\s*$/, '') : text)
  const problem = read.ok ? null : kind === 'percent' ? 'A percentage, like 5.89' : kind === 'years' ? 'A number of years, like 25' : read.problem
  const commit = () => {
    // Left as shown: nothing changes (a rate shown to 15 digits needn't come back as the same number).
    if (!read.ok || text === shown) return
    const v = read.value === null ? null : kind === 'percent' ? percentToRate(read.value) : read.value
    if (v !== value) onChange(v)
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
