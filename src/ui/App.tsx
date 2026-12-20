// The window: the side menu with the nine pages (design §11), and the page
// chosen. Plain React state, no router: the app has one window and nine pages.
//
// Since step 3 it holds the budget loaded from budget.json (src/data/load.ts)
// and saves each change by itself (src/data/saver.ts, D46); above every page
// it shows the backup reminder when it's due (D25, D44), and says so if the
// data couldn't be read or saved. Since step 4 it imports the budget workbook
// (Settings › Data and backups), and This month says to while the budget is
// empty. Since step 5 it works out the budget's figures (the engine,
// runBudget) after each change, shows This month and Budget, and keeps the
// Household / person view the two pages share.
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useMemo, useRef, useState } from 'react'
import { backupDue, daysSinceBackup } from '../data/backup'
import {
  addPartner,
  addRecord,
  BEFORE_IMPORT_FILE,
  BUDGET_FILE,
  cantRemove,
  changeRecord,
  changeSettings,
  importInto,
  isEmpty,
  removeRecord,
  serialize,
  toInputs,
  type Imported,
} from '../data/budget-file'
import type { Loaded } from '../data/load'
import { createSaver, type SaveState } from '../data/saver'
import type { Store } from '../data/store'
import { localDate, pretendDate, setPretendDate } from '../data/today'
import type { BudgetFile } from '../data/types'
import { runBudget, type BudgetFigures } from '../engine'
import { BackupBanner } from './BackupBanner'
import { Budget, type BudgetEdits } from './Budget'
import { PAGES, type PageId } from './pages'
import { Settings } from './Settings'
import { HOUSEHOLD, viewOf, ViewSwitch, type ViewId } from './Switch'
import { applyTheme, type Theme } from './theme'
import { ThisMonth } from './ThisMonth'
import { MONTHS } from './words'

type Figures = { ok: true; figures: BudgetFigures } | { ok: false; problem: string }

export function App({ start = 'month', store, loaded, saveDelay = 500 }: { start?: PageId; store: Store; loaded: Loaded; saveDelay?: number }) {
  const [current, setCurrent] = useState<PageId>(start)
  const [budget, setBudget] = useState<BudgetFile | null>(loaded.budget)
  const [save, setSave] = useState<SaveState>(loaded.budget ? loaded.save : { state: 'saved' })
  // The theme when budget.json couldn't be read: works, but isn't kept.
  const [unsavedTheme, setUnsavedTheme] = useState<Theme>('system')
  const [notNow, setNotNow] = useState(false)
  const [pretend, setPretend] = useState(() => (store.dev ? pretendDate() : null))
  const [notice, setNotice] = useState<string | null>(null)
  // Set once closing found a change still unsaved: the next close goes ahead without it.
  const [closeWarned, setCloseWarned] = useState(false)
  const closeWarnedRef = useRef(false)
  // The newest budget, for two changes made before the screen catches up.
  const latest = useRef(budget)
  const saver = useMemo(() => createSaver(store, BUDGET_FILE, setSave, saveDelay), [store, saveDelay])
  const [viewId, setViewId] = useState<ViewId>(HOUSEHOLD)
  useToday()

  const today = pretend ?? localDate()
  const theme = budget?.settings.theme ?? unsavedTheme
  const page = PAGES.find((p) => p.id === current)!
  const view = viewOf(viewId, budget?.people ?? [])

  // Every figure, worked out again after each change (a few milliseconds).
  // A file that reads back right always works out; the message is a safeguard.
  const figures = useMemo((): Figures | null => {
    if (!budget) return null
    try {
      return { ok: true, figures: runBudget(toInputs(budget)) }
    } catch (e) {
      return { ok: false, problem: String(e instanceof Error ? e.message : e) }
    }
  }, [budget])

  useEffect(() => applyTheme(theme), [theme])

  // A first save that failed on opening is tried again (saving needs a change to save).
  useEffect(() => {
    if (loaded.budget && loaded.save.state === 'failed') saver.change(serialize(loaded.budget))
  }, [loaded, saver])

  // Anything still waiting is saved when the window closes. If that save
  // fails, the window stays open once to say so; closing again closes it.
  useEffect(() => {
    const hide = () => void saver.flush()
    window.addEventListener('pagehide', hide)
    let gone = false
    let unlisten: (() => void) | undefined
    if (isTauri()) {
      getCurrentWindow()
        .onCloseRequested(async (event) => {
          const saved = await saver.flush()
          if (!saved && !closeWarnedRef.current) {
            event.preventDefault()
            closeWarnedRef.current = true
            setCloseWarned(true)
          }
        })
        .then((u) => (gone ? u() : (unlisten = u)))
        .catch(() => {})
    }
    return () => {
      gone = true
      window.removeEventListener('pagehide', hide)
      unlisten?.()
    }
  }, [saver])

  const update = (change: (b: BudgetFile, now: string) => BudgetFile) => {
    if (!latest.current) return
    let next: BudgetFile
    try {
      next = change(latest.current, new Date().toISOString())
    } catch (e) {
      // A change the data refuses (the screens check first, so this is a safeguard): nothing changes, and it says why.
      setNotice(`That change wasn't made: ${String(e instanceof Error ? e.message : e)}.`)
      return
    }
    latest.current = next
    setBudget(next)
    saver.change(serialize(next))
  }

  const chooseTheme = (t: Theme) => (budget ? update((b, now) => changeSettings(b, { theme: t }, now)) : setUnsavedTheme(t))
  const backedUp = () => update((b, now) => changeSettings(b, { lastBackup: today }, now))
  const backupDays = (days: number) => update((b, now) => changeSettings(b, { backupDays: days }, now))
  const openFolder = () => {
    setNotice(null)
    store.openFolder().catch((e) => setNotice(`RJPACC couldn't open the folder: ${String(e instanceof Error ? e.message : e)}`))
  }
  // The workbook import (step 4, D50): a budget that isn't empty is kept as
  // budget.before-import.json first (nothing is imported if that fails), then
  // replaced and saved straight away rather than after the usual pause.
  // Resolves to whether that save worked (if not, the banner above says so,
  // and the save is tried again with the next change or on closing).
  const importBudget = async (imp: Imported): Promise<boolean> => {
    const current = latest.current
    if (!current) throw new Error("budget.json can't be read")
    if (!isEmpty(current)) {
      try {
        await store.write(BEFORE_IMPORT_FILE, serialize(current))
      } catch (e) {
        throw new Error(`RJPACC couldn't keep the budget as it is now in ${BEFORE_IMPORT_FILE}: ${String(e instanceof Error ? e.message : e)}`)
      }
    }
    update((b, now) => importInto(b, imp, now))
    return saver.flush()
  }
  const choosePretend = (date: string | null) => {
    setPretendDate(date)
    setPretend(date)
  }

  // Editing the budget (step 5): each change is one record's, with its time (D13).
  const edits: BudgetEdits = {
    onSaveLine: (id, fields) => update((b, now) => (id ? changeRecord(b, 'lines', id, fields, now) : addRecord(b, 'lines', fields, now))),
    onRemoveLine: (id) => update((b, now) => removeRecord(b, 'lines', id, now)),
    onSaveIncome: (id, fields) => update((b, now) => (id ? changeRecord(b, 'incomes', id, fields, now) : addRecord(b, 'incomes', fields, now))),
    onRemoveIncome: (id) => update((b, now) => removeRecord(b, 'incomes', id, now)),
  }
  const budgetSettings = budget
    ? {
        people: {
          people: budget.people,
          cantRemove: (id: string) => cantRemove(budget, 'people', id),
          onAdd: (name: string) => update((b, now) => addPartner(b, name, now)),
          onRename: (id: string, name: string) => update((b, now) => changeRecord(b, 'people', id, { name }, now)),
          onRemove: (id: string) => update((b, now) => removeRecord(b, 'people', id, now)),
        },
        settings: budget.settings,
        onPlans: (change: Parameters<typeof changeSettings>[1]) => update((b, now) => changeSettings(b, change, now)),
      }
    : null

  const showReminder = budget !== null && !notNow && backupDue(budget.settings, today)
  const [year, month] = today.split('-').map(Number)
  const title = page.id === 'month' ? `${MONTHS[month - 1]} ${year}` : page.name
  const shows = (id: PageId) => page.id === id && budget !== null && figures?.ok === true && !isEmpty(budget)

  return (
    <div className="app">
      <nav className="side" aria-label="Pages">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true" />
          <div className="brand-name">RJPACC</div>
        </div>
        {PAGES.map((p) => (
          <button
            key={p.id}
            type="button"
            className="nav"
            aria-current={p.id === current ? 'page' : undefined}
            onClick={() => setCurrent(p.id)}
          >
            {p.name}
          </button>
        ))}
      </nav>
      <main className="page">
        {!loaded.budget && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <h2>RJPACC can't read its data</h2>
              <p>{loaded.problem}.</p>
              <p>
                Nothing is being saved, so the file stays as it is. Close RJPACC, then fix the file or put back the save before it (budget.previous.json, renamed to
                budget.json), and open RJPACC again.
              </p>
              <p className="path">{store.folder}</p>
            </div>
            <div className="banner-buttons">
              <button type="button" className="btn outline" onClick={openFolder}>
                Open folder
              </button>
            </div>
          </section>
        )}
        {save.state === 'failed' && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <h2>Your last change isn't saved</h2>
              <p>
                {save.problem}.{' '}
                {closeWarned
                  ? "It still couldn't be saved on closing. Close RJPACC again to close without it."
                  : 'RJPACC will try again with your next change, and when it closes.'}
              </p>
            </div>
          </section>
        )}
        {notice && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <p>{notice}</p>
            </div>
          </section>
        )}
        {showReminder && (
          <BackupBanner
            days={daysSinceBackup(budget.settings, today)}
            everBackedUp={budget.settings.lastBackup !== null}
            folder={store.folder}
            onOpenFolder={openFolder}
            onBackedUp={backedUp}
            onNotNow={() => setNotNow(true)}
          />
        )}
        {figures?.ok === false && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <p>RJPACC couldn't work out the budget's figures: {figures.problem}.</p>
            </div>
          </section>
        )}
        <div className="page-head">
          <h1>{title}</h1>
          {budget && (page.id === 'month' || page.id === 'budget') && <ViewSwitch people={budget.people} view={view} onView={setViewId} />}
        </div>
        {(page.id === 'month' || page.id === 'budget') && figures?.ok === false ? (
          <div className="cards">
            <section className="card">
              <p className="sub">
                The figures can't be shown until the problem at the top is fixed. The budget as it was before the last save is in the data folder as
                budget.previous.json.
              </p>
            </section>
          </div>
        ) : shows('month') && figures?.ok ? (
          <ThisMonth figures={figures.figures} tracking={budget!.settings.trackingPlan} view={view} />
        ) : page.id === 'budget' && budget && figures?.ok ? (
          <Budget budget={budget} figures={figures.figures} view={view} edits={edits} />
        ) : page.id === 'settings' ? (
          <Settings
            theme={theme}
            onTheme={chooseTheme}
            budget={budgetSettings}
            data={{
              folder: store.folder,
              settings: budget?.settings ?? null,
              today,
              onOpenFolder: openFolder,
              onBackedUp: backedUp,
              onBackupDays: backupDays,
              importing: budget ? { empty: isEmpty(budget), onImport: importBudget } : null,
            }}
            dev={store.dev ? { pretend, onPretend: choosePretend } : null}
          />
        ) : page.id === 'month' && budget && isEmpty(budget) ? (
          <div className="cards">
            <section className="card" aria-labelledby="start">
              <h2 id="start">Start by importing your workbook</h2>
              <p className="sub">
                RJPACC's budget is empty. Import your budget workbook in Settings › Data and backups, and your lines, plans, purchase and reserve come across
                as they are in the spreadsheet. Or start from nothing in Budget, adding your pay and lines one by one.
              </p>
              <div className="buttons">
                <button type="button" className="btn main" onClick={() => setCurrent('settings')}>
                  Go to Settings
                </button>
                <button type="button" className="btn outline" onClick={() => setCurrent('budget')}>
                  Go to Budget
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="cards">
            <section className="card">
              <p className="sub">Nothing here yet: built in {page.builtIn}.</p>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}

/**
 * Draws the app again each minute and when the window comes back into view,
 * so "today" (read on each draw) moves on past midnight while RJPACC stays
 * open, and a reminder due today shows.
 */
function useToday(): void {
  const [, redraw] = useState(0)
  useEffect(() => {
    const again = () => redraw((n) => n + 1)
    const timer = setInterval(again, 60_000)
    window.addEventListener('focus', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [])
}
