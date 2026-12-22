// Importing an ING CSV export (step 6; design §4; D5, D12, D28, D31): the
// button on Tracking, and the preview before anything is added, as the
// canvas's Import ING CSV board draws it (the file, Into account, three counts,
// the first rows, then Cancel and Add).
//
// The file is chosen with the window's own file chooser and read here, in the
// screens, as the workbook is (D51): the Rust side never opens a path the
// screens name.
//
// Since step 7 the preview says how many the sorting rules and the fee pairs
// will sort (D62, D64), and shows the rows as they'll be sorted.
//
// Since step 18 (D123, D124) a file can also come from the ING exports folder
// (C:\RJP_Documents\ING exports), offered by the banner: the same preview,
// and the file is moved into the folder's Imported once its rows are in, or
// when there's nothing new in it ("Move to Imported").
import { useEffect, useMemo, useRef, useState } from 'react'
import { planImport, readIngExport, type IngRead } from '../data/ing-csv'
import { sortNew } from '../data/rules'
import { PAIR, type Account, type BudgetFile, type Transaction } from '../data/types'
import { dayMonth, showDate } from './dates'
import { Dialog } from './Dialog'
import { centsText } from './money'
import { WhatChip } from './WhatChip'

export interface ImportIngProps {
  accounts: Account[]
  /** Every transaction kept, shown or not: what's already imported is recognised against them. */
  existing: Transaction[]
  /** The budget: its sorting rules sort the new rows, and the chips name its lines. */
  budget: BudgetFile
  trackingStart: string
  /** Adds the first imported account, ING Orange Everyday (D12). */
  onAddAccount: () => void
  /** Adds the new transactions; resolves to whether they're saved (if not, the message at the top says so). */
  onImport: (added: Transaction[]) => Promise<boolean>
  /** Says what was added, under the table; `newest` is the latest date added, so Tracking can show its month. */
  onDone: (message: string, newest: string | null) => void
  /** A file from the ING exports folder to preview (step 18); a new `n` opens it again. */
  offered?: OfferedExport | null
  /** The offered file is done with (ExportOutcome). */
  onOfferedDone?: (outcome: ExportOutcome) => void
  /** Opens the ING exports folder, for a file there that isn't an export. */
  onOpenExportsFolder?: () => void
}

/**
 * What became of a file offered from the folder: its rows imported and saved;
 * nothing new in it ("Move to Imported"); not an ING export (closed with the
 * problem showing); or the preview closed, or its rows not saved, so it stays.
 */
export type ExportOutcome = 'imported' | 'nothing-new' | 'unreadable' | 'closed'

/** A file from the ING exports folder: its name and text; `n` tells one offer from the next. */
export interface OfferedExport {
  name: string
  text: string
  n: number
}

/** The file chosen, read; `n` counts the files chosen, so each gets a dialog of its own. */
type Shown = { name: string; read: IngRead; n: number; fromFolder: boolean }

export function ImportIng({ accounts, existing, budget, trackingStart, onAddAccount, onImport, onDone, offered = null, onOfferedDone, onOpenExportsFolder }: ImportIngProps) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<Shown | null>(null)
  const count = useRef(0)

  // A file offered from the folder opens its preview.
  const offeredN = offered?.n
  useEffect(() => {
    if (offered) setShown({ name: offered.name, read: readIngExport(offered.text), n: ++count.current, fromFolder: true })
    // Only a new offer (its `n`) opens it again, not each draw.
  }, [offeredN])
  const finish = (outcome: ExportOutcome) => {
    if (shown?.fromFolder) onOfferedDone?.(outcome === 'closed' && !shown.read.ok ? 'unreadable' : outcome)
    setShown(null)
  }

  const choose = () => {
    if (!input.current) return
    input.current.value = ''
    input.current.click()
  }
  const chosen = async (file: File | undefined) => {
    if (!file) return
    let text: string
    try {
      text = await file.text()
    } catch (e) {
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${String(e instanceof Error ? e.message : e)})` }, n: ++count.current, fromFolder: false })
      return
    }
    setShown({ name: file.name, read: readIngExport(text), n: ++count.current, fromFolder: false })
  }

  return (
    <>
      <button type="button" className="btn main" onClick={choose}>
        Import ING CSV
      </button>
      <input
        ref={input}
        type="file"
        accept=".csv"
        hidden
        aria-label="ING export file"
        data-testid="ing-file"
        onChange={(e) => void chosen(e.target.files?.[0])}
      />
      {shown && (
        <ImportDialog
          // A new dialog for each file chosen, so nothing from the last one stays.
          key={shown.n}
          shown={shown}
          accounts={accounts.filter((a) => a.imported)}
          existing={existing}
          budget={budget}
          trackingStart={trackingStart}
          onAddAccount={onAddAccount}
          onImport={onImport}
          onDone={(message, newest, saved) => {
            // Rows not saved yet stay in memory only: the file stays in the folder, to be offered again.
            finish(saved ? 'imported' : 'closed')
            onDone(message, newest)
          }}
          onChooseAgain={choose}
          onNothingNew={() => finish('nothing-new')}
          onOpenFolder={onOpenExportsFolder}
          onClose={() => finish('closed')}
        />
      )}
    </>
  )
}

function ImportDialog({
  shown,
  accounts,
  existing,
  budget,
  trackingStart,
  onAddAccount,
  onImport,
  onDone,
  onChooseAgain,
  onNothingNew,
  onOpenFolder,
  onClose,
}: {
  onNothingNew: () => void
  onOpenFolder?: () => void
  shown: Shown
  accounts: Account[]
  existing: Transaction[]
  budget: BudgetFile
  trackingStart: string
  onAddAccount: () => void
  onImport: (added: Transaction[]) => Promise<boolean>
  onDone: (message: string, newest: string | null, saved: boolean) => void
  onChooseAgain: () => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  // The import's time: every row it adds carries it, which is what undoing it uses (D58).
  const [now] = useState(() => new Date().toISOString())
  // What was kept when the file was chosen: adding changes it, and the preview shouldn't change under the Add button.
  const [kept] = useState(existing)
  const account = accounts.find((a) => a.id === chosen) ?? accounts[0] ?? null
  const { read, name } = shown

  const plan = useMemo(
    () => (read.ok && account ? planImport(read.rows, account.id, kept, trackingStart, now) : null),
    [read, account, kept, trackingStart, now],
  )
  const n = plan?.toAdd.length ?? 0
  // The rows as they'll be sorted (App sorts them as it adds them, by the same rules and pairs).
  const sorted = useMemo(() => (plan ? sortNew(kept, plan.toAdd, budget.rules) : []), [plan, kept, budget.rules])
  const paired = sorted.filter((t) => t.sortedBy === PAIR).length
  const byRules = sorted.filter((t) => t.sortedBy !== null && t.sortedBy !== PAIR).length
  const unsorted = n - paired - byRules

  const add = async () => {
    if (!plan || !account || n === 0) return
    setBusy(true)
    setFailed(null)
    try {
      const saved = await onImport(plan.toAdd)
      const what = `Added ${n} ${n === 1 ? 'transaction' : 'transactions'} from ${name} into ${account.name}`
      onDone(saved ? `${what}.` : `${what}, but they're not saved yet: see the message at the top.`, plan.toAdd.at(-1)?.date ?? null, saved)
    } catch (e) {
      setFailed(`Nothing was added: ${String(e instanceof Error ? e.message : e)}.`)
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Import ING CSV"
      onClose={() => !busy && onClose()}
      wide
      foot={
        <>
          <p className="sub">
            {!plan
              ? shown.fromFolder && !read.ok
                ? 'Nothing has changed; the file stays in the ING exports folder.'
                : 'Nothing has changed.'
              : n === 0
                ? 'Everything in this file is in RJPACC already.'
                : 'Nothing is added until you press Add.'}
          </p>
          <div className="buttons">
            <button type="button" className="btn outline" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            {!read.ok ? (
              shown.fromFolder ? (
                onOpenFolder && (
                  <button type="button" className="btn main" onClick={onOpenFolder}>
                    Open folder
                  </button>
                )
              ) : (
                <button type="button" className="btn main" onClick={onChooseAgain}>
                  Choose another file
                </button>
              )
            ) : (
              plan &&
              (shown.fromFolder && n === 0 ? (
                <button type="button" className="btn main" onClick={onNothingNew}>
                  Move to Imported
                </button>
              ) : (
                <button type="button" className="btn main" onClick={() => void add()} disabled={busy || n === 0}>
                  {n === 0 ? 'Nothing new to add' : `Add ${n} ${n === 1 ? 'transaction' : 'transactions'}`}
                </button>
              ))
            )}
          </div>
        </>
      }
    >
      <div className="dialog-row">
        <div className="field grow">
          <span className="label">File</span>
          <span className="file-name">
            {name} {read.ok && <span className="sub">· {read.rows.length} rows</span>}
          </span>
        </div>
        {read.ok && accounts.length > 0 && (
          <div className="field grow">
            <label className="label" htmlFor="import-account">
              Into account
            </label>
            <select id="import-account" className="input" value={account?.id} onChange={(e) => setChosen(e.target.value)} disabled={busy}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!read.ok && (
        <p className="problem" role="alert">
          {read.problem}.
        </p>
      )}

      {read.ok && accounts.length === 0 && (
        <div className="dialog-section">
          <p>There's no account to import into yet. ING Orange Everyday can be added now (Shared, Everyday, imported from ING's CSV); change it in Settings › Accounts.</p>
          <div className="buttons">
            <button type="button" className="btn main" onClick={onAddAccount}>
              Add ING Orange Everyday
            </button>
          </div>
        </div>
      )}

      {plan && (
        <>
          <div className="tiles">
            <div className="tile main">
              <div className="tile-figure">{n}</div>
              <div className="tile-what">to add</div>
              <div className="sub">{n === 0 ? 'Everything here is in already' : sortingWords(n, byRules, paired, unsorted)}</div>
            </div>
            <div className="tile">
              <div className="tile-figure">{plan.already}</div>
              <div className="tile-what">already imported</div>
              <div className="sub">Skipped, so nothing counts twice</div>
            </div>
            <div className="tile">
              <div className="tile-figure">{plan.beforeStart}</div>
              <div className="tile-what">before {showDate(trackingStart)}</div>
              <div className="sub">Skipped: before tracking starts</div>
            </div>
          </div>
          {plan.breaks.length > 0 && (
            <p className="note" role="note">
              The balances don't follow on at {plan.breaks.length === 1 ? 'line' : 'lines'} {listLines(plan.breaks)} of the file: a row may be missing from the
              export, or the bank listed a day's rows in another order. Worth comparing with online banking.
            </p>
          )}
          {n > 0 && (
            <div>
              <div className="sub table-caption">{n <= 5 ? `The ${n} to add` : `The latest 5 of the ${n}`}</div>
              <div className="table-box">
                <table className="table">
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
                    {[...sorted]
                      .reverse()
                      .slice(0, 5)
                      .map((t) => (
                        <tr key={t.id}>
                          <td className="left muted">{dayMonth(t.date)}</td>
                          <td className="left description">{t.description}</td>
                          <td className="left">
                            <WhatChip t={t} budget={budget} />
                          </td>
                          <td className={`right${t.cents > 0 ? ' money-in' : ''}`}>{centsText(t.cents)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
      {failed && (
        <p className="problem" role="alert">
          {failed}
        </p>
      )}
    </Dialog>
  )
}

/** What the new rows will be once added: "All will need sorting", or how many the rules and pairs sort. */
function sortingWords(n: number, byRules: number, paired: number, unsorted: number): string {
  if (unsorted === n) return `${n === 1 ? 'It' : 'All'} will need sorting`
  const parts = [byRules > 0 && `${byRules} sorted by your rules`, paired > 0 && `${paired} ${paired === 1 ? 'is a fee or rebate' : 'are fees and rebates'} paired`].filter(Boolean)
  const done = parts.join(', ')
  return unsorted === 0 ? `${done[0].toUpperCase()}${done.slice(1)}: none left to sort` : `${done[0].toUpperCase()}${done.slice(1)}; ${unsorted} will need sorting`
}

/** "12", "12 and 40", "12, 40 and 41", or the first few and how many more. */
function listLines(lines: number[]): string {
  const shown = lines.slice(0, 5).map(String)
  if (lines.length > 5) return `${shown.join(', ')} and ${lines.length - 5} more`
  if (shown.length === 1) return shown[0]
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`
}
