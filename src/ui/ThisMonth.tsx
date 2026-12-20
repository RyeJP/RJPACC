// This month (step 5), as the canvas's This month board draws it: the three
// plans side by side, the tracking plan marked; where the rest goes (the money
// order); and the emergency reserve. Every figure is the engine's (runBudget);
// nothing is added up here (design §1). Headline figures in whole dollars,
// the rest to the cent (D55).
//
// In a person's view (D40) the cards show that person's pay less their own
// and Shared spending; the mortgage, the money order and the reserve are the
// household's only.
import type { BudgetFigures, View } from '../engine'
import { PLANS, type Plan } from '../engine/types'
import type { InvestmentCheck } from '../engine/cashflow'
import { dollars, money } from './money'
import { PLAN_NAMES } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'n', frugal: 'f', emergency: 'e' }

export function ThisMonth({ figures, tracking, view }: { figures: BudgetFigures; tracking: Plan; view: View }) {
  if (view !== 'household') return <PersonMonth figures={figures} tracking={tracking} person={view.person} />
  const flow = figures.cashFlow
  return (
    <>
      <div className="plan-cards">
        {PLANS.map((p) => (
          <PlanCard
            key={p}
            plan={p}
            tracking={p === tracking}
            figure={flow[p].leftBeforeTransfers}
            what="left before transfers"
            rows={[
              ['Take-home pay', flow[p].pay],
              ['Living costs', -flow[p].living],
              ['Mortgage', -flow[p].mortgage],
              ['Home costs', -flow[p].home],
            ]}
          />
        ))}
      </div>
      <div className="cards">
        <MoneyOrder figures={figures} />
        <ReserveCard figures={figures} />
      </div>
      <p className="sub">Dollars a month. Living costs include the subscriptions; the mortgage is the purchase's repayment.</p>
    </>
  )
}

function PersonMonth({ figures, tracking, person }: { figures: BudgetFigures; tracking: Plan; person: string }) {
  const totals = figures.views.people[person]
  return (
    <>
      <div className="plan-cards">
        {PLANS.map((p) => (
          <PlanCard
            key={p}
            plan={p}
            tracking={p === tracking}
            figure={totals.income - totals.spending[p]}
            what="pay less spending"
            rows={[
              ['Take-home pay', totals.income],
              ['Living costs', -(totals.groups.living[p] + totals.groups.subscriptions[p])],
              ['Home costs', -totals.groups.home[p]],
            ]}
          />
        ))}
      </div>
      <p className="sub">
        Dollars a month: this person's own pay and lines, and the Shared lines. The mortgage, the money order and the emergency reserve are the
        household's: choose Household to see them.
      </p>
    </>
  )
}

function PlanCard({ plan, tracking, figure, what, rows }: { plan: Plan; tracking: boolean; figure: number; what: string; rows: [string, number][] }) {
  return (
    <section className={`plan-card${tracking ? ` tracking ${PLAN_CLASS[plan]}` : ''}`} aria-label={`${PLAN_NAMES[plan]} plan`}>
      <div className="plan-card-head">
        <span className={`plan-name plan-${PLAN_CLASS[plan]}`}>{PLAN_NAMES[plan]}</span>
        {tracking && <span className="chip good">Tracking</span>}
      </div>
      <div className="headline">{dollars(figure)}</div>
      <div className="sub">{what}</div>
      <dl className="breakdown">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{money(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Where the rest goes: Summary rows 11 to 17 for each plan. */
function MoneyOrder({ figures }: { figures: BudgetFigures }) {
  const flow = figures.cashFlow
  const rows: [string, (p: Plan) => string, boolean][] = [
    ['1. Cash buffer', (p) => money(flow[p].cashBuffer), true],
    ['2. Emergency reserve', (p) => money(flow[p].reserveTopUp), true],
    ['3. ETFs', (p) => (p === 'emergency' ? 'never' : money(flow[p].etf)), false],
    ['4. Extra loan repayment', (p) => (p === 'emergency' ? 'never' : money(flow[p].extraRepayment)), false],
  ]
  return (
    <section className="card wide" aria-labelledby="rest">
      <h2 id="rest">Where the rest goes</h2>
      <div className="table-scroll">
        <table className="table plain">
          <thead>
            <tr>
              <th scope="col" className="left">
                Step
              </th>
              {PLANS.map((p) => (
                <th key={p} scope="col" className={`right plan-${PLAN_CLASS[p]}`}>
                  {PLAN_NAMES[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label}>
                <th scope="row" className="left">
                  {label}
                </th>
                {PLANS.map((p) => (
                  <td key={p} className={`right${f(p) === 'never' ? ' muted' : ''}`}>
                    {f(p)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="left">
                Cash left after transfers
              </th>
              {PLANS.map((p) => (
                <td key={p} className="right">
                  {money(flow[p].cashLeft)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

const CHECK_CHIP: Record<InvestmentCheck, string> = { 'Funding gap': 'warn', 'Build reserve': 'warn', Ready: 'good' }

function ReserveCard({ figures }: { figures: BudgetFigures }) {
  const r = figures.reserve
  const share = r.target > 0 ? Math.min(1, Math.max(0, r.balance / r.target)) : 0
  const fullIn = (m: number | 'Paused') => (m === 'Paused' ? 'Paused' : m === 0 ? 'Full now' : `${m} ${m === 1 ? 'month' : 'months'}`)
  return (
    <section className="card narrow-card" aria-labelledby="reserve">
      <div className="card-head">
        <h2 id="reserve" className="small-head">
          Emergency reserve
        </h2>
        <span className={`chip ${CHECK_CHIP[figures.investmentCheck]}`} title="Investment check">
          {figures.investmentCheck}
        </span>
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
