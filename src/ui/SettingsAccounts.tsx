// Settings › Accounts (step 6; D12, D27, D30), as the canvas's Settings board
// draws it: each account with its owner, kind, and whether its transactions are
// imported from ING's CSV or typed in. Add an account, or click one to change
// it, in a dialog (as a budget line, D53). An account with transactions can't
// be removed: they'd be left belonging to nothing.
import { useState } from 'react'
import { ACCOUNT_KINDS, type Account, type AccountKind, type StoredPerson } from '../data/types'
import { SHARED } from '../engine/types'
import { RowButton } from './Budget'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { ACCOUNT_KIND_NAMES, ownerName } from './words'

/** An account's fields, without its ID and time. */
export type AccountFields = Omit<Account, 'id' | 'changed'>

export interface AccountsProps {
  accounts: Account[]
  people: StoredPerson[]
  /** How many transactions an account has. */
  transactions: (id: string) => number
  onSave: (id: string | null, fields: AccountFields) => void
  onRemove: (id: string) => void
}

export function AccountsCard({ accounts, people, transactions, onSave, onRemove }: AccountsProps) {
  const [editing, setEditing] = useState<{ account: Account | null } | null>(null)
  const close = () => setEditing(null)
  return (
    <section className="card wide-row" aria-labelledby="accounts">
      <div className="card-head">
        <h2 id="accounts">Accounts</h2>
        <button type="button" className="btn outline" onClick={() => setEditing({ account: null })}>
          Add an account
        </button>
      </div>
      <div className="table-scroll">
        <table className="table plain">
          <thead>
            <tr>
              <th scope="col" className="left">
                Account
              </th>
              <th scope="col" className="left">
                Owner
              </th>
              <th scope="col" className="left">
                Kind
              </th>
              <th scope="col" className="left">
                Transactions
              </th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id} className="clickable" onClick={() => setEditing({ account: a })}>
                <th scope="row" className="left">
                  <RowButton label={a.name} onOpen={() => setEditing({ account: a })} />
                </th>
                <td className="left">{ownerName(a.owner, people)}</td>
                <td className="left">{ACCOUNT_KIND_NAMES[a.kind]}</td>
                <td className="left">{a.imported ? <span className="chip good">Imported from CSV</span> : 'Typed in'}</td>
              </tr>
            ))}
            {accounts.length === 0 && (
              <tr>
                <td colSpan={4} className="left muted">
                  No accounts yet. Tracking › Import ING CSV adds ING Orange Everyday as it imports.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editing && (
        <AccountDialog
          key={editing.account?.id ?? 'new'}
          account={editing.account}
          people={people}
          takenNames={accounts.filter((a) => a.id !== editing.account?.id).map((a) => a.name)}
          transactions={editing.account ? transactions(editing.account.id) : 0}
          onSave={(fields) => {
            onSave(editing.account?.id ?? null, fields)
            close()
          }}
          onRemove={() => {
            if (editing.account) onRemove(editing.account.id)
            close()
          }}
          onClose={close}
        />
      )}
    </section>
  )
}

function AccountDialog({
  account,
  people,
  takenNames,
  transactions,
  onSave,
  onRemove,
  onClose,
}: {
  account: Account | null
  people: StoredPerson[]
  takenNames: string[]
  transactions: number
  onSave: (fields: AccountFields) => void
  onRemove: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(account?.name ?? '')
  const [owner, setOwner] = useState(account?.owner ?? SHARED)
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'everyday')
  const [imported, setImported] = useState(account?.imported ?? false)
  const [tried, setTried] = useState(false)
  const [removing, setRemoving] = useState(false)

  const nameProblem =
    name.trim() === ''
      ? 'A name is needed'
      : takenNames.some((n) => n.trim().toLowerCase() === name.trim().toLowerCase())
        ? `There's already an account called ${name.trim()}`
        : null
  const save = () => {
    setTried(true)
    if (!nameProblem) onSave({ name: name.trim(), owner, kind, imported })
  }
  const owners = [SHARED, ...people.map((p) => p.id)]

  return (
    <Dialog
      title={account ? `Edit ${account.name}` : 'Add an account'}
      onClose={onClose}
      foot={
        removing ? (
          transactions > 0 ? (
            <div className="confirm" role="alert">
              <p>
                {account?.name} has {transactions} {transactions === 1 ? 'transaction' : 'transactions'}, so it can't be removed: they'd belong to nothing.
              </p>
              <div className="buttons">
                <button type="button" className="btn outline" autoFocus onClick={() => setRemoving(false)}>
                  OK
                </button>
              </div>
            </div>
          ) : (
            <div className="confirm" role="alert">
              <p>
                Remove <b>{account?.name}</b>? It has no transactions.
              </p>
              <div className="buttons">
                <button type="button" className="btn outline" autoFocus onClick={() => setRemoving(false)}>
                  Keep it
                </button>
                <button type="button" className="btn danger" onClick={onRemove}>
                  Remove
                </button>
              </div>
            </div>
          )
        ) : (
          <>
            <div className="buttons">
              {account && (
                <button type="button" className="btn outline" onClick={() => setRemoving(true)}>
                  Remove account
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {account ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <div className="form" onKeyDown={enterSaves(save)}>
        <TextField id="account-name" label="Name" value={name} onChange={setName} problem={tried ? nameProblem : null} wide />
        <div className="field">
          <label className="label" htmlFor="account-owner">
            Owner
          </label>
          <select id="account-owner" className="input" value={owner} onChange={(e) => setOwner(e.target.value)}>
            {owners.map((o) => (
              <option key={o} value={o}>
                {ownerName(o, people)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="account-kind">
            Kind
          </label>
          <select id="account-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {ACCOUNT_KINDS.map((k) => (
              <option key={k} value={k}>
                {ACCOUNT_KIND_NAMES[k]}
              </option>
            ))}
          </select>
        </div>
        <label className="check wide">
          <input type="checkbox" checked={imported} onChange={(e) => setImported(e.target.checked)} />
          <span>Imported from ING's CSV export (it's offered on Tracking › Import ING CSV)</span>
        </label>
      </div>
    </Dialog>
  )
}

/** The first imported account (D12): Shared, as the Settings board has it; changeable after. */
export const ING_ORANGE: AccountFields = { name: 'ING Orange Everyday', owner: SHARED, kind: 'everyday', imported: true }
