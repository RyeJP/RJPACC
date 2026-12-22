// Super (step 15b; design §5; log §30, D104–D110): each person's super, as
// balances typed from the fund's statement or app, and where it could be at
// their retirement age, projected from the newest balance with their own
// settings (salary, the employer's rate, contributions, fees, the return),
// shown in today's dollars with the figure then beside it (D107). The
// Household view shows each person's cards; a person's view, theirs. There's
// no canvas board for this page: it's laid out as the Investing and Net worth
// pages are, in B's look.
//
// The projection is the engine's (src/engine/superannuation.ts); the balances
// and settings are kept in budget.json (src/data/superannuation.ts). Boxes are
// saved when left, a blank kept blank, as the Investing page's are.
import { useState } from 'react'
import {
  balancesOf,
  bornProblem,
  inflationProblem,
  superBalanceProblems,
  superFor,
  superProblem,
  superSettingsOf,
  type SuperBalanceFields,
  type SuperBox,
  type SuperFigureBox,
} from '../data/superannuation'
import type { BudgetFile, StoredSuperBalance } from '../data/types'
import type { SuperProjection, View } from '../engine'
import type { Person, SuperSettings } from '../engine/types'
import { RowButton } from './Budget'
import { monthName, showDate } from './dates'
import { Box, MonthPicker, type BoxKind } from './LoanBoxes'
import { monthYear } from './LoanChart'
import { dollars, money, wholeDollars } from './money'
import { SuperBalanceDialog } from './SuperBalanceDialog'
import { SuperChart } from './SuperChart'

export interface SuperEdits {
  /** Changes one of a person's settings (checked first: bornProblem, superProblem). */
  onSetting: <K extends SuperBox>(person: string, box: K, value: SuperSettings[K]) => void
  /** Changes the household's inflation. */
  onInflation: (value: number | null) => void
  /** Adds a balance (id null) or changes one; false if it wasn't saved. */
  onSaveBalance: (id: string | null, fields: SuperBalanceFields) => boolean
  onRemoveBalance: (id: string) => void
}

export interface SuperProps {
  budget: BudgetFile
  /** Today, YYYY-MM-DD (the dev copy can pretend). */
  today: string
  view: View
  edits: SuperEdits
}

type Open = { balance: StoredSuperBalance | null; person: string } | null

export function Super({ budget, today, view, edits }: SuperProps) {
  const [open, setOpen] = useState<Open>(null)
  const shown = view === 'household' ? budget.people : budget.people.filter((p) => p.id === view.person)
  const add = (person: string) => setOpen({ balance: null, person })
  return (
    <>
      <div className="page-tools">
        <p className="sub">
          {shown.length > 1 ? 'Each person’s super' : `${shown[0].name}’s super`}: the balances from the fund’s statements, and where it could be at retirement, in
          today’s dollars.
        </p>
        <button type="button" className="btn main" onClick={() => add(shown[0].id)}>
          Add a balance
        </button>
      </div>
      <div className="cards">
        {shown.map((p) => (
          <PersonSuper
            key={p.id}
            person={p}
            budget={budget}
            today={today}
            edits={edits}
            onAdd={() => add(p.id)}
            onOpen={(balance) => setOpen({ balance, person: p.id })}
          />
        ))}
        <section className="card narrow-card" aria-labelledby="super-inflation">
          <h2 id="super-inflation">Today’s dollars</h2>
          <Box
            id="super-inflation-box"
            label="Inflation, a year"
            kind="percent"
            value={budget.super.inflation}
            hint="Shrinks a future figure to what it would buy now. 2.5% is the middle of the Reserve Bank’s target. Blank counts as 0%."
            problemOf={inflationProblem}
            onChange={edits.onInflation}
          />
        </section>
      </div>
      <p className="sub words">
        Projections, not promises: returns, fees and pay change from year to year. Contributions go in at the end of each month and the salary rises once a year, so a
        fund’s own calculator may differ a little. Not counted: the yearly cap on before-tax contributions, and drawing super down after retirement.
      </p>
      {open && (
        <SuperBalanceDialog
          key={open.balance?.id ?? `new-${open.person}`}
          balance={open.balance}
          person={open.person}
          people={budget.people}
          today={today}
          problemsOf={(fields) => superBalanceProblems(fields, budget, today, open.balance?.id ?? null)}
          onSave={(fields) => {
            if (edits.onSaveBalance(open.balance?.id ?? null, fields)) setOpen(null)
          }}
          onRemove={() => {
            if (open.balance) edits.onRemoveBalance(open.balance.id)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}

interface PersonProps {
  person: Person
  budget: BudgetFile
  today: string
  edits: SuperEdits
  onAdd: () => void
  onOpen: (b: StoredSuperBalance) => void
}

/** One person's cards: where it could be at retirement with the chart, the balances, the settings, and year by year. */
function PersonSuper({ person, budget, today, edits, onAdd, onOpen }: PersonProps) {
  const balances = balancesOf(budget, person.id)
  const x = superFor(budget, person.id, today)
  const settings = superSettingsOf(budget, person.id)
  return (
    <>
      <Headline person={person} balances={balances} projection={x} retireAge={settings.retireAge} onAdd={onAdd} />
      {balances.length > 0 && <Balances person={person} balances={balances} onOpen={onOpen} />}
      <Settings person={person} settings={settings} projection={x} today={today} edits={edits} />
      {x?.ok && <YearByYear person={person} projection={x} />}
    </>
  )
}

/** Why there's no projection, in words. */
function whyNot(name: string, why: 'no-born' | 'no-retire-age' | 'retired' | 'before-born', retireAge: number | null): string {
  if (why === 'no-born') return `Fill in ${name}’s month of birth below to see where it could be at retirement.`
  if (why === 'no-retire-age') return `Fill in the retirement age below to see where ${name}’s super could be by then.`
  if (why === 'before-born') return `The newest balance is dated before ${name}’s month of birth: check the month of birth below, or the balance’s date.`
  return `${name} reaches ${retireAge} by the newest balance, so there’s nothing to project.`
}

/** The headline (D107): at retirement in today's dollars, the figure then, and the newest balance; the chart under it (D109). */
function Headline({
  person,
  balances,
  projection: x,
  retireAge,
  onAdd,
}: {
  person: Person
  balances: StoredSuperBalance[]
  projection: SuperProjection | null
  retireAge: number | null
  onAdd: () => void
}) {
  const id = `super-now-${person.id}`
  const newest = balances[0]
  if (!newest) {
    return (
      <section className="card wide-row" aria-labelledby={id}>
        <h2 id={id}>{person.name}’s super</h2>
        <p className="sub words">No balance yet. Add the balance from {person.name}’s latest statement or the fund’s app: the projection starts from it.</p>
        <div className="buttons">
          <button type="button" className="btn outline" onClick={onAdd}>
            Add {person.name}’s first balance
          </button>
        </div>
      </section>
    )
  }
  return (
    <section className="card wide-row" aria-labelledby={id}>
      <div className="headline-row">
        {x?.ok ? (
          <div>
            <h2 id={id} className="label-head">
              {person.name}’s super at {x.retireAge}, {monthName(x.retireMonth)}
            </h2>
            <div className="headline">{dollars(x.atRetirement.todays)}</div>
            <p className="sub">
              in today’s dollars · <b>{dollars(x.atRetirement.balance)}</b> then
            </p>
          </div>
        ) : (
          <h2 id={id} className="visually-hidden">
            {person.name}’s super
          </h2>
        )}
        <div>
          <h3 className="label-head">{x?.ok ? 'Newest balance' : `${person.name}’s newest balance`}</h3>
          <div className={`headline${x?.ok ? ' small' : ''}`}>{dollars(newest.amount)}</div>
          <p className="sub">{showDate(newest.date)}</p>
        </div>
      </div>
      {x && !x.ok && <p className="sub words">{whyNot(person.name, x.why, retireAge)}</p>}
      {/* One balance and nothing projected: a single dot would say no more than the figure above. */}
      {(x?.ok || balances.length > 1) && <SuperChart name={person.name} balances={balances} projection={x} />}
    </section>
  )
}

/** The balances, newest first, each with the change since the one before; a row opens its dialog. */
function Balances({ person, balances, onOpen }: { person: Person; balances: StoredSuperBalance[]; onOpen: (b: StoredSuperBalance) => void }) {
  const id = `super-balances-${person.id}`
  return (
    <section className="card narrow-card" aria-labelledby={id}>
      <h2 id={id}>{person.name}’s balances</h2>
      <p className="sub">Click a row to change it.</p>
      <div className="table-scroll">
        <table className="table plain">
          <thead>
            <tr>
              <th scope="col" className="left">
                Date
              </th>
              <th scope="col" className="right">
                Balance
              </th>
              <th scope="col" className="right">
                Change
              </th>
            </tr>
          </thead>
          <tbody>
            {balances.map((b, i) => {
              const before = balances[i + 1]
              const change = before ? (Math.round(b.amount * 100) - Math.round(before.amount * 100)) / 100 : null
              return (
                <tr key={b.id} className="clickable" onClick={() => onOpen(b)}>
                  <th scope="row" className="left">
                    <RowButton label={showDate(b.date)} onOpen={() => onOpen(b)} />
                  </th>
                  <td className="right strong-figure">{money(b.amount)}</td>
                  <td className="right">{change === null ? '—' : `${change > 0 ? '+' : ''}${money(change)}`}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Each figure box: its label, kind and hint (D105). */
const FIGURE_BOXES: { box: SuperFigureBox; label: string; kind: BoxKind; hint: string }[] = [
  { box: 'retireAge', label: 'Retirement age', kind: 'years', hint: 'The age the projection runs to.' },
  { box: 'salary', label: 'Salary before tax, a year', kind: 'amount', hint: 'Without super. Blank counts as $0.' },
  { box: 'employerRate', label: 'Employer’s rate', kind: 'percent', hint: 'Of salary. The super guarantee is 12%.' },
  { box: 'salarySacrifice', label: 'Salary sacrifice, a year', kind: 'amount', hint: 'Before-tax pay put into super.' },
  { box: 'afterTax', label: 'Your own contributions, a year', kind: 'amount', hint: 'From after-tax pay.' },
  { box: 'fees', label: 'Fees and insurance, a year', kind: 'amount', hint: 'The fund’s fixed fees and premiums, in dollars.' },
  { box: 'annualReturn', label: 'Return after fees and tax, a year', kind: 'percent', hint: 'Your investment option’s, after its own fees.' },
  { box: 'salaryGrowth', label: 'Salary growth, a year', kind: 'percent', hint: 'How much the salary rises each year.' },
]

/** A person's settings (D105), saved when each box is left, and what goes in each month to start (to the cent, as This month's breakdown, D55). */
function Settings({ person, settings, projection: x, today, edits }: { person: Person; settings: SuperSettings; projection: SuperProjection | null; today: string; edits: SuperEdits }) {
  const id = `super-settings-${person.id}`
  const f = x?.ok ? x.firstMonth : null
  // From the lines as shown, each to the cent, so the total is what they add up to.
  const cents = (v: number) => Math.round(v * 100)
  const goingIn = f ? (cents(f.employer) + cents(f.salarySacrifice) - cents(f.tax) + cents(f.afterTax) - cents(f.fees)) / 100 : 0
  return (
    <section className="card wide" aria-labelledby={id}>
      <h2 id={id}>What {person.name}’s projection assumes</h2>
      <div className="figure-grid">
        <MonthPicker
          id={`super-born-${person.id}`}
          label="Month of birth"
          value={settings.born}
          min="1900-01"
          max={today.slice(0, 7)}
          problemOf={(m) => bornProblem(m, today)}
          onChange={(m) => edits.onSetting(person.id, 'born', m)}
        />
        {FIGURE_BOXES.map((b) => (
          <Box
            key={b.box}
            id={`super-${b.box}-${person.id}`}
            label={b.label}
            kind={b.kind}
            value={settings[b.box]}
            hint={b.hint}
            problemOf={(v) => superProblem(b.box, v)}
            onChange={(v) => edits.onSetting(person.id, b.box, v)}
          />
        ))}
      </div>
      {f && (
        <dl className="breakdown" aria-label="Each month, to start">
          <div>
            <dt>From the employer</dt>
            <dd>{money(f.employer)}</dd>
          </div>
          {f.salarySacrifice > 0 && (
            <div>
              <dt>Salary sacrifice</dt>
              <dd>{money(f.salarySacrifice)}</dd>
            </div>
          )}
          <div>
            <dt>Contributions tax, 15% of those</dt>
            <dd>{money(-f.tax)}</dd>
          </div>
          {f.afterTax > 0 && (
            <div>
              <dt>Your own, after tax</dt>
              <dd>{money(f.afterTax)}</dd>
            </div>
          )}
          {f.fees > 0 && (
            <div>
              <dt>Fees and insurance</dt>
              <dd>{money(-f.fees)}</dd>
            </div>
          )}
          <div>
            <dt>
              <b>Going in each month, to start</b>
            </dt>
            <dd>
              <b>{money(goingIn)}</b>
            </dd>
          </div>
        </dl>
      )}
    </section>
  )
}

/** The projection a year at a time, to each birthday (D110), in whole dollars as Investing's tables are (D102). */
function YearByYear({ person, projection: x }: { person: Person; projection: Extract<SuperProjection, { ok: true }> }) {
  const [shown, setShown] = useState(false)
  const id = `super-years-${person.id}`
  return (
    <section className="card wide-row" aria-labelledby={id}>
      <div className="card-head">
        <div>
          <h2 id={id}>{person.name}’s year by year</h2>
          <p className="sub words">
            From {showDate(x.start.date)}’s {dollars(x.start.amount)} to each birthday. Paid in is after the 15% contributions tax; growth is the return; fees are fees and
            insurance.
          </p>
        </div>
        <button type="button" className="btn plain" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
          {shown ? 'Hide year by year' : 'Show year by year'}
        </button>
      </div>
      {shown && (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Age
                </th>
                <th scope="col" className="right">
                  Paid in
                </th>
                <th scope="col" className="right">
                  Growth
                </th>
                <th scope="col" className="right">
                  Fees
                </th>
                <th scope="col" className="right">
                  Balance then
                </th>
                <th scope="col" className="right">
                  Today’s dollars
                </th>
              </tr>
            </thead>
            <tbody>
              {x.rows.map((r) => (
                <tr key={r.month}>
                  <th scope="row" className="left">
                    {r.age}
                    <span className="sub row-note">{monthYear(r.month)}</span>
                  </th>
                  <td className="right">{wholeDollars(r.paidIn)}</td>
                  <td className="right">{wholeDollars(r.growth)}</td>
                  <td className="right">{wholeDollars(r.fees)}</td>
                  <td className="right">{wholeDollars(r.balance)}</td>
                  <td className="right strong-figure">{wholeDollars(r.todays)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
