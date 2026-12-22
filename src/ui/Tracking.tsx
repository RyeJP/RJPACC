// Tracking (step 6), as the canvas's Tracking board draws it: the account and
// month, Add a transaction and Import ING CSV, then the month's transactions
// with a search that looks through every month (D59). Since step 7, the
// board's "New rule?" card (NewRule.tsx) above them, offering a rule from the
// newest Not sorted one shown (D61). Since step 8, the board's "Budget vs
// actual" card under them (BudgetVsActual.tsx), for the month on screen.
//
// Transactions before tracking starts are kept but not shown (D56). A person's
// view (D30) shows their own accounts and the Shared ones.
import { useState } from 'react'
import { normalWords, offeredWords, wouldSort, type RuleDraft } from '../data/rules'
import { localDate } from '../data/today'
import { inMonth, latestImport, search, shownTransactions, allTransactions, type TypedFields, type What, type Years } from '../data/transactions'
import { PAIR, type BudgetFile, type Transaction } from '../data/types'
import type { View } from '../engine'
import { SHARED } from '../engine/types'
import { RowButton } from './Budget'
import { BudgetVsActual } from './BudgetVsActual'
import { addMonths, dayMonth, monthName, showDate } from './dates'
import { Dialog } from './Dialog'
import { ImportIng, type ExportOutcome, type OfferedExport } from './ImportIng'
import { centsText } from './money'
import { NewRule } from './NewRule'
import { WhatChip } from './WhatChip'
import { Switch } from './Switch'
import { TransactionDialog } from './TransactionDialog'
import { KIND_NAMES, ownerName } from './words'

export interface TrackingEdits {
  onAdd: (fields: TypedFields) => void
  onChange: (id: string, fields: TypedFields) => void
  onWhat: (id: string, what: What) => void
  onRemove: (id: string) => void
  /** Adds ING Orange Everyday, the first imported account (D12). */
  onAddAccount: () => void
  /** Adds an import's new transactions; resolves to whether they're saved. */
  onImport: (added: Transaction[]) => Promise<boolean>
  onUndoImport: (at: string) => void
  onGoToSettings: () => void
  /** Makes a sorting rule (step 7); returns whether it was made. */
  onMakeRule: (draft: Omit<RuleDraft, 'id'>) => boolean
  /** Passes over the "New rule?" card's words until RJPACC closes. */
  onSkip: (words: string) => void
  /** Marks a month (YYYY-MM) complete, or not complete (step 8, D68). */
  onCloseMonth: (month: string) => void
  onReopenMonth: (month: string) => void
}

const ALL = 'all'
const monthOf = (date: string) => date.slice(0, 7)

export function Tracking({
  budget,
  years,
  today,
  view,
  skipped = [],
  edits,
  offered = null,
  onOfferedDone,
  onOpenExportsFolder,
}: {
  budget: BudgetFile
  years: Years
  today: string
  view: View
  /** The words passed over on the "New rule?" card (normalWords). */
  skipped?: string[]
  edits: TrackingEdits
  /** A file from the ING exports folder to preview (step 18): the banner's Import. */
  offered?: OfferedExport | null
  onOfferedDone?: (outcome: ExportOutcome) => void
  onOpenExportsFolder?: () => void
}) {
  const start = budget.settings.trackingStart
  const kept = allTransactions(years)
  const shown = shownTransactions(years, start)

  // The months there are: from tracking start's to this one (or the latest transaction's).
  const first = monthOf(start)
  const last = [monthOf(today), first, ...shown.slice(-1).map((t) => monthOf(t.date))].sort().at(-1)!
  const [chosenMonth, setMonth] = useState(() => monthOf(today))
  const month = chosenMonth < first ? first : chosenMonth > last ? last : chosenMonth

  // The accounts in this view; one chosen, or all of them.
  const accounts = budget.accounts.filter((a) => view === 'household' || a.owner === SHARED || a.owner === view.person)
  const [chosenAccount, setAccount] = useState(ALL)
  const account = accounts.some((a) => a.id === chosenAccount) ? chosenAccount : ALL
  const inView = shown.filter((t) => (account === ALL ? accounts.some((a) => a.id === t.account) : t.account === account))

  const [text, setText] = useState('')
  const searching = text.trim() !== ''
  const list = searching ? search(inView, text) : inMonth(inView, month)

  type Editing = { t: Transaction | null }
  const [editing, setEditing] = useState<Editing | null>(null)
  const [done, setDone] = useState<string | null>(null)
  // What the "New rule?" card last made, said just under it.
  const [made, setMade] = useState<string | null>(null)
  const [undoing, setUndoing] = useState(false)
  const latest = latestImport(years)

  const canType = budget.accounts.length > 0 && today >= start
  const accountName = account === ALL ? (accounts.length === 1 ? accounts[0].name : 'All accounts') : budget.accounts.find((a) => a.id === account)!.name
  const moneyIn = list.filter((t) => t.cents > 0).reduce((s, t) => s + t.cents, 0)
  const moneyOut = list.filter((t) => t.cents < 0).reduce((s, t) => s + t.cents, 0)

  const close = () => setEditing(null)
  const say = (message: string) => setDone(message)

  // The rule offered: from the newest Not sorted one shown whose words weren't skipped (D61).
  const offerFrom = list.find((t) => t.kind === 'unsorted' && !skipped.includes(normalWords(offeredWords(t.description))))

  return (
    <div className="cards">
      <div className="page-tools wide-row">
        <p className="sub">
          {accounts.length === 0 ? 'No accounts yet' : accountName} · {monthName(month)}
        </p>
        <div className="buttons">
          <button type="button" className="btn outline" onClick={() => setEditing({ t: null })} disabled={!canType}>
            Add a transaction
          </button>
          <ImportIng
            accounts={budget.accounts}
            existing={kept}
            budget={budget}
            trackingStart={start}
            onAddAccount={edits.onAddAccount}
            onImport={edits.onImport}
            onDone={(message, newest) => {
              setText('')
              if (newest && newest >= start) setMonth(monthOf(newest))
              say(message)
            }}
            offered={offered}
            onOfferedDone={onOfferedDone}
            onOpenExportsFolder={onOpenExportsFolder}
          />
        </div>
      </div>

      {budget.accounts.length === 0 ? (
        <section className="card wide-row" aria-labelledby="no-accounts">
          <h2 id="no-accounts">No accounts yet</h2>
          <p className="sub">
            Every transaction belongs to an account. Import ING CSV adds ING Orange Everyday as it brings in the export; other accounts are added in Settings
            › Accounts.
          </p>
          <div className="buttons">
            <button type="button" className="btn outline" onClick={edits.onGoToSettings}>
              Go to Settings
            </button>
          </div>
        </section>
      ) : (
        today < start && (
          <p className="note wide-row" role="note">
            Tracking starts {showDate(start)}: transactions from then on can be typed in, and an import skips anything earlier. Tracking starts is in Settings ›
            Plans and money order.
          </p>
        )
      )}

      <div className="page-tools wide-row">
        <div className="month-nav" role="group" aria-label="Month">
          <button type="button" className="btn outline icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} disabled={searching || month <= first}>
            <Arrow back />
          </button>
          <span className="month-name">{monthName(month)}</span>
          <button type="button" className="btn outline icon" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))} disabled={searching || month >= last}>
            <Arrow />
          </button>
        </div>
        {accounts.length > 1 && (
          <Switch label="Account" choices={[{ value: ALL, label: 'All accounts' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]} value={account} onChange={setAccount} soft />
        )}
      </div>

      {offerFrom && (
        <NewRule key={offerFrom.id} t={offerFrom} budget={budget} years={years} onMake={edits.onMakeRule} onSkip={edits.onSkip} onMade={setMade} />
      )}
      {made && (
        <p className="sub wide-row" role="status">
          {made}
        </p>
      )}

      <section className="card wide-row" aria-labelledby="transactions">
        <div className="card-head">
          <h2 id="transactions">Transactions</h2>
          <div className="search">
            <label className="visually-hidden" htmlFor="tx-search">
              Search descriptions
            </label>
            <input id="tx-search" className="input" type="search" placeholder="Search descriptions" value={text} onChange={(e) => setText(e.target.value)} />
            {searching && (
              <button type="button" className="btn outline" onClick={() => setText('')}>
                Clear
              </button>
            )}
          </div>
        </div>
        {searching && (
          <p className="sub" role="status">
            {list.length === 0 ? 'Nothing found' : `${list.length} found`} in every month{account === ALL ? '' : ` of ${accountName}`}.
          </p>
        )}
        <div className="table-scroll">
          <table className="table plain">
            <thead>
              <tr>
                <th scope="col" className="left">
                  Date
                </th>
                <th scope="col" className="left">
                  Description
                </th>
                <th scope="col" className="left">
                  Sorted as
                </th>
                <th scope="col" className="right">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => setEditing({ t })}>
                  <td className="left muted">{searching ? showDate(t.date) : dayMonth(t.date)}</td>
                  <td className="left description">
                    <RowButton label={t.description} onOpen={() => setEditing({ t })} plain />
                  </td>
                  <td className="left">
                    <WhatChip t={t} budget={budget} />
                  </td>
                  <td className={`right${t.kind === 'not-spending' ? ' muted' : t.cents > 0 ? ' money-in' : ''}`}>{centsText(t.cents)}</td>
                </tr>
              ))}
              {list.length === 0 && !searching && (
                <tr>
                  <td colSpan={4} className="left muted">
                    Nothing in {monthName(month)}
                    {account === ALL ? '' : ` for ${accountName}`}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!searching && list.length > 0 && (
          <p className="sub">
            {list.length} {list.length === 1 ? 'transaction' : 'transactions'} · in {centsText(moneyIn)} · out {centsText(moneyOut)}
          </p>
        )}
        {done && (
          <p className="sub" role="status">
            {done}
          </p>
        )}
        {latest && (
          <div className="row last-import">
            <span className="sub">
              Last import: {latest.count} added into {budget.accounts.find((a) => a.id === latest.account)?.name ?? 'an account no longer there'} on{' '}
              {showDate(localDate(new Date(latest.at)))}.
            </span>
            <button type="button" className="btn outline" onClick={() => setUndoing(true)}>
              Undo this import
            </button>
          </div>
        )}
        <p className="sub">Transfers, fees and rebates are shown but never counted as spending.</p>
      </section>

      {!searching && budget.accounts.length > 0 && (
        <BudgetVsActual
          budget={budget}
          list={shown}
          month={month}
          today={today}
          view={view}
          oneAccount={account === ALL ? null : accountName}
          onClose={edits.onCloseMonth}
          onReopen={edits.onReopenMonth}
        />
      )}

      {editing && (
        <TransactionDialog
          key={editing.t?.id ?? 'new'}
          transaction={editing.t}
          budget={budget}
          account={account === ALL ? (accounts[0] ?? budget.accounts[0]).id : account}
          trackingStart={start}
          today={today}
          onSave={(fields) => {
            if (editing.t) edits.onChange(editing.t.id, fields)
            else {
              edits.onAdd(fields)
              if (fields.date >= start) setMonth(monthOf(fields.date))
            }
            close()
          }}
          onWhat={(what) => {
            if (editing.t) edits.onWhat(editing.t.id, what)
            close()
          }}
          onRemove={() => {
            if (editing.t) edits.onRemove(editing.t.id)
            close()
          }}
          onClose={close}
          wouldSort={(draft) => wouldSort(years, draft, budget.rules)}
          onMakeRule={edits.onMakeRule}
        />
      )}
      {undoing && latest && (
        <Dialog
          title="Undo this import"
          onClose={() => setUndoing(false)}
          foot={
            <>
              <span />
              <div className="buttons">
                <button type="button" className="btn outline" onClick={() => setUndoing(false)}>
                  Keep it
                </button>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    edits.onUndoImport(latest.at)
                    setUndoing(false)
                    say(`Undid the import of ${showDate(localDate(new Date(latest.at)))}: ${latest.count} taken out.`)
                  }}
                >
                  Undo import
                </button>
              </div>
            </>
          }
        >
          <p>
            The {latest.count} {latest.count === 1 ? 'transaction' : 'transactions'} imported on {showDate(localDate(new Date(latest.at)))} are taken out of
            Tracking, along with anything you've sorted among them. Importing the same file again brings them back.
          </p>
        </Dialog>
      )}
    </div>
  )
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d={back ? 'M11 4 6 9l5 5' : 'M7 4l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
