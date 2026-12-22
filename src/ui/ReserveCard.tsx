// The emergency reserve as a card (design §5; D19): what's in it against the
// target, how many months of Emergency spending it covers, and how long each
// plan takes to fill it. On This month (step 5) with the investment check as
// a chip; on Money order (step 10) with how the target is worked out, as the
// board draws it. Every figure is the engine's (runBudget).
import type { BudgetFigures } from '../engine'
import { PLANS, type Plan } from '../engine/types'
import type { InvestmentCheck } from '../engine/cashflow'
import { dollars } from './money'
import { PLAN_NAMES } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'n', frugal: 'f', emergency: 'e' }
const CHECK_CHIP: Record<InvestmentCheck, string> = { 'Funding gap': 'warn', 'Build reserve': 'warn', Ready: 'good' }

/** "Full now", "Paused", "1 month", "15 months". */
export const fullIn = (m: number | 'Paused'): string => (m === 'Paused' ? 'Paused' : m === 0 ? 'Full now' : `${m} ${m === 1 ? 'month' : 'months'}`)

/** Months to cover as written in Settings: "1 month", "6 months", "4.5 months". */
export const monthsText = (n: number): string => `${Math.round(n * 100) / 100} ${n === 1 ? 'month' : 'months'}`

export function ReserveCard({
  figures,
  months,
  explain = false,
  inOffset = false,
}: {
  figures: BudgetFigures
  months: number
  explain?: boolean
  /** The loan has an offset account, which the reserve is kept in (step 17, D120): Money order says so. */
  inOffset?: boolean
}) {
  const r = figures.reserve
  const share = r.target > 0 ? Math.min(1, Math.max(0, r.balance / r.target)) : 0
  return (
    <section className="card narrow-card" aria-labelledby="reserve">
      <div className="card-head">
        <h2 id="reserve" className="small-head">
          Emergency reserve
        </h2>
        {!explain && (
          <span className={`chip ${CHECK_CHIP[figures.investmentCheck]}`} title="Investment check">
            {figures.investmentCheck}
          </span>
        )}
      </div>
      <div>
        <div className="headline">{dollars(r.balance)}</div>
        {r.target > 0 ? (
          <>
            <div className="sub">
              of {dollars(r.target)} · {r.monthsCovered.toFixed(1)} months of Emergency spending covered
            </div>
            <div className="bar" role="img" aria-label={`${Math.round(share * 100)}% of the target`}>
              <div className="bar-fill" style={{ width: `${share * 100}%` }} />
            </div>
          </>
        ) : (
          <div className="sub">No target yet: set how many months it covers in Settings › Plans and money order.</div>
        )}
      </div>
      {explain && r.target > 0 && (
        <p className="sub">
          The target is {monthsText(months)} of the Emergency plan's spending, mortgage included: {Math.round(months * 100) / 100} ×{' '}
          {dollars(figures.expenses.emergency.total)}.
        </p>
      )}
      {explain && inOffset && <p className="sub">Kept in the offset account, where it lowers the loan's interest (Loan and what-ifs).</p>}
      {r.target > 0 && (
        <dl className="breakdown">
          <div>
            <dt className="muted">Full in</dt>
            <dd />
          </div>
          {PLANS.map((p) => (
            <div key={p}>
              <dt className={`plan-name plan-${PLAN_CLASS[p]}`}>{PLAN_NAMES[p]}</dt>
              <dd>{fullIn(r.monthsToTarget[p])}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
