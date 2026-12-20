// Starts the screens: opens the data (src/data/load.ts): the budget, then the
// years of transactions tracking covers (step 6), then puts the App
// into the page's empty <div id="root">.
import { isTauri } from '@tauri-apps/api/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { loadBudget, loadYears } from './data/load'
import { appStore, memoryStore } from './data/store'
import { today } from './data/today'
import { yearsToLoad } from './data/transactions'
import { App } from './ui/App'
import { applyTheme, forgetLegacyTheme, legacyTheme } from './ui/theme'
// Inter and Inter Tight (design §11), bundled with the app so it works offline.
import '@fontsource-variable/inter'
import '@fontsource-variable/inter-tight'
import './ui/styles.css'

async function start() {
  // In the app, the data folder; in a plain browser (npm run dev:web, look.mjs), files kept in memory.
  const store = isTauri() ? await appStore() : memoryStore()
  const day = today(store.dev)
  const loaded = await loadBudget(store, day, new Date().toISOString(), legacyTheme())
  // Every year with a transactions file, and the years tracking covers (step 6).
  const onDisk = loaded.budget ? await store.years().catch(() => undefined) : undefined
  const years = loaded.budget ? await loadYears(store, yearsToLoad(loaded.budget.settings.trackingStart, day, onDisk)) : {}
  // The pre-step-3 theme is in the file now (D34); kept until it's really saved there.
  if (loaded.budget && loaded.save.state === 'saved') forgetLegacyTheme()

  // The saved Light or Dark goes on before the first paint, so opening the
  // app never flashes the other theme (the App keeps it in step after that).
  applyTheme(loaded.budget?.settings.theme ?? 'system')

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App store={store} loaded={loaded} years={years} onDisk={onDisk} />
    </StrictMode>,
  )
}

start().catch((e) => {
  // Only if the Rust side itself didn't answer: say so rather than show an empty window.
  document.getElementById('root')!.textContent = `RJPACC couldn't start: ${String(e instanceof Error ? e.message : e)}`
})
