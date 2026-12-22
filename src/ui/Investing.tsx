// Investing (step 15; design §5; log §29), as the canvas's Investing board:
// a "Not yet" banner while the investment check isn't Ready, the
// assumptions, what a monthly amount could grow to (with the workbook's
// "At your plan now" and "Once funded" columns), and "ETFs first or loan
// first?". The figures are the engine's (src/engine/investing.ts, tested
// against the Investing and Schedule sheets); the two boxes are saved when
// left, a blank kept blank, as the Loan page's are.
//
// Before settlement the periods count from settlement, exactly as the
// workbook. Once settled they count from today (D100): what's owed today, with
// the newest month-end's ETFs, each period dated. No chart for now (D101).
//
// While both boxes are blank, the page offers once to bring in the workbook's
// Investing figures (D49).
import { useRef, useState, type ReactNode } from 'react'
import { investingProblem, offersInvesting, type InvestingBox } from '../data/investing'
import { rateToPercent } from '../data/purchase'
import type { BudgetFile } from '../data/types'
import { investingFigures, monthOf, periodEnds, type BudgetFigures, type InvestingFigures } from '../engine'
import { toInputs } from '../data/budget-file'
import type { InvestingInputs } from '../engine/types'
import { investingFromWorkbook, type InvestingRead } from '../workbook/import'
import { Dialog } from './Dialog'
import { Box, percentText } from './LoanBoxes'
import { duration, monthYear } from './LoanChart'
import { dollars, wholeDollars } from './money'
import { fullIn } from './ReserveCard'
import { PLAN_NAMES } from './words'

export interface InvestingEdits {
  /** Changes one box (checked first, investingProblem). */
  onChange: (box: InvestingBox, value: number | null) => void
  /** Brings in the Investing sheet's return and monthly amount, read from the workbook. */
  onBringIn: (i: InvestingInputs) => void
  /** "No thanks" to the offer. */
  onDecline: () => void
  onGoToMoneyOrder: () => void
  onGoToNetWorth: () => void
}

export interface InvestingProps {
  budget: BudgetFile
  figures: BudgetFigures
  /** Today, YYYY-MM-DD (the dev copy can pretend). */
  today: string
  edits: InvestingEdits
}

export function Investing({ budget, figures, today, edits }: InvestingProps) {
  const x = investingFigures(toInputs(budget), figures, today)
  const i = budget.investing
  return (
    <>
      <div className="page-tools">
        <p className="sub">
          What a monthly ETF amount could grow to, and whether the loan should come first.{' '}
          {x.from === null
            ? 'Counted from settlement, with the purchase’s estimates, as the spreadsheet does.'
            : `Counted from today (${monthYear(x.from)}), with what’s owed on the loan now.`}
        </p>
      </div>
      <NotYet figures={figures} onGoToMoneyOrder={edits.onGoToMoneyOrder} />
      {offersInvesting(budget) && <InvestingOffer onBringIn={edits.onBringIn} onDecline={edits.onDecline} />}
      <div className="cards">
        <section className="card narrow-card" aria-labelledby="assumptions">
          <h2 id="assumptions">Assumptions</h2>
          <div className="figure-grid">
            <Box
              id="investing-monthly"
              label="Each month"
              value={i.monthly}
              hint="Into ETFs, or off the loan first. Blank counts as $0."
              problemOf={(v) => investingProblem('monthly', v)}
              onChange={(v) => edits.onChange('monthly', v)}
            />
            <Box
              id="investing-return"
              label="Return after tax and fees, a year"
              kind="percent"
              value={i.annualReturn}
              hint="Your estimate, after tax and fees. Blank counts as 0%."
              problemOf={(v) => investingProblem('annualReturn', v)}
              onChange={(v) => edits.onChange('annualReturn', v)}
            />
          </div>
          <dl className="breakdown">
            <div>
              <dt>
                ETFs to start from<span className="muted"> · {etfsNote(x)}</span>
              </dt>
              <dd>{dollars(x.etfs.amount)}</dd>
            </div>
            <div>
              <dt>
                Loan rate<span className="muted"> · {figures.loan.settled ? 'the settlement’s' : 'the estimate’s'}</span>
              </dt>
              <dd>{`${rateToPercent(figures.loan.rate).toFixed(2)}%`}</dd>
            </div>
          </dl>
          <div className="buttons">
            <button type="button" className="btn plain" onClick={edits.onGoToNetWorth}>
              Change the ETFs on Net worth
            </button>
          </div>
        </section>
        <Projections x={x} plan={PLAN_NAMES[budget.settings.trackingPlan]} />
        <EtfsOrLoan x={x} />
      </div>
      <p className="sub">
        Projections, not promises: returns vary from year to year, and neither they nor the loan’s rate are guaranteed. Nothing here moves any money; the money
        order says what goes where each month.
      </p>
    </>
  )
}

/** Where the ETFs the projections start from come from. */
function etfsNote(x: InvestingFigures): string {
  const e = x.etfs
  if (e.from === 'month-end') return `Net worth, end of ${monthYear(e.month)}`
  if (e.blank) return 'blank on Net worth’s settlement row'
  return x.from === null ? 'at settlement (Net worth)' : 'at settlement: no month-end has ETFs yet'
}

/**
 * The board's banner: while the investment check isn't Ready, the money order
 * puts nothing into ETFs yet; the Emergency plan never does. The tables are
 * what-ifs either way.
 */
function NotYet({ figures, onGoToMoneyOrder }: { figures: BudgetFigures; onGoToMoneyOrder: () => void }) {
  const check = figures.investmentCheck
  const plan = figures.periods.plan
  let text: ReactNode
  if (check === 'Funding gap') {
    text = (
      <>
        <b>Not yet.</b> The investment check says <b>Funding gap</b>: the purchase isn’t funded, so nothing goes to ETFs yet.
      </>
    )
  } else if (check === 'Build reserve') {
    const toTarget = figures.reserve.monthsToTarget[plan]
    const when =
      plan === 'emergency'
        ? 'The Emergency plan never invests, even then.'
        : toTarget === 'Paused'
          ? `${PLAN_NAMES[plan]} leaves nothing for the reserve each month, so that’s paused.`
          : `About ${fullIn(toTarget)} away on ${PLAN_NAMES[plan]}.`
    text = (
      <>
        <b>Not yet.</b> The investment check says <b>Build reserve</b>. ETFs start when the reserve is full. {when}
      </>
    )
  } else if (plan === 'emergency') {
    text = (
      <>
        <b>Not on this plan.</b> The Emergency plan, the one being tracked, never invests.
      </>
    )
  } else return null
  return (
    <section className="banner" role="status" aria-label="Investment check">
      <div className="banner-text">
        <p className="words">{text} The tables below are what-ifs either way.</p>
      </div>
      <div className="banner-buttons">
        <button type="button" className="btn plain" onClick={onGoToMoneyOrder}>
          See the money order
        </button>
      </div>
    </section>
  )
}

/** "5 years", with its last month once settled ("Apr 2032"). */
function After({ years, first }: { years: number; first: string | null }) {
  return (
    <th scope="row" className="left">
      {years} years
      {first !== null && <span className="sub row-note">{monthYear(periodEnds(first, years))}</span>}
    </th>
  )
}

/** Investing rows 13 to 16: paid in, worth and growth for the amount typed in, and worth with the plan's own amounts. */
function Projections({ x, plan }: { x: InvestingFigures; plan: string }) {
  return (
    <section className="card wide" aria-labelledby="projections">
      <h2 id="projections">{dollars(x.monthly)} a month into ETFs</h2>
      <p className="sub">
        Paid in at the end of each month, growing at {percentText(x.annualReturn)} a year, from {dollars(x.etfs.amount)} of ETFs. The last two columns are what{' '}
        {plan} puts in each month, now and once the reserve is full.
      </p>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th scope="col" className="left">
                After
              </th>
              <th scope="col" className="right">
                Paid in
              </th>
              <th scope="col" className="right">
                Worth
              </th>
              <th scope="col" className="right">
                Growth
              </th>
              <th scope="col" className="right">
                Plan now
                <span className="row-note">{dollars(x.planNow)} a month</span>
              </th>
              <th scope="col" className="right">
                Once funded
                <span className="row-note">{dollars(x.onceFunded)} a month</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {x.projections.map((p) => (
              <tr key={p.years}>
                <After years={p.years} first={x.firstMonth} />
                <td className="right">{wholeDollars(p.paidIn)}</td>
                <td className="right strong-figure">{wholeDollars(p.worth)}</td>
                <td className="right">{wholeDollars(p.growth)}</td>
                <td className="right">{wholeDollars(p.planNow)}</td>
                <td className="right">{wholeDollars(p.onceFunded)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Who's ahead, and by how much, from ETFs first's advantage (Investing column F). */
export function aheadText(advantage: number): string {
  if (Math.abs(advantage) < 0.5) return 'Neither'
  return `${advantage > 0 ? 'ETFs first' : 'Loan first'}, by ${dollars(Math.abs(advantage))}`
}

/** The closing line's first part: who's ahead after 30 years. */
function aheadAt30(advantage: number): string {
  if (Math.abs(advantage) < 0.5) return 'neither is ahead.'
  return `${advantage > 0 ? 'ETFs first' : 'loan first'} is ahead by ${dollars(Math.abs(advantage))}.`
}

/** Investing rows 21 to 24: each side's ETFs less what it owes, who's ahead, and on request the four figures behind them. */
function EtfsOrLoan({ x }: { x: InvestingFigures }) {
  const [detail, setDetail] = useState(false)
  const c = x.comparison
  if (c === null) {
    const why = x.loan.ok
      ? ''
      : x.loan.why === 'paid-off'
        ? 'The loan is paid off as scheduled, so there’s nothing to compare: everything can go into ETFs.'
        : 'The purchase has no loan term, so the loan’s schedule can’t say what’s owed today. Fill in the loan term on the Purchase page, or Months left on Loan and what-ifs.'
    return (
      <section className="card wide-row" aria-labelledby="etfs-or-loan">
        <h2 id="etfs-or-loan">ETFs first or loan first?</h2>
        <p className="sub words">{why}</p>
      </section>
    )
  }
  const amount = dollars(x.monthly)
  const paid = c.paidOff.loanFirst
  const noLoan = c.loan.balance <= 0.01
  const when = paid === null ? null : x.firstMonth === null ? `after ${duration(paid)}` : monthYear(monthOf(x.firstMonth, paid))
  const last = c.rows[c.rows.length - 1]
  const cell = (net: number, etfs: number, debt: number) => (
    <td className="right">
      {wholeDollars(net)}
      {detail && <span className="sub row-note">{`${wholeDollars(etfs)} less ${wholeDollars(debt)} owed`}</span>}
    </td>
  )
  return (
    <section className="card wide-row" aria-labelledby="etfs-or-loan">
      <div className="card-head">
        <h2 id="etfs-or-loan">ETFs first or loan first?</h2>
        <button type="button" className="btn plain" aria-expanded={detail} onClick={() => setDetail((d) => !d)}>
          {detail ? 'Hide the detail' : 'Show the detail'}
        </button>
      </div>
      <p className="sub words">
        {noLoan ? (
          <>There’s no loan to pay off, so both are the same: the {amount} a month goes into ETFs either way.</>
        ) : (
          <>
            The same {amount} a month on top of the loan’s {dollars(c.loan.repayment)} repayment. <b>ETFs first</b> invests it{' '}
            {x.from === null ? 'from settlement' : 'from now'}.{' '}
            {when === null ? (
              <>
                <b>Loan first</b> pays it off the loan as well; at that pace the loan isn’t paid off within 30 years.
              </>
            ) : (
              <>
                <b>Loan first</b> pays it off the loan as well, until it’s paid off ({when}), then invests the repayment and the {amount}.
              </>
            )}{' '}
            Each figure is the ETFs less what’s still owed on the loan.
          </>
        )}
      </p>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th scope="col" className="left">
                After
              </th>
              <th scope="col" className="right">
                ETFs first
              </th>
              <th scope="col" className="right">
                Loan first
              </th>
              <th scope="col" className="left">
                Ahead
              </th>
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r) => (
              <tr key={r.years}>
                <After years={r.years} first={x.firstMonth} />
                {cell(r.etfFirst.net, r.etfFirst.etfs, r.etfFirst.debt)}
                {cell(r.loanFirst.net, r.loanFirst.etfs, r.loanFirst.debt)}
                <td className={`left ahead${r === last ? ' strong-figure' : ''}`}>{aheadText(r.advantage)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub words">
        After 30 years, {aheadAt30(last.advantage)} The loan’s rate is {percentText(c.loan.rate)} a year; the ETFs’
        return, {percentText(x.annualReturn)} a year after tax. Change the return to see where they cross.
      </p>
    </section>
  )
}

/**
 * The offer (D49), while both boxes are blank and it hasn't been answered:
 * bring in the Investing sheet's return and monthly amount from the workbook,
 * chosen with the window's own file chooser and read here (D51).
 */
function InvestingOffer({ onBringIn, onDecline }: { onBringIn: (i: InvestingInputs) => void; onDecline: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<{ name: string; read: InvestingRead } | null>(null)
  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    try {
      setShown({ name: file.name, read: investingFromWorkbook(new Uint8Array(await file.arrayBuffer())) })
    } catch (e) {
      const why = String(e instanceof Error ? e.message : e)
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${why}). If it's open in Excel, close it there and try again` } })
    }
  }
  const read = shown?.read
  return (
    <section className="rule-card" aria-labelledby="investing-offer">
      <div className="rule-card-text">
        <h2 id="investing-offer">Bring in the Investing sheet?</h2>
        <p className="sub">
          Your workbook's Investing sheet holds a return and a monthly amount to compare with. RJPACC can bring them in once, from the same workbook you imported.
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
      <input ref={input} type="file" accept=".xlsx" hidden aria-label="Budget workbook file" data-testid="investing-file" onChange={(e) => void chosen(e.target.files?.[0])} />
      {shown && read && (
        <Dialog
          title="The Investing sheet"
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
                    onBringIn(read.investing)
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
                <div>
                  <dt>Return after tax and fees, a year</dt>
                  <dd>{read.investing.annualReturn === null ? 'blank' : percentText(read.investing.annualReturn)}</dd>
                </div>
                <div>
                  <dt>Each month</dt>
                  <dd>{read.investing.monthly === null ? 'blank' : dollars(read.investing.monthly)}</dd>
                </div>
              </dl>
              {read.problems.length > 0 && (
                <ul className="list">
                  {read.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="problem">{read.problem}.</p>
          )}
        </Dialog>
      )}
    </section>
  )
}
