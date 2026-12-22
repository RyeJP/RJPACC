// Money order (step 10), as the canvas's Money order board draws it, for the
// tracking plan (D76): after the bills, what's left goes in a fixed order
// (05-explainers, "The money order in the spreadsheet"; the workbook's Summary
// and Reserve sheets). Every figure is the engine's (runBudget).
//
// - Investment check: its three steps (no funding gap, build reserve, ready),
//   the one it's at marked. Once settled (step 11), the first is "Settled",
//   done whatever the estimates say (D80).
// - This month, step by step: left before transfers, then the cash buffer, the
//   emergency reserve, ETFs and the extra loan repayment, then the cash left.
// - The emergency reserve's card, as This month's, with how its target is
//   worked out.
// - The reserve ledger (D75): newest first, with the running balance, the
//   opening balance (the cash kept at settlement, dated once settled) last. "Add an entry", and
//   each row opens its entry.
//
// The money order and the reserve are the household's (D40): this page has
// no view switch.
import { useState } from 'react'
import { ledgerRows, topUpIn, type EntryFields } from '../data/reserve'
import type { BudgetFile, StoredMovement } from '../data/types'
import type { BudgetFigures, InvestmentCheck } from '../engine'
import type { Plan } from '../engine/types'
import { RowButton } from './Budget'
import { showDate } from './dates'
import { dollars, money } from './money'
import { fullIn, monthsText, ReserveCard } from './ReserveCard'
import { ReserveEntryDialog } from './ReserveEntryDialog'
import { PLAN_NAMES, shortMonth } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'plan-n', frugal: 'plan-f', emergency: 'plan-e' }

export interface MoneyOrderEdits {
  /** Adds an entry (id null) or changes one; returns whether it was made. */
  onSaveEntry: (id: string | null, fields: EntryFields) => boolean
  onRemoveEntry: (id: string) => void
}

export interface MoneyOrderProps {
  budget: BudgetFile
  figures: BudgetFigures
  /** Today, YYYY-MM-DD (the dev copy can pretend): no entry after it. */
  today: string
  edits: MoneyOrderEdits
  /** Opens the Purchase page, from a funding gap (step 11). */
  onGoToPurchase?: () => void
}

export function MoneyOrder({ budget, figures, today, edits, onGoToPurchase }: MoneyOrderProps) {
  // The entry open in its dialog: one of the ledger's, 'new', or none.
  const [open, setOpen] = useState<StoredMovement | 'new' | null>(null)
  const plan = budget.settings.trackingPlan
  return (
    <>
      <div className="page-tools">
        <p className="sub">
          After the bills, what's left goes in this order. Shown for the <PlanName plan={plan} /> plan, the one being tracked.
        </p>
      </div>
      <div className="cards">
        <CheckCard figures={figures} plan={plan} months={budget.settings.reserveMonths} onGoToPurchase={onGoToPurchase} />
        <StepByStep figures={figures} plan={plan} moved={topUpIn(budget, today.slice(0, 7))} />
        <ReserveCard figures={figures} months={budget.settings.reserveMonths} explain inOffset={budget.settings.loanKind === 'offset'} />
        <Ledger budget={budget} figures={figures} onOpen={setOpen} />
      </div>
      <p className="sub">Dollars a month. The cash buffer, the ETF and extra loan targets and the reserve's months are in Settings › Plans and money order.</p>
      {open !== null && (
        <ReserveEntryDialog
          // A new key for each entry, so the dialog starts from it.
          key={open === 'new' ? 'new' : open.id}
          entry={open === 'new' ? null : open}
          today={today}
          onSave={(fields) => {
            if (edits.onSaveEntry(open === 'new' ? null : open.id, fields)) setOpen(null)
          }}
          onRemove={() => {
            if (open !== 'new') edits.onRemoveEntry(open.id)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

function PlanName({ plan }: { plan: Plan }) {
  return <span className={`plan-name ${PLAN_CLASS[plan]}`}>{PLAN_NAMES[plan]}</span>
}

const CHECK_CHIP: Record<InvestmentCheck, string> = { 'Funding gap': 'warn', 'Build reserve': 'warn', Ready: 'good' }
const STEPS: InvestmentCheck[] = ['Funding gap', 'Build reserve', 'Ready']

/** The investment check (Summary B30) as the board's three steps. */
function CheckCard({ figures, plan, months, onGoToPurchase }: { figures: BudgetFigures; plan: Plan; months: number; onGoToPurchase?: () => void }) {
  const check = figures.investmentCheck
  const at = STEPS.indexOf(check)
  const status = figures.purchase.status
  const toTarget = figures.reserve.monthsToTarget[plan]
  const flow = figures.cashFlow[plan]
  const settledOn = figures.loan.date
  const steps: { title: string; text: string }[] = [
    // Once settled, the purchase has happened: this step is done whatever the estimates say (D80).
    settledOn
      ? { title: 'Settled', text: `Done: settled on ${showDate(settledOn)}.` }
      : at === 0
        ? {
            title: 'Funding gap',
            text:
              status === 'Check inputs'
                ? "Some of the purchase's figures are blank or out of range, so it can't be checked. Nothing goes to the reserve, ETFs or extra repayments yet."
                : "The loan, gift and savings don't cover the purchase. Nothing goes to the reserve, ETFs or extra repayments yet.",
          }
        : { title: 'No funding gap', text: 'Done: the purchase is funded.' },
    {
      title: 'Build reserve',
      text:
        at === 2
          ? `Done: the reserve covers ${monthsText(months)} of Emergency spending.`
          : `Until it covers ${monthsText(months)}. Nothing goes to ETFs or extra repayments yet.`,
    },
    {
      title: 'Ready',
      text:
        at === 2
          ? plan === 'emergency'
            ? 'The Emergency plan never invests or pays extra, so nothing goes on.'
            : `Now: ${dollars(flow.etf)} to ETFs and ${dollars(flow.extraRepayment)} in extra repayments a month, on ${PLAN_NAMES[plan]}.`
          : plan === 'emergency'
            ? 'The Emergency plan never invests or pays extra, so nothing goes on once the reserve is full.'
            : at === 0
            ? 'ETFs and extra repayments start once the reserve is full.'
            : toTarget === 'Paused'
              ? `ETFs and extra repayments start once the reserve is full. ${PLAN_NAMES[plan]} leaves nothing for it each month, so that's paused.`
              : `ETFs and extra repayments start. About ${fullIn(toTarget)} away on ${PLAN_NAMES[plan]}.`,
    },
  ]
  return (
    <section className="card wide-row" aria-labelledby="check">
      <div className="card-head">
        <h2 id="check">Investment check</h2>
        <span className={`chip ${CHECK_CHIP[check]}`}>{check}</span>
      </div>
      <ol className="check-steps">
        {steps.map((s, i) => (
          <li key={s.title} className={`check-step${i === at ? ' current' : ''}`} aria-current={i === at ? 'step' : undefined}>
            <span className={`step-num${i < at ? ' done' : i === at ? ' now' : ''}`} aria-hidden="true">
              {i < at ? (
                <svg width="16" height="16" viewBox="0 0 16 16">
                  <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <div>
              <div className="step-title">
                {s.title}
                {i === at && <span className="muted"> · now</span>}
                {i < at && <span className="visually-hidden"> (done)</span>}
              </div>
              <div className="sub">{s.text}</div>
              {i === 0 && at === 0 && onGoToPurchase && (
                <button type="button" className="row-link" onClick={onGoToPurchase}>
                  Open the Purchase page
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * This month's money order for the tracking plan (Summary rows 10 to 17), from
 * the reserve as it is now, as the workbook's Summary; `moved` is what the
 * ledger already has going in this month, said under it.
 */
function StepByStep({ figures, plan, moved }: { figures: BudgetFigures; plan: Plan; moved: number }) {
  const flow = figures.cashFlow[plan]
  const check = figures.investmentCheck
  const ready = check === 'Ready'
  const emergency = plan === 'emergency'
  type Step = { name: string; what: string; amount: number | 'waits' | 'never' | 'full' }
  const steps: Step[] = [
    { name: 'Cash buffer', what: 'Stays in the everyday account', amount: flow.cashBuffer },
    {
      name: 'Emergency reserve',
      what: check === 'Funding gap' ? 'Once the purchase is funded' : ready ? 'Full: nothing more needed' : 'Into the reserve, until it’s full',
      amount: check === 'Funding gap' ? 'waits' : ready ? 'full' : flow.reserveTopUp,
    },
    {
      name: 'ETFs',
      what: emergency ? 'The Emergency plan never invests' : ready ? 'Up to the ETF target' : 'Once Ready',
      amount: emergency ? 'never' : ready ? flow.etf : 'waits',
    },
    {
      name: 'Extra loan repayment',
      what: emergency ? 'The Emergency plan never pays extra' : ready ? 'From what’s left, up to its target' : 'Once Ready',
      amount: emergency ? 'never' : ready ? flow.extraRepayment : 'waits',
    },
  ]
  return (
    <section className="card wide" aria-labelledby="step-by-step">
      <h2 id="step-by-step">This month, step by step</h2>
      <p className="sub">{dollars(flow.leftBeforeTransfers)} left before transfers</p>
      <ol className="order-steps">
        {steps.map((s, i) => {
          const waiting = typeof s.amount === 'string'
          return (
            <li key={s.name} className="order-step">
              <span className={`step-num${waiting ? '' : ' soft'}`} aria-hidden="true">
                {i + 1}
              </span>
              <div className="grow">
                <div className={`step-title${waiting ? ' muted' : ''}`}>{s.name}</div>
                <div className="sub">{s.what}</div>
              </div>
              <div className={waiting ? 'muted' : 'step-amount'}>{typeof s.amount === 'number' ? dollars(s.amount) : s.amount}</div>
            </li>
          )
        })}
        <li className="order-step total">
          <span className="step-num blank" aria-hidden="true" />
          <div className="grow">
            <div className="step-title">Cash left after transfers</div>
            <div className="sub">In the everyday account, the buffer included</div>
          </div>
          <div className="step-amount">{dollars(flow.cashLeft)}</div>
        </li>
      </ol>
      {moved > 0 && <p className="sub">Already moved into the reserve this month: {dollars(moved)}. The steps above are from the reserve as it is now.</p>}
      {flow.leftBeforeTransfers < flow.cashBuffer && (
        <p className="note">Less is left before transfers than the cash buffer, so nothing goes further down the order this month.</p>
      )}
    </section>
  )
}

/** A ledger date: "15 Mar 2027", or a whole month, "Mar 2027" (D75). */
export function entryDate(date: string): string {
  return date.length === 7 ? `${shortMonth(Number(date.slice(5, 7)))} ${date.slice(0, 4)}` : showDate(date)
}

/** "+1,180.00", "−350.00", or both for a workbook row that has both. */
function inOrOut(e: StoredMovement): string {
  const parts = [e.cashIn > 0 ? `+${money(e.cashIn)}` : '', e.cashOut > 0 ? `−${money(e.cashOut)}` : ''].filter(Boolean)
  return parts.length === 0 ? money(0) : parts.join(' ')
}

/**
 * The opening row's date: the settlement day once recorded (step 11), as the
 * canvas's board dates it, unless an entry is dated before it (or in its
 * month): the row stays last, so it says "At settlement" rather than put the
 * dates out of order.
 */
function openingLabel(settled: string | null, budget: BudgetFile): string {
  if (!settled || budget.reserve.some((e) => e.date < settled)) return 'At settlement'
  return showDate(settled)
}

/** The reserve ledger, newest first, the opening balance last (Reserve rows 5 and 21 to 32). */
function Ledger({ budget, figures, onOpen }: { budget: BudgetFile; figures: BudgetFigures; onOpen: (e: StoredMovement | 'new') => void }) {
  const opening = figures.reserve.opening
  const rows = ledgerRows(budget, opening).reverse()
  return (
    <section className="card wide-row" aria-labelledby="ledger">
      <div className="card-head">
        <div>
          <h2 id="ledger">Reserve ledger</h2>
          <p className="sub">Cash in and out of the reserve, with the running balance. A top-up goes in once it's transferred.</p>
        </div>
        <button type="button" className="btn main" onClick={() => onOpen('new')}>
          Add an entry
        </button>
      </div>
      <div className="table-scroll">
        <table className="table plain ledger">
          <thead>
            <tr>
              <th scope="col" className="left">
                Date
              </th>
              <th scope="col" className="left">
                What
              </th>
              <th scope="col" className="right">
                In or out
              </th>
              <th scope="col" className="right">
                Balance
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ entry, balance }, i) => (
              <tr key={entry.id} className="clickable" onClick={() => onOpen(entry)}>
                <th scope="row" className="left">
                  <RowButton label={entryDate(entry.date)} onOpen={() => onOpen(entry)} />
                </th>
                <td className="left">{entry.what || <span className="muted">{entry.cashOut > entry.cashIn ? 'Withdrawal' : 'Top-up'}</span>}</td>
                <td className="right">{inOrOut(entry)}</td>
                <td className={`right${i === 0 ? ' strong-figure' : ''}`}>{money(balance)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="left muted">
                {openingLabel(figures.loan.date, budget)}
              </th>
              <td className="left">
                Opening balance <span className="chip quiet">cash kept at settlement</span>
              </td>
              <td className="right">{opening > 0 ? `+${money(opening)}` : money(0)}</td>
              <td className={`right${rows.length === 0 ? ' strong-figure' : ''}`}>{money(opening)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="sub">No entries yet. Add a top-up once the money has moved into the reserve, or a withdrawal when some is used.</p>}
    </section>
  )
}
