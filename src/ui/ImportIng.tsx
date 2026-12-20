// Importing an ING CSV export (step 6; design §4; D5, D12, D28, D31): the
// button on Tracking, and the preview before anything is added, as the
// canvas's Import ING CSV board draws it (the file, Into account, three counts,
// the first rows, then Cancel and Add).
//
// The file is chosen with the window's own file chooser and read here, in the
// screens, as the workbook is (D51): the Rust side never opens a path the
// screens name.
import { useMemo, useRef, useState } from 'react'
import { planImport, readIngExport, type IngRead } from '../data/ing-csv'
import type { Account, Transaction } from '../data/types'
import { dayMonth, showDate } from './dates'
import { Dialog } from './Dialog'
import { centsText } from './money'
import { KIND_NAMES } from './words'

export interface ImportIngProps {
  accounts: Account[]
  /** Every transaction kept, shown or not: what's already imported is recognised against them. */
  existing: Transaction[]
  trackingStart: string
  /** Adds the first imported account, ING Orange Everyday (D12). */
  onAddAccount: () => void
  /** Adds the new transactions; resolves to whether they're saved (if not, the message at the top says so). */
  onImport: (added: Transaction[]) => Promise<boolean>
  /** Says what was added, under the table; `newest` is the latest date added, so Tracking can show its month. */
  onDone: (message: string, newest: string | null) => void
}

/** The file chosen, read; `n` counts the files chosen, so each gets a dialog of its own. */
type Shown = { name: string; read: IngRead; n: number }

export function ImportIng({ accounts, existing, trackingStart, onAddAccount, onImport, onDone }: ImportIngProps) {
  const input = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState<Shown | null>(null)
  const count = useRef(0)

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
      setShown({ name: file.name, read: { ok: false, problem: `RJPACC couldn't read this file (${String(e instanceof Error ? e.message : e)})` }, n: ++count.current })
      return
    }
    setShown({ name: file.name, read: readIngExport(text), n: ++count.current })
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
          trackingStart={trackingStart}
          onAddAccount={onAddAccount}
          onImport={onImport}
          onDone={(message, newest) => {
            setShown(null)
            onDone(message, newest)
          }}
          onChooseAgain={choose}
          onClose={() => setShown(null)}
        />
      )}
    </>
  )
}

function ImportDialog({
  shown,
  accounts,
  existing,
  trackingStart,
  onAddAccount,
  onImport,
  onDone,
  onChooseAgain,
  onClose,
}: {
  shown: Shown
  accounts: Account[]
  existing: Transaction[]
  trackingStart: string
  onAddAccount: () => void
  onImport: (added: Transaction[]) => Promise<boolean>
  onDone: (message: string, newest: string | null) => void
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

  const add = async () => {
    if (!plan || !account || n === 0) return
    setBusy(true)
    setFailed(null)
    try {
      const saved = await onImport(plan.toAdd)
      const what = `Added ${n} ${n === 1 ? 'transaction' : 'transactions'} from ${name} into ${account.name}`
      onDone(saved ? `${what}.` : `${what}, but they're not saved yet: see the message at the top.`, plan.toAdd.at(-1)?.date ?? null)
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
          <p className="sub">{!plan ? 'Nothing has changed.' : n === 0 ? 'Everything in this file is in RJPACC already.' : 'Nothing is added until you press Add.'}</p>
          <div className="buttons">
            <button type="button" className="btn outline" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            {!read.ok ? (
              <button type="button" className="btn main" onClick={onChooseAgain}>
                Choose another file
              </button>
            ) : (
              plan && (
                <button type="button" className="btn main" onClick={() => void add()} disabled={busy || n === 0}>
                  {n === 0 ? 'Nothing new to add' : `Add ${n} ${n === 1 ? 'transaction' : 'transactions'}`}
                </button>
              )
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
              <div className="sub">{n === 0 ? 'Everything here is in already' : `${n === 1 ? 'It' : 'All'} will need sorting`}</div>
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
                    {[...plan.toAdd]
                      .reverse()
                      .slice(0, 5)
                      .map((t) => (
                        <tr key={t.id}>
                          <td className="left muted">{dayMonth(t.date)}</td>
                          <td className="left description">{t.description}</td>
                          <td className="left">
                            <span className="chip warn">{KIND_NAMES.unsorted}</span>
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

/** "12", "12 and 40", "12, 40 and 41", or the first few and how many more. */
function listLines(lines: number[]): string {
  const shown = lines.slice(0, 5).map(String)
  if (lines.length > 5) return `${shown.join(', ')} and ${lines.length - 5} more`
  if (shown.length === 1) return shown[0]
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`
}
