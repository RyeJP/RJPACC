// Loan and what-ifs with an offset account (step 17; design §5; log §34,
// D115–D120): shown in place of the redraw's sections when Settings › Plans
// and money order says the loan has an offset.
//
// - The offset account: today's balance and where it comes from (a typed
//   balance, the reserve before any, or the plan before settlement), the
//   interest it saves a month now and has saved so far, when the loan is paid
//   off with it, and its balances (typed from the lender's app or statement),
//   with a chart.
// - What if I add to the offset?: an amount added each month, and what it
//   changes, with the loan's chart and table.
// - At a month you choose: what's owed then, and the offset then.
//
// The figures are src/data/offset.ts's, from the engine's src/engine/offset.ts.
import { useState } from 'react'
import { balanceCounts, offsetAddProblem, offsetBalanceProblems, offsetBalancesOf, type OffsetBalanceFields, type OffsetFigures } from '../data/offset'
import type { BudgetFile, StoredOffsetBalance } from '../data/types'
import { scheduleMonth, type BudgetFigures, type LoanSchedule, type OffsetSchedule } from '../engine'
import { RowButton } from './Budget'
import { showDate } from './dates'
import { Box, Figure } from './LoanBoxes'
import { duration, LoanChart, monthYear, whenText } from './LoanChart'
import { dollars, money } from './money'
import { OffsetBalanceDialog } from './OffsetBalanceDialog'
import { OffsetChart, type OffsetPoint } from './OffsetChart'

export interface OffsetEdits {
  /** Changes the amount the what-if adds each month (checked first, offsetAddProblem). */
  onAdd: (value: number | null) => void
  /** Adds (id null) or changes a balance; returns whether it was saved. */
  onSaveBalance: (id: string | null, fields: OffsetBalanceFields) => boolean
  onRemoveBalance: (id: string) => void
}

/** "Sep 2047" once settled; "after 20 years" before (D84). */
function paidOffText(s: LoanSchedule, month: number): string {
  return s.start.firstMonth === null ? `after ${duration(month)}` : monthYear(scheduleMonth(s.start, month)!)
}

/** "2 years 3 months sooner than without it", or why it isn't paid off. */
function soonerText(o: OffsetSchedule): string {
  const r = o.results
  if (r.paidOff.withOffset === null) return "the repayment doesn't clear it within the term"
  if (r.monthsSooner === null) return 'within the term'
  return r.monthsSooner > 0 ? `${duration(r.monthsSooner)} sooner than without it` : 'no sooner than without it'
}

/** The offset today, and the words for where it comes from (D117). */
function todayNote(o: OffsetFigures, budget: BudgetFile): string {
  if (o.today.from === 'typed') return `your balance on ${showDate(o.today.date!)}`
  if (o.today.from === 'reserve') return "the emergency reserve's balance: add the offset's balance below to count the rest of what's in it"
  return budget.purchase.settlement === null ? 'planned: the cash kept at settlement, the purchase’s estimate' : ''
}

export function OffsetCard({ budget, figures, offset: o, today, edits }: { budget: BudgetFile; figures: BudgetFigures; offset: OffsetFigures; today: string; edits: OffsetEdits }) {
  const s = figures.schedule
  const settled = budget.purchase.settlement
  const [open, setOpen] = useState<StoredOffsetBalance | 'new' | null>(null)
  const balances = offsetBalancesOf(budget)
  const paid = o.held.results.paidOff.withOffset
  const points: OffsetPoint[] = settled
    ? [
        { id: 'settlement', date: settled.date, amount: Math.max(0, settled.cashKept), settlement: true },
        ...[...balances]
          .reverse()
          .filter((b) => balanceCounts(budget, b))
          .map((b) => ({ id: b.id, date: b.date, amount: b.amount, settlement: false })),
      ]
    : []
  return (
    <section className="card wide-row" aria-labelledby="offset">
      <div className="card-head">
        <h2 id="offset">The offset account</h2>
        {settled && (
          <button type="button" className="btn main" onClick={() => setOpen('new')}>
            Add a balance
          </button>
        )}
      </div>
      <p className="sub words">
        The offset's balance is taken off what's owed before each month's interest is worked out, so the same repayment pays more of the loan. The money stays yours:
        it's never paid into the loan. The emergency reserve is kept in it.
      </p>
      <dl className="facts">
        <div>
          <dt>Offset {settled ? 'today' : 'at settlement'}</dt>
          <dd className="headline small">{dollars(o.today.amount)}</dd>
          <dd className="sub">{todayNote(o, budget)}</dd>
        </div>
        <div>
          <dt>Saves in interest</dt>
          <dd className="headline small">{`$${money(o.savingNow)} a month`}</dd>
          <dd className="sub">{`on $${money(o.owedNow)} owed${settled ? ' now' : ' at the start'}, at ${(s.start.rate * 100).toFixed(2)}%`}</dd>
        </div>
        {o.savedSoFar !== null && (
          <div>
            <dt>Saved so far</dt>
            <dd className="headline small">{`$${money(o.savedSoFar)}`}</dd>
            <dd className="sub">
              {o.repayments === 0 ? 'no repayments yet' : `over ${o.repayments} repayment${o.repayments === 1 ? '' : 's'}, an estimate`}
            </dd>
          </div>
        )}
        <div>
          <dt>Paid off with the offset</dt>
          <dd className="headline small">{paid === null ? 'Not in the term' : paidOffText(s, paid)}</dd>
          <dd className="sub">{`if it stays as it is: ${soonerText(o.held)}`}</dd>
        </div>
      </dl>
      {settled ? (
        balances.length === 0 ? (
          <p className="sub">
            No balances yet. Add the offset's balance from your bank's app or statement now and then; until the first, RJPACC counts the reserve as the offset.
          </p>
        ) : (
          <>
            {points.length > 1 && (
              <>
                <OffsetChart points={points} />
                <p className="sub">
                  The cash kept at settlement and your balances. Until the first balance, the figures above count the reserve's ledger as the offset.
                </p>
              </>
            )}
            <h3 className="small-head">Balances</h3>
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
                      <tr key={b.id} className="clickable" onClick={() => setOpen(b)}>
                        <th scope="row" className="left">
                          <RowButton label={showDate(b.date)} onOpen={() => setOpen(b)} />
                          {!balanceCounts(budget, b) && <span className="sub"> · before settlement, not counted</span>}
                        </th>
                        <td className="right strong-figure">{money(b.amount)}</td>
                        <td className="right">{change === null ? '—' : `${change > 0 ? '+' : ''}${money(change)}`}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : (
        <p className="sub">Once settlement is recorded, add the offset's balance here from your bank's app or statement, now and then.</p>
      )}
      {open !== null && (
        <OffsetBalanceDialog
          // A new key for each balance, so the dialog starts from it.
          key={open === 'new' ? 'new' : open.id}
          balance={open === 'new' ? null : open}
          today={today}
          problemsOf={(f) => offsetBalanceProblems(f, budget, today, open === 'new' ? null : open.id)}
          onSave={(f) => {
            if (edits.onSaveBalance(open === 'new' ? null : open.id, f)) setOpen(null)
          }}
          onRemove={() => {
            if (open !== 'new') edits.onRemoveBalance(open.id)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  )
}

export function OffsetWhatIf({ budget, figures, offset: o, edits }: { budget: BudgetFile; figures: BudgetFigures; offset: OffsetFigures; edits: OffsetEdits }) {
  const s = figures.schedule
  const added = o.added
  const shown = added ?? o.held
  const name = added ? `With the offset and ${dollars(o.add)} more a month` : 'With the offset'
  return (
    <section className="card wide-row" aria-labelledby="add-offset">
      <h2 id="add-offset">What if I add to the offset?</h2>
      <div className="figure-grid">
        <Box
          id="offset-add"
          label="Add each month"
          value={budget.offset.addEachMonth}
          hint={`More into the offset each month, from ${s.start.firstMonth === null ? 'month 2' : 'next month'}.`}
          problemOf={offsetAddProblem}
          onChange={edits.onAdd}
        />
      </div>
      {added === null ? (
        <p className="result-strip sub">Type an amount to add each month, to see when the loan would be paid off and the interest it saves.</p>
      ) : (
        <div className="result-strip" role="status">
          <div>
            <span className="muted">Paid off</span>{' '}
            <b>{added.results.paidOff.withOffset === null ? 'not within the term' : paidOffText(s, added.results.paidOff.withOffset)}</b>
            {added.results.paidOff.withOffset !== null && o.held.results.paidOff.withOffset !== null && (
              <>
                , <b>{sooner(o.held.results.paidOff.withOffset - added.results.paidOff.withOffset)}</b> than with the offset as it is
              </>
            )}
          </div>
          <div>
            <span className="muted">Interest saved</span> <b>{`$${money(o.held.results.interestWith - added.results.interestWith)}`}</b> more
          </div>
        </div>
      )}
      <dl className="breakdown">
        <Figure name="Interest as scheduled" value={money(o.held.results.interestWithout)} note="no offset" />
        <Figure name="Interest with the offset" value={money(o.held.results.interestWith)} note="as it is" />
        <Figure name="Interest saved" value={money(o.held.results.interestSaved)} note="by the offset as it is" strong />
        {added && (
          <>
            <Figure name="Interest with the offset and more" value={money(added.results.interestWith)} note={`${dollars(o.add)} more a month`} />
            <Figure name="Interest saved" value={money(added.results.interestSaved)} note={`with ${dollars(o.add)} more a month`} strong />
          </>
        )}
      </dl>
      <LoanChart schedule={s} offset={{ schedule: shown, name }} />
    </section>
  )
}

/** "1 year 2 months sooner", "no sooner". */
function sooner(months: number): string {
  return months > 0 ? `${duration(months)} sooner` : months < 0 ? `${duration(months)} later` : 'no sooner'
}

/** At a month you choose, with the offset: what's owed at its end, and the offset at its start (D118). */
export function OffsetInspect({ schedule: s, offset: o, asked }: { schedule: LoanSchedule; offset: OffsetFigures; asked: number | null }) {
  if (asked === null) return <p className="sub">Choose a month to see what's owed at its end, with the offset.</p>
  const end = Math.min(Math.floor(s.start.months), 360)
  const month = Math.min(end, asked)
  // The offset as it is: the what-if's amount added each month isn't counted here.
  const row = o.held.rows[month - 1]
  return (
    <div className="field">
      <dl className="facts">
        <div>
          <dt>Owed at the end of {whenText(s, month)}</dt>
          <dd className="headline small">{`$${money(row.closing)}`}</dd>
        </div>
        <div>
          <dt>The offset then</dt>
          <dd className="headline small">{`$${money(row.offset)}`}</dd>
        </div>
      </dl>
      {asked > month && <p className="sub">The month chosen is past the term's end: this is its last month.</p>}
      {o.added && <p className="sub">{`With the offset as it is: the ${dollars(o.add)} a month in "What if I add to the offset?" isn't counted here.`}</p>}
    </div>
  )
}
