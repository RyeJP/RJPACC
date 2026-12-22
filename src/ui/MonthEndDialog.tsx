// Adding or opening a month-end's balances (step 14, D94–D96), a dialog as a
// reserve entry's is: the month, and the NetWorth sheet's six balances, with
// equity and net worth worked out as they're typed. A new one starts from the
// row before it, the loan as scheduled (D96); each box can be typed over or
// cleared. Nothing changes until Save; Cancel, Close and Escape leave it as it
// was; Delete asks first. SettlementDialog is the settlement row's: its own
// three boxes, and where the other three come from.
import { useState } from 'react'
import { equity, netWorth } from '../engine'
import { BALANCE_KEYS, type BalanceKey, type Balances, type SettlementBalances } from '../engine/types'
import { isMonth } from '../data/check'
import type { MonthEndFields, MonthEndProblems } from '../data/networth'
import type { StoredMonthEnd } from '../data/types'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, dollars, parseAmount } from './money'

/** The NetWorth sheet's headings (B4 to G4), as the boxes are labelled. */
export const BALANCE_NAMES: Record<BalanceKey, string> = {
  property: 'Property value',
  loan: 'Loan balance',
  cash: 'Cash',
  etfs: 'ETFs',
  super: 'Super',
  otherDebts: 'Other debts',
}

/** What goes in each box, as the workbook's note says it (NetWorth A2). */
const BALANCE_HINTS: Partial<Record<BalanceKey, string>> = {
  cash: 'Every account, the emergency reserve once. Not the redraw: extra repayments already lower the loan.',
  otherDebts: 'What’s owed besides the home loan: cards, car loans.',
}

export interface MonthEndDialogProps {
  /** The month-end to open, or null to add one. */
  row: StoredMonthEnd | null
  /** A new one's month (D96). */
  month: string
  /** What a new one's boxes start with, for a month (D96). */
  suggest: (month: string) => Balances
  /** For a new one, where its Super comes from (D108), for a month; null if from the row before. */
  superNote?: (month: string) => string | null
  /** The data's own check (monthEndProblems), with the row's ID. */
  problemsOf: (fields: MonthEndFields) => MonthEndProblems
  /** Today, YYYY-MM-DD: no month after this one. */
  today: string
  onSave: (fields: MonthEndFields) => void
  onRemove: () => void
  onClose: () => void
}

/** A box's text: what was typed, or, until then, the figure it starts with. */
type Texts = Partial<Record<BalanceKey, string>>

/** Reads the boxes: their figures, and any that aren't one. */
function readBoxes(keys: readonly BalanceKey[], text: (k: BalanceKey) => string) {
  const values = {} as Record<BalanceKey, number | null>
  const problems: Partial<Record<BalanceKey, string>> = {}
  for (const k of keys) {
    const read = parseAmount(text(k))
    values[k] = read.ok ? read.value : null
    if (!read.ok) problems[k] = read.problem
  }
  return { values, problems }
}

export function MonthEndDialog({ row, month: suggestedMonth, suggest, superNote, problemsOf, today, onSave, onRemove, onClose }: MonthEndDialogProps) {
  const [month, setMonth] = useState(row?.month ?? suggestedMonth)
  // A new row's untouched boxes follow the suggestion for the month chosen; an opened row's start as it is.
  const [texts, setTexts] = useState<Texts>(row ? Object.fromEntries(BALANCE_KEYS.map((k) => [k, amountText(row[k])])) : {})
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // While the month box is blank or half typed, the boxes keep the suggestion for the month first offered.
  const suggested = row ? null : suggest(isMonth(month) ? month : suggestedMonth)
  // A figure the row already holds is shown as it is, so it's saved unchanged (balanceProblem).
  const text = (k: BalanceKey) => texts[k] ?? amountText(suggested ? suggested[k] : null)
  const { values, problems: typing } = readBoxes(BALANCE_KEYS, text)
  const fields: MonthEndFields = { month, ...values }
  // An amount typed as the row already had it keeps the row's figure exactly (it may be finer than cents).
  for (const k of BALANCE_KEYS) if (row && texts[k] === amountText(row[k])) fields[k] = row[k]
  const problems: MonthEndProblems = { ...problemsOf(fields), ...typing }
  const failing = Object.keys(problems).length > 0
  const e = equity(fields)
  const n = netWorth(fields)
  // Where an untouched Super box's figure comes from (D108), while it shows the suggestion.
  const fromSuper = !row && superNote && texts.super === undefined ? superNote(isMonth(month) ? month : suggestedMonth) : null

  const save = () => {
    setTried(true)
    if (failing) return
    onSave(fields)
  }

  return (
    <Dialog
      title={row ? 'Month-end balances' : 'Add a month-end'}
      onClose={onClose}
      foot={
        confirming ? (
          <div className="confirm" role="alert">
            <p>Delete this month-end? Its balances go, and the chart and table no longer show it.</p>
            <div className="buttons">
              <button type="button" className="btn outline" autoFocus onClick={() => setConfirming(false)}>
                Keep it
              </button>
              <button type="button" className="btn danger" onClick={onRemove}>
                Delete
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="buttons">
              {row && (
                <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
                  Delete month-end
                </button>
              )}
            </div>
            <div className="buttons">
              <button type="button" className="btn outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn main" onClick={save}>
                {row ? 'Save' : 'Add'}
              </button>
            </div>
          </>
        )
      }
    >
      <p className="sub">
        {row
          ? 'What each was worth, or owed, at the end of the month.'
          : 'What each was worth, or owed, at the end of the month. The boxes start from the row before; the loan, once settled, as scheduled at the month’s end. Type in your bank’s and fund’s figures.'}
      </p>
      <div className="form" onKeyDown={enterSaves(save)}>
        <div className="field wide">
          <label className="label" htmlFor="month-end-month">
            Month
          </label>
          <input
            id="month-end-month"
            className="input"
            type="month"
            max={today.slice(0, 7)}
            value={month}
            aria-invalid={tried && problems.month !== undefined}
            aria-describedby={tried && problems.month ? 'month-end-month-problem' : undefined}
            onChange={(ev) => setMonth(ev.target.value)}
          />
          {tried && problems.month && (
            <span id="month-end-month-problem" className="problem">
              {problems.month}.
            </span>
          )}
        </div>
        {BALANCE_KEYS.map((k) => (
          <TextField
            key={k}
            id={`month-end-${k}`}
            label={BALANCE_NAMES[k]}
            value={text(k)}
            onChange={(v) => setTexts((t) => ({ ...t, [k]: v }))}
            problem={tried ? (problems[k] ?? null) : null}
            numeric
          />
        ))}
        {fromSuper && <p className="sub wide">{fromSuper}</p>}
        {BALANCE_KEYS.filter((k) => BALANCE_HINTS[k]).map((k) => (
          <p key={k} className="sub wide">
            {BALANCE_NAMES[k]}: {BALANCE_HINTS[k]}
          </p>
        ))}
        <Worked equity={e} netWorth={n} balances={fields} />
        {tried && problems.row && <p className="problem wide">{problems.row}.</p>}
      </div>
    </Dialog>
  )
}

/** Equity and net worth from the boxes as they are, or what each still needs. */
function Worked({ equity: e, netWorth: n, balances }: { equity: number | null; netWorth: number | null; balances: Balances }) {
  const missing = BALANCE_KEYS.filter((k) => balances[k] === null).map((k) => BALANCE_NAMES[k].toLowerCase())
  return (
    <dl className="breakdown wide" aria-live="polite">
      <div>
        <dt>Equity</dt>
        <dd>{e === null ? 'needs property value and loan balance' : dollars(e)}</dd>
      </div>
      <div>
        <dt>Net worth</dt>
        <dd>{n === null ? `needs ${listWords(missing)}` : <b>{dollars(n)}</b>}</dd>
      </div>
    </dl>
  )
}

/** "cash", "cash and super", "cash, ETFs and super". */
export function listWords(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
}

export interface SettlementDialogProps {
  /** The row's own boxes as they are. */
  own: SettlementBalances
  /** The rest of the row, from the purchase and the loan in use. */
  from: { property: number | null; loan: number; cash: number }
  /** Whether settlement has happened: the figures are the settlement's, not the estimates. */
  settled: boolean
  problemsOf: (s: SettlementBalances) => Partial<Record<keyof SettlementBalances, string>>
  onSave: (s: SettlementBalances) => void
  onClose: () => void
  /** Where the other three are changed. */
  onGoToPurchase: () => void
  onGoToSettings: () => void
}

const OWN = ['etfs', 'super', 'otherDebts'] as const

/** The settlement row (NetWorth row 5): its own ETFs, super and other debts; property, loan and cash from where they're kept. */
export function SettlementDialog({ own, from, settled, problemsOf, onSave, onClose, onGoToPurchase, onGoToSettings }: SettlementDialogProps) {
  const [texts, setTexts] = useState<Texts>(Object.fromEntries(OWN.map((k) => [k, amountText(own[k])])))
  const [tried, setTried] = useState(false)
  const { values, problems: typing } = readBoxes(OWN, (k) => texts[k] ?? '')
  const s: SettlementBalances = { etfs: values.etfs, super: values.super, otherDebts: values.otherDebts }
  for (const k of OWN) if (texts[k] === amountText(own[k])) s[k] = own[k]
  const problems = { ...problemsOf(s), ...typing }
  const balances: Balances = { property: from.property, loan: from.loan, cash: from.cash, ...s }

  const save = () => {
    setTried(true)
    if (Object.keys(problems).length > 0) return
    onSave(s)
  }

  return (
    <Dialog
      title="At settlement"
      onClose={onClose}
      foot={
        <>
          <div className="buttons" />
          <div className="buttons">
            <button type="button" className="btn outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn main" onClick={save}>
              Save
            </button>
          </div>
        </>
      }
    >
      <p className="sub">
        {settled
          ? 'The property value is the purchase price; the loan and cash kept are the settlement’s, as recorded.'
          : 'Until settlement is recorded, the property value, loan and cash kept are the purchase’s estimates.'}
      </p>
      <dl className="breakdown">
        <div>
          <dt>Property value (the purchase price)</dt>
          <dd>{from.property === null ? 'blank' : dollars(from.property)}</dd>
        </div>
        <div>
          <dt>Loan balance</dt>
          <dd>{dollars(from.loan)}</dd>
        </div>
        <div>
          <dt>Cash kept</dt>
          <dd>{dollars(from.cash)}</dd>
        </div>
      </dl>
      <div className="buttons">
        <button type="button" className="btn outline" onClick={settled ? onGoToSettings : onGoToPurchase}>
          {settled ? 'Change the settlement in Settings' : 'Change the estimates in Purchase'}
        </button>
      </div>
      <div className="form" onKeyDown={enterSaves(save)}>
        {OWN.map((k) => (
          <TextField
            key={k}
            id={`settlement-${k}`}
            label={k === 'etfs' ? 'ETFs (opening ETF value)' : BALANCE_NAMES[k]}
            value={texts[k] ?? ''}
            onChange={(v) => setTexts((t) => ({ ...t, [k]: v }))}
            problem={tried ? (problems[k] ?? null) : null}
            numeric
          />
        ))}
        <Worked equity={equity(balances)} netWorth={netWorth(balances)} balances={balances} />
      </div>
    </Dialog>
  )
}
