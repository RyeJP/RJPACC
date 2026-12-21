// Budget (step 5), as the canvas's Budget board draws it: income per person,
// the subscriptions, the living and home costs, each line with its owner, how
// often it's paid and its amount in each plan (as paid: a weekly line shows
// its weekly amount). A blank override reads "same"; 0 reads "paused".
//
// A line or an income is edited in a dialog (D53): click its row, or Tab to
// its name and press Enter. The totals rows are per week, fortnight, month or
// year (the switch, D54); the Periods card shows the tracking plan's figures
// all four ways, as the workbook's Periods sheet. Every total is the engine's.
import { useState } from 'react'
import type { BudgetFile, StoredIncome, StoredLine } from '../data/types'
import { periods, inView, type BudgetFigures, type View } from '../engine'
import { incomeMonthly, type GroupTotals } from '../engine/budget'
import { PLANS, type Group, type PerPlan, type Plan } from '../engine/types'
import { IncomeDialog, type IncomeFields } from './IncomeDialog'
import { LineDialog, type LineFields } from './LineDialog'
import { money } from './money'
import { PERIOD_NAMES, PeriodSwitch, type Period } from './Switch'
import { GROUP_NAMES, howOften, ownerName, PLAN_NAMES } from './words'

const PLAN_CLASS: Record<Plan, string> = { normal: 'n', frugal: 'f', emergency: 'e' }

export interface BudgetEdits {
  onSaveLine: (id: string | null, fields: LineFields) => void
  onRemoveLine: (id: string) => void
  /** How many transactions are sorted to a line (step 6): removing it puts them back to Not sorted. */
  sortedTo: (id: string) => number
  /** How many sorting rules sort to a line (step 7): removing it deletes them. */
  rulesTo?: (id: string) => number
  onSaveIncome: (id: string | null, fields: IncomeFields) => void
  onRemoveIncome: (id: string) => void
}

type Editing = { kind: 'line'; line: StoredLine | null; group: Group } | { kind: 'income'; income: StoredIncome | null } | null

export function Budget({ budget, figures, view, edits }: { budget: BudgetFile; figures: BudgetFigures; view: View; edits: BudgetEdits }) {
  const [period, setPeriod] = useState<Period>('monthly')
  const [editing, setEditing] = useState<Editing>(null)
  const per = (monthly: number) => periods(monthly)[period]
  const perName = `Per ${PERIOD_NAMES[period].toLowerCase()}`

  const shown = (owner: string) => inView(owner, view)
  const totals: { income: number; groups: GroupTotals } =
    view === 'household' ? { income: figures.cashFlow.normal.pay, groups: figures.groups } : figures.views.people[view.person]
  const lines = (g: Group) => budget.lines.filter((l) => l.group === g && shown(l.owner))
  // A person's view shows their own pay only; Shared isn't an owner pay can have.
  const incomes = budget.incomes.filter((i) => view === 'household' || i.owner === view.person)
  const subscriptions = lines('subscriptions')
  const living: PerPlan = { normal: 0, frugal: 0, emergency: 0 }
  for (const p of PLANS) living[p] = totals.groups.living[p] + totals.groups.subscriptions[p]

  const close = () => setEditing(null)
  const takenNames = (group: Group, except: string | null) => budget.lines.filter((l) => l.group === group && l.id !== except).map((l) => l.name)

  return (
    <>
      <div className="page-tools">
        <p className="sub">
          What each plan allows. <b>same</b> uses the Normal amount; <b>paused</b> is set to 0.
        </p>
        <PeriodSwitch period={period} onPeriod={setPeriod} />
      </div>

      <div className="cards">
        <section className="card income-card" aria-labelledby="income">
          <div className="card-head">
            <h2 id="income">Income</h2>
            <button type="button" className="btn outline" onClick={() => setEditing({ kind: 'income', income: null })}>
              Add income
            </button>
          </div>
          <p className="sub">Regular net pay only. Bonuses and refunds are tracked, never budgeted.</p>
          <div className="table-scroll">
            <table className="table plain">
              <thead>
                <tr>
                  <th scope="col" className="left">
                    Person
                  </th>
                  <th scope="col" className="left">
                    How often
                  </th>
                  <th scope="col" className="right">
                    Net pay
                  </th>
                  <th scope="col" className="right">
                    {perName}
                  </th>
                </tr>
              </thead>
              <tbody>
                {incomes.map((i) => (
                  <tr key={i.id} className="clickable" onClick={() => setEditing({ kind: 'income', income: i })}>
                    <th scope="row" className="left">
                      <RowButton label={ownerName(i.owner, budget.people)} onOpen={() => setEditing({ kind: 'income', income: i })} />
                    </th>
                    <td className="left">{howOften(i.frequency)}</td>
                    <td className="right">{money(i.amount)}</td>
                    <td className="right">{money(per(incomeMonthly(i)))}</td>
                  </tr>
                ))}
                {incomes.length === 0 && <EmptyRow columns={4} what="No income yet." />}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className="left">
                    Take-home pay
                  </th>
                  <td />
                  <td />
                  <td className="right">{money(per(totals.income))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="card subs-card" aria-labelledby="subscriptions">
          <div className="card-head">
            <h2 id="subscriptions">Subscriptions</h2>
            <button type="button" className="btn outline" onClick={() => setEditing({ kind: 'line', line: null, group: 'subscriptions' })}>
              Add a service
            </button>
          </div>
          <p className="sub">Their total is the Subscriptions line in Living costs.</p>
          <LineTable
            lines={subscriptions}
            budget={budget}
            withOwner={false}
            onOpen={(l) => setEditing({ kind: 'line', line: l, group: 'subscriptions' })}
            footLabel={perName}
            foot={{ normal: per(totals.groups.subscriptions.normal), frugal: per(totals.groups.subscriptions.frugal), emergency: per(totals.groups.subscriptions.emergency) }}
          />
        </section>
      </div>

      <section className="card" aria-labelledby="living">
        <div className="card-head">
          <div>
            <h2 id="living">{GROUP_NAMES.living}</h2>
            <p className="sub">Amounts as paid: a weekly line shows its weekly amount.</p>
          </div>
          <button type="button" className="btn main" onClick={() => setEditing({ kind: 'line', line: null, group: 'living' })}>
            Add a line
          </button>
        </div>
        <LineTable
          lines={lines('living')}
          budget={budget}
          withOwner
          onOpen={(l) => setEditing({ kind: 'line', line: l, group: 'living' })}
          extra={subscriptions.length > 0 ? { count: subscriptions.length, monthly: totals.groups.subscriptions } : null}
          footLabel={perName}
          foot={{ normal: per(living.normal), frugal: per(living.frugal), emergency: per(living.emergency) }}
        />
      </section>

      <section className="card" aria-labelledby="home">
        <div className="card-head">
          <div>
            <h2 id="home">{GROUP_NAMES.home}</h2>
            <p className="sub">
              {figures.loan.settled
                ? 'Not the loan: the mortgage repayment is the one recorded at settlement (Settings › Data and backups).'
                : 'Not the loan: the mortgage repayment comes from the purchase (the Purchase page).'}
            </p>
          </div>
          <button type="button" className="btn outline" onClick={() => setEditing({ kind: 'line', line: null, group: 'home' })}>
            Add a line
          </button>
        </div>
        <LineTable
          lines={lines('home')}
          budget={budget}
          withOwner
          onOpen={(l) => setEditing({ kind: 'line', line: l, group: 'home' })}
          footLabel={perName}
          foot={{ normal: per(totals.groups.home.normal), frugal: per(totals.groups.home.frugal), emergency: per(totals.groups.home.emergency) }}
        />
      </section>

      {view === 'household' ? (
        <PeriodsCard figures={figures} />
      ) : (
        <p className="sub">Periods (the tracking plan's figures by week, fortnight, month and year) are the household's: choose Household to see them.</p>
      )}

      {editing?.kind === 'line' && (
        <LineDialog
          // A new key for each line, so its boxes always start from that line's own figures.
          key={editing.line?.id ?? `new-${editing.group}`}
          line={editing.line}
          group={editing.group}
          people={budget.people}
          takenNames={takenNames(editing.group, editing.line?.id ?? null)}
          sorted={editing.line ? edits.sortedTo(editing.line.id) : 0}
          rules={editing.line && edits.rulesTo ? edits.rulesTo(editing.line.id) : 0}
          onSave={(fields) => {
            edits.onSaveLine(editing.line?.id ?? null, fields)
            close()
          }}
          onRemove={() => {
            if (editing.line) edits.onRemoveLine(editing.line.id)
            close()
          }}
          onClose={close}
        />
      )}
      {editing?.kind === 'income' && (
        <IncomeDialog
          key={editing.income?.id ?? 'new'}
          income={editing.income}
          people={budget.people}
          owner={view === 'household' ? null : view.person}
          onSave={(fields) => {
            edits.onSaveIncome(editing.income?.id ?? null, fields)
            close()
          }}
          onRemove={() => {
            if (editing.income) edits.onRemoveIncome(editing.income.id)
            close()
          }}
          onClose={close}
        />
      )}
    </>
  )
}

/**
 * The name in a row: a button, so the row opens by keyboard as well as by
 * clicking anywhere on it. `plain` keeps it in the text's own colour and weight
 * (Tracking's descriptions, as its board draws them).
 */
export function RowButton({ label, onOpen, plain = false }: { label: string; onOpen: () => void; plain?: boolean }) {
  return (
    <button
      type="button"
      className={`row-link${plain ? ' plain' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onOpen()
      }}
    >
      {label}
    </button>
  )
}

function EmptyRow({ columns, what }: { columns: number; what: string }) {
  return (
    <tr>
      <td colSpan={columns} className="left muted">
        {what}
      </td>
    </tr>
  )
}

/** A plan's amount as paid: "same" for a blank override, "paused" for 0 (Frugal and Emergency only). */
function Amount({ line, plan }: { line: StoredLine; plan: Plan }) {
  const v = plan === 'normal' ? line.normal : line[plan]
  if (plan !== 'normal' && v === null) return <td className="right muted">same</td>
  if (plan !== 'normal' && v === 0) return <td className="right muted">paused</td>
  return <td className="right">{money(v ?? 0)}</td>
}

function LineTable({
  lines,
  budget,
  withOwner,
  onOpen,
  extra = null,
  footLabel,
  foot,
}: {
  lines: StoredLine[]
  budget: BudgetFile
  withOwner: boolean
  onOpen: (l: StoredLine) => void
  /** Living costs' Subscriptions line: the services together, a month. */
  extra?: { count: number; monthly: PerPlan } | null
  footLabel: string
  foot: PerPlan
}) {
  const columns = (withOwner ? 3 : 2) + PLANS.length
  return (
    <div className="table-scroll">
      <table className="table plain">
        <thead>
          <tr>
            <th scope="col" className="left">
              Line
            </th>
            {withOwner && (
              <th scope="col" className="left">
                Owner
              </th>
            )}
            <th scope="col" className="left">
              How often
            </th>
            {PLANS.map((p) => (
              <th key={p} scope="col" className={`right plan-${PLAN_CLASS[p]}`}>
                {PLAN_NAMES[p]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="clickable" onClick={() => onOpen(l)}>
              <th scope="row" className="left">
                <RowButton label={l.name} onOpen={() => onOpen(l)} />
              </th>
              {withOwner && <td className="left">{ownerName(l.owner, budget.people)}</td>}
              <td className="left">{howOften(l.frequency, l.firstDue)}</td>
              {PLANS.map((p) => (
                <Amount key={p} line={l} plan={p} />
              ))}
            </tr>
          ))}
          {extra && (
            <tr>
              <th scope="row" className="left">
                Subscriptions <span className="chip">{extra.count === 1 ? '1 service' : `${extra.count} services`}</span>
              </th>
              {withOwner && <td />}
              <td className="left">Monthly</td>
              {PLANS.map((p) => (
                <td key={p} className="right">
                  {money(extra.monthly[p])}
                </td>
              ))}
            </tr>
          )}
          {lines.length === 0 && !extra && <EmptyRow columns={columns} what="No lines yet." />}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="left">
              {footLabel}
            </th>
            {withOwner && <td />}
            <td />
            {PLANS.map((p) => (
              <td key={p} className="right">
                {money(foot[p])}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/** The workbook's Periods sheet: the tracking plan's figures a week, fortnight, month and year. */
function PeriodsCard({ figures }: { figures: BudgetFigures }) {
  const t = figures.periods
  const rows: [string, ReturnType<typeof periods>, boolean][] = [
    ['Take-home pay', t.pay, true],
    ['Mortgage', t.mortgage, false],
    ...t.lines.map((l): [string, ReturnType<typeof periods>, boolean] => [l.line.name, l.periods, false]),
    ['Subscriptions', t.subscriptions, false],
    ['Left before transfers', t.leftBeforeTransfers, true],
    ['Emergency reserve top-up', t.reserveTopUp, false],
    ['ETFs', t.etf, false],
    ['Extra loan repayment', t.extraRepayment, false],
    ['Cash left after transfers', t.cashLeft, true],
  ]
  const cols: Period[] = ['weekly', 'fortnightly', 'monthly', 'annual']
  return (
    <section className="card" aria-labelledby="periods">
      <div>
        <h2 id="periods">Periods</h2>
        <p className="sub">
          The <span className={`plan-name plan-${PLAN_CLASS[t.plan]}`}>{PLAN_NAMES[t.plan]}</span> plan (the one being tracked), a week, fortnight, month
          and year. A week is a year ÷ 52; a fortnight, a year ÷ 26.
        </p>
      </div>
      <div className="table-scroll">
        <table className="table plain">
          <thead>
            <tr>
              <th scope="col" className="left">
                <span className="visually-hidden">Figure</span>
              </th>
              {cols.map((c) => (
                <th key={c} scope="col" className="right">
                  {PERIOD_NAMES[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, values, strong], i) => (
              <tr key={`${i}-${label}`} className={strong ? 'strong' : undefined}>
                <th scope="row" className="left">
                  {label}
                </th>
                {cols.map((c) => (
                  <td key={c} className="right">
                    {money(values[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
