// "Settlement has happened" (step 11; D18, D78): a dialog as the reserve
// entry's is, asking what actually happened at settlement: the day, the loan's
// balance, the cash kept, the loan's rate and its monthly repayment. It starts
// from the purchase's estimates; until the repayment is typed in, it follows
// the loan and rate, worked out over the purchase's term as the workbook's
// Purchase B11 is, so only the bank's figure needs typing if it differs.
// Settings › Change opens it again on the settlement as recorded. Nothing
// changes until Save; Cancel, Close and Escape leave it as it was.
import { useState } from 'react'
import { percentToRate, rateToPercent, settlementProblem, type SettlementField, type SettlementFields } from '../data/purchase'
import type { StoredPurchase, StoredSettlement } from '../data/types'
import { pmt, type Purchase } from '../engine'
import { Dialog } from './Dialog'
import { enterSaves, TextField } from './LineDialog'
import { amountText, parseAmount, toCents } from './money'

export interface SettlementDialogProps {
  /** The settlement to change, or null to record it. */
  settlement: StoredSettlement | null
  /** The estimates: the rate and term the repayment is worked out with. */
  purchase: StoredPurchase
  /** The estimates' figures: the loan and cash after settlement the dialog starts from. */
  estimate: Purchase
  /** Today, YYYY-MM-DD: settlement isn't after it. */
  today: string
  onSave: (fields: SettlementFields) => void
  onClose: () => void
}

/** To the cent, as a bank's figures are. */
const toCent = (n: number) => Math.round(n * 100) / 100

/**
 * The monthly repayment on a loan at a yearly rate over a term, to the cent,
 * as the workbook works it out (Purchase B11: PMT, or the loan ÷ months at a
 * rate of 0); null without a term from 1 to 30 years.
 */
export function workedRepayment(loan: number, rate: number, termYears: number | null): number | null {
  if (termYears === null || !(termYears >= 1 && termYears <= 30)) return null
  return toCent(rate === 0 ? loan / termYears / 12 : pmt(rate / 12, termYears * 12, loan))
}

export function SettlementDialog({ settlement, purchase, estimate, today, onSave, onClose }: SettlementDialogProps) {
  const startRate = settlement?.rate ?? purchase.rate
  const startRateText = startRate === null ? '' : amountText(rateToPercent(startRate))
  const [date, setDate] = useState(settlement?.date ?? today)
  const [loan, setLoan] = useState(amountText(settlement?.loan ?? toCent(estimate.loan)))
  const [cash, setCash] = useState(amountText(settlement?.cashKept ?? toCent(Math.max(0, estimate.cashAfterSettlement))))
  const [rate, setRate] = useState(startRateText)
  // A recorded settlement's repayment is the bank's: it doesn't follow the loan and rate until changed.
  const [repayment, setRepayment] = useState(settlement ? amountText(settlement.repayment) : null)
  const [tried, setTried] = useState(false)

  const loanRead = parseAmount(loan)
  const cashRead = parseAmount(cash)
  const rateRead = parseAmount(rate.replace(/%\s*$/, ''))
  const loanValue = loanRead.ok ? loanRead.value : null
  // The rate as it started, unless it's typed over: one shown to 15 digits needn't come back as the same number.
  const rateValue = rate === startRateText && startRate !== null ? startRate : rateRead.ok && rateRead.value !== null ? percentToRate(rateRead.value) : null
  const worked = loanValue !== null && rateValue !== null ? workedRepayment(loanValue, rateValue, purchase.termYears) : null
  // Until typed in, the repayment is the worked-out one.
  const repaymentText = repayment ?? (worked === null ? '' : amountText(worked))
  const repaymentRead = parseAmount(repaymentText)

  const amountProblem = (r: ReturnType<typeof parseAmount>, what: string): string | null =>
    !r.ok ? r.problem : r.value === null ? `${what} is needed` : toCents(r.value) === null ? 'Dollars and cents: at most two decimals' : null
  const own: Partial<Record<SettlementField, string | null>> = {
    loan: amountProblem(loanRead, 'The loan balance'),
    cashKept: amountProblem(cashRead, 'The cash kept'),
    rate: !rateRead.ok || rateRead.value === null ? 'The rate, as a percentage like 5.89' : null,
    repayment: amountProblem(repaymentRead, 'The monthly repayment'),
  }
  const fields: SettlementFields = {
    date,
    loan: loanValue ?? 0,
    cashKept: cashRead.ok ? (cashRead.value ?? 0) : 0,
    rate: rateValue ?? 0,
    repayment: repaymentRead.ok ? (repaymentRead.value ?? 0) : 0,
  }
  // The box's own problem first, then the data's check (settlementProblem), shown by the box it's about.
  const ownFirst = (Object.entries(own) as [SettlementField, string | null][]).find(([, p]) => p !== null)
  const problem = ownFirst ? { field: ownFirst[0], problem: ownFirst[1]! } : settlementProblem(fields, today)
  const problemFor = (field: SettlementField) => (tried && problem?.field === field ? problem.problem : null)

  const save = () => {
    setTried(true)
    if (problem) return
    onSave(fields)
  }

  return (
    <Dialog
      title={settlement ? 'Settlement' : 'Settlement has happened'}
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
        {settlement
          ? "What actually happened at settlement. RJPACC counts with these for the loan, its repayment and the emergency reserve's opening balance."
          : "What actually happened, from the settlement statement and the bank's loan letter. From now on RJPACC counts with these, not the Purchase page's estimates, for the loan, its repayment and the emergency reserve's opening balance, and the Purchase page leaves the menu (Settings can show it again)."}
      </p>
      <div className="form" onKeyDown={enterSaves(save)}>
        <div className="field">
          <label className="label" htmlFor="settlement-date">
            Settlement date
          </label>
          <input
            id="settlement-date"
            className="input"
            type="date"
            max={today}
            value={date}
            aria-invalid={problemFor('date') !== null}
            aria-describedby={problemFor('date') ? 'settlement-date-problem' : undefined}
            onChange={(e) => setDate(e.target.value)}
          />
          {problemFor('date') && (
            <span id="settlement-date-problem" className="problem">
              {problemFor('date')}.
            </span>
          )}
        </div>
        <TextField id="settlement-loan" label="Loan balance at settlement" value={loan} onChange={setLoan} problem={problemFor('loan')} numeric />
        <TextField id="settlement-cash" label="Cash kept" value={cash} onChange={setCash} problem={problemFor('cashKept')} numeric />
        <TextField id="settlement-rate" label="Interest rate, %" value={rate} onChange={setRate} problem={problemFor('rate')} numeric />
        <TextField id="settlement-repayment" label="Monthly repayment" value={repaymentText} onChange={setRepayment} problem={problemFor('repayment')} numeric />
        <p className="sub wide" id="settlement-repayment-note">
          {repayment === null
            ? worked === null
              ? 'Type the monthly repayment from the bank’s loan letter.'
              : `Worked out from the loan and rate over ${purchase.termYears} years, as the Purchase page does. If the bank's figure differs, type it in.`
            : worked !== null && repaymentText !== amountText(worked)
              ? `As typed. Worked out from the loan and rate over ${purchase.termYears} years, it would be ${amountText(worked)}.`
              : 'As typed.'}
        </p>
        <p className="sub wide">The cash kept is the emergency reserve's opening balance: the ledger on Money order starts from it.</p>
      </div>
    </Dialog>
  )
}
