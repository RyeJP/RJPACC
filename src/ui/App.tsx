// The window: the side menu with the nine pages (design §11), and the page
// chosen. Plain React state, no router: the app has one window and nine pages.
//
// Since step 3 it holds the budget loaded from budget.json (src/data/load.ts)
// and saves each change by itself (src/data/saver.ts, D46); above every page
// it shows the backup reminder when it's due (D25, D44), and says so if the
// data couldn't be read or saved.
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useMemo, useRef, useState } from 'react'
import { backupDue, daysSinceBackup } from '../data/backup'
import { BUDGET_FILE, changeSettings, serialize } from '../data/budget-file'
import type { Loaded } from '../data/load'
import { createSaver, type SaveState } from '../data/saver'
import type { Store } from '../data/store'
import { localDate, pretendDate, setPretendDate } from '../data/today'
import type { BudgetFile } from '../data/types'
import { BackupBanner } from './BackupBanner'
import { PAGES, type PageId } from './pages'
import { Settings } from './Settings'
import { applyTheme, type Theme } from './theme'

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
  useToday()

  const today = pretend ?? localDate()
  const theme = budget?.settings.theme ?? unsavedTheme
  const page = PAGES.find((p) => p.id === current)!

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
    const next = change(latest.current, new Date().toISOString())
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
  const choosePretend = (date: string | null) => {
    setPretendDate(date)
    setPretend(date)
  }

  const showReminder = budget !== null && !notNow && backupDue(budget.settings, today)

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
        <h1>{page.name}</h1>
        {page.id === 'settings' ? (
          <Settings
            theme={theme}
            onTheme={chooseTheme}
            data={{ folder: store.folder, settings: budget?.settings ?? null, today, onOpenFolder: openFolder, onBackedUp: backedUp, onBackupDays: backupDays }}
            dev={store.dev ? { pretend, onPretend: choosePretend } : null}
          />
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
