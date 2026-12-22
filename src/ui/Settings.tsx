// Settings: the Look card (the theme), and since step 3 Data and backups (the
// folder, the last backup, the reminder's days; since step 4 importing the
// budget workbook, ImportWorkbook.tsx) and, in the dev copy only,
// the Dev copy card. Since step 5, People and Plans and money order
// (SettingsBudget.tsx). Since step 6, Accounts (SettingsAccounts.tsx) and
// Tracking starts; since step 7, Sorting rules (SettingsRules.tsx); since
// step 11, the settlement and the Purchase page in Data and backups (D79).
import { useEffect, useState } from 'react'
import { backupDue, daysSinceBackup } from '../data/backup'
import type { SettingsChange } from '../data/budget-file'
import { rateToPercent, type SettlementFields } from '../data/purchase'
import type { StoredPurchase, StoredSettings } from '../data/types'
import type { Purchase } from '../engine'
import { daysAgo, showDate } from './dates'
import { ImportRow, type ImportProps } from './ImportWorkbook'
import { money } from './money'
import { SettlementDialog } from './SettlementDialog'
import { AccountsCard, type AccountsProps } from './SettingsAccounts'
import { RulesCard, type RulesProps } from './SettingsRules'
import { PeopleCard, PlansCard, type PeopleProps } from './SettingsBudget'
import { systemIsDark, type Theme } from './theme'

const CHOICES: { theme: Theme; label: string }[] = [
  { theme: 'system', label: 'Match Windows' },
  { theme: 'light', label: 'Light' },
  { theme: 'dark', label: 'Dark' },
]

export interface DataProps {
  folder: string
  /** The saved settings; null when budget.json couldn't be read. */
  settings: StoredSettings | null
  today: string
  onOpenFolder: () => void
  onBackedUp: () => void
  onBackupDays: (days: number) => void
  /** Importing the budget workbook (step 4); null when budget.json couldn't be read. */
  importing: ImportProps | null
  /** The settlement and the Purchase page (step 11); null when budget.json couldn't be read. */
  settlement?: SettlementRowsProps | null
  /** The ING exports folder (step 18, D126): its path, a problem reading or making it, and Open folder. */
  exports?: { folder: string; problem: string | null; onOpen: () => void }
}

export interface DevProps {
  pretend: string | null
  onPretend: (date: string | null) => void
}

/** People and the plans' settings; null when budget.json couldn't be read. */
export interface BudgetSettingsProps {
  people: PeopleProps
  settings: StoredSettings
  /** How many transactions are kept but hidden, being before tracking starts. */
  hidden: number
  onPlans: (change: SettingsChange) => void
  accounts: AccountsProps
  rules: RulesProps
}

export function Settings({
  theme,
  onTheme,
  data,
  budget = null,
  dev,
}: {
  theme: Theme
  onTheme: (t: Theme) => void
  data: DataProps
  budget?: BudgetSettingsProps | null
  dev: DevProps | null
}) {
  const windowsDark = useSystemDark()
  const shown = theme === 'system' ? (windowsDark ? 'dark' : 'light') : theme
  const note =
    theme === 'system'
      ? `Windows is set to ${shown}, so RJPACC is ${shown}.`
      : `RJPACC stays ${shown}, whatever Windows is set to.`

  return (
    <div className="cards">
      <section className="card" aria-labelledby="look">
        <h2 id="look">Look</h2>
        <div role="group" aria-label="Theme" className="switch">
          {CHOICES.map((c) => (
            <button key={c.theme} type="button" className="seg" aria-pressed={theme === c.theme} onClick={() => onTheme(c.theme)}>
              {c.label}
            </button>
          ))}
        </div>
        <p className="sub">{note}</p>
      </section>
      {budget && <PeopleCard {...budget.people} />}
      {budget && <PlansCard settings={budget.settings} hidden={budget.hidden} onChange={budget.onPlans} />}
      {budget && <AccountsCard {...budget.accounts} />}
      {budget && <RulesCard {...budget.rules} />}
      <DataCard {...data} devCopy={dev != null} />
      {dev && <DevCard {...dev} today={data.today} />}
    </div>
  )
}

/**
 * As the canvas's Settings board draws it: a row each, words on the left, the
 * button on the right; then which RJPACC this is: its version, and whether
 * it's the dev copy (D113).
 */
function DataCard({
  folder,
  settings,
  today,
  onOpenFolder,
  onBackedUp,
  onBackupDays,
  importing,
  settlement = null,
  exports,
  devCopy,
}: DataProps & { devCopy: boolean }) {
  return (
    <section className="card" aria-labelledby="data">
      <h2 id="data">Data and backups</h2>
      <div className="rows">
        <div className="row">
          <div className="field">
            <span className="label">Data folder</span>
            <span className="path mono">{folder}</span>
          </div>
          <button type="button" className="btn outline" onClick={onOpenFolder}>
            Open folder
          </button>
        </div>
        {exports && (
          <div className="row">
            <div className="field">
              <span className="label">ING exports folder</span>
              <span className="path mono">{exports.folder}</span>
              {exports.problem ? (
                <span className="problem">RJPACC can't use this folder: {exports.problem}.</span>
              ) : (
                <span className="sub">Save ING's CSV exports here: RJPACC offers each one, and moves it to the Imported folder once its rows are in.</span>
              )}
            </div>
            <button type="button" className="btn outline" onClick={exports.onOpen}>
              Open folder
            </button>
          </div>
        )}
        {settings ? (
          <>
            <div className="row">
              <div className="field">
                <span className="label">Last backup</span>
                <LastBackup s={settings} today={today} />
              </div>
              <button type="button" className="btn main" onClick={onBackedUp}>
                I've backed it up
              </button>
            </div>
            <div className="row">
              <BackupDays days={settings.backupDays} onChange={onBackupDays} />
            </div>
            {settlement && <SettlementRows {...settlement} />}
            {importing && <ImportRow {...importing} />}
          </>
        ) : (
          <div className="row">
            <p className="sub">Backups can't be recorded until budget.json is readable again (see the message at the top).</p>
          </div>
        )}
      </div>
      <p className="sub version">
        RJPACC {__APP_VERSION__}
        {devCopy && ' (dev copy)'}
      </p>
    </section>
  )
}

export interface SettlementRowsProps {
  purchase: StoredPurchase
  /** The estimates' figures, which the dialog starts from. */
  estimate: Purchase
  today: string
  /** Changes the settlement's figures; returns whether it was made. */
  onChange: (fields: SettlementFields) => boolean
  /** "Settlement hasn't happened": back to the estimates. */
  onUndo: () => void
  onShowPage: (show: boolean) => void
  onGoToPurchase: () => void
}

/**
 * The settlement and the Purchase page (step 11, D79), as the canvas's Settings
 * board draws the page's row ("Purchase page · Hidden since settlement · Show
 * it"). Before settlement, a row saying it hasn't happened, with the way to the
 * Purchase page, where it's recorded. After it: what was recorded, with Change
 * and "Settlement hasn't happened" (asking first), and the page shown or hidden.
 */
function SettlementRows({ purchase, estimate, today, onChange, onUndo, onShowPage, onGoToPurchase }: SettlementRowsProps) {
  const [changing, setChanging] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const s = purchase.settlement
  if (!s) {
    return (
      <div className="row">
        <div className="field">
          <span className="label">Settlement</span>
          <span>Not yet: RJPACC counts with the Purchase page's estimates. Record it there once it has happened.</span>
        </div>
        <button type="button" className="btn outline" onClick={onGoToPurchase}>
          Go to Purchase
        </button>
      </div>
    )
  }
  return (
    <>
      <div className="row">
        <div className="field">
          <span className="label">Settlement</span>
          <span>
            {`Settled ${showDate(s.date)} · loan $${money(s.loan)} at ${rateToPercent(s.rate)}%, $${money(s.repayment)} a month · cash kept $${money(s.cashKept)}`}
          </span>
        </div>
        {!confirming && (
          <div className="buttons">
            <button type="button" className="btn outline" onClick={() => setChanging(true)}>
              Change
            </button>
            <button type="button" className="btn outline" onClick={() => setConfirming(true)}>
              Settlement hasn't happened
            </button>
          </div>
        )}
        {confirming && (
          <div className="confirm" role="alert">
            <p>
              Take the settlement away? RJPACC goes back to the Purchase page's estimates for the loan, its repayment and the reserve's opening balance, and the page
              comes back to the menu.
            </p>
            <div className="buttons">
              <button type="button" className="btn outline" autoFocus onClick={() => setConfirming(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  setConfirming(false)
                  onUndo()
                }}
              >
                Take it away
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="row">
        <div className="field">
          <span className="label">Purchase page</span>
          <span>{s.showPage ? 'Shown in the menu, with the estimates' : 'Hidden since settlement'}</span>
        </div>
        <button type="button" className="btn outline" onClick={() => onShowPage(!s.showPage)}>
          {s.showPage ? 'Hide it' : 'Show it'}
        </button>
      </div>
      {changing && (
        <SettlementDialog
          settlement={s}
          purchase={purchase}
          estimate={estimate}
          today={today}
          onSave={(fields) => {
            if (onChange(fields)) setChanging(false)
          }}
          onClose={() => setChanging(false)}
        />
      )}
    </>
  )
}

/** "12 Feb 2027" and a chip with how long ago, warm once the reminder is due. */
function LastBackup({ s, today }: { s: StoredSettings; today: string }) {
  const days = daysSinceBackup(s, today)
  const chip = (
    <span className={`chip${backupDue(s, today) ? ' warn' : ''}`} data-testid="backup-age">
      {daysAgo(days)}
    </span>
  )
  if (s.lastBackup) {
    return (
      <span>
        {showDate(s.lastBackup)} {chip}
      </span>
    )
  }
  return (
    <span>
      Not yet; RJPACC started {showDate(s.firstRun)} {chip}
    </span>
  )
}

/**
 * The reminder's days: a whole number from 1. Saved when you leave the box or
 * press Enter, not on every key (typing 14 would otherwise save 1 first, and
 * bring the reminder up for a moment).
 */
function BackupDays({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  const [text, setText] = useState(String(days))
  useEffect(() => setText(String(days)), [days])
  const value = Number(text)
  const valid = /^\d+$/.test(text.trim()) && value >= 1 && value <= 3650
  const commit = () => {
    if (valid && value !== days) onChange(value)
  }
  return (
    <div className="field">
      <label className="label" htmlFor="backup-days">
        Remind me after, days
      </label>
      <input
        id="backup-days"
        className="input short"
        inputMode="numeric"
        value={text}
        aria-invalid={!valid}
        aria-describedby={valid ? undefined : 'backup-days-problem'}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {!valid && (
        <span id="backup-days-problem" className="problem">
          A whole number of days, from 1 to 3650.
        </span>
      )}
    </div>
  )
}

/** The dev copy only: pretend today is a later date, to try the reminder. */
function DevCard({ pretend, onPretend, today }: DevProps & { today: string }) {
  return (
    <section className="card" aria-labelledby="dev">
      <h2 id="dev">Dev copy</h2>
      <p className="sub">
        Only in the dev copy, never the installed RJPACC: pretend today is another date, to try the backup reminder. A backup confirmed while pretending is
        recorded on the pretend date.
      </p>
      <div className="field">
        <label className="label" htmlFor="pretend">
          Pretend today is
        </label>
        <input id="pretend" className="input" type="date" value={pretend ?? today} onChange={(e) => onPretend(e.target.value || null)} />
      </div>
      <div className="buttons">
        <button type="button" className="btn outline" onClick={() => onPretend(null)} disabled={pretend === null}>
          Back to today
        </button>
      </div>
    </section>
  )
}

/** Windows' own light or dark, kept up to date while the page is open. */
function useSystemDark(): boolean {
  const [dark, setDark] = useState(systemIsDark)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const query = matchMedia('(prefers-color-scheme: dark)')
    const changed = () => setDark(query.matches)
    query.addEventListener('change', changed)
    return () => query.removeEventListener('change', changed)
  }, [])
  return dark
}
