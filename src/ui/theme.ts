// Light, dark, or following Windows (design §11; Settings › Look).
//
// The choice is kept in the settings in budget.json (D34, step 3). Before step
// 3 it was in the window's own storage: legacyTheme reads it once so it can be
// carried into the file, then forgets it. "Match Windows" leaves the page's
// data-theme unset, so styles.css follows Windows live through
// prefers-color-scheme; "Light" and "Dark" set it. In the app, the window's
// title bar is told too; in a plain browser (npm run dev:web, look.mjs, the
// tests) that part is skipped.
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import type { Theme } from '../data/types'

export type { Theme }

/** Where steps 0b to 2 kept the choice (D34). */
export const LEGACY_THEME_KEY = 'rjpacc.theme'

/** A Light or Dark chosen before step 3, if any; null otherwise. */
export function legacyTheme(): Theme | null {
  try {
    const v = localStorage.getItem(LEGACY_THEME_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

/** Forgets the pre-step-3 choice, once it's in the file. */
export function forgetLegacyTheme(): void {
  try {
    localStorage.removeItem(LEGACY_THEME_KEY)
  } catch {
    // Storage refused: nothing was kept there either.
  }
}

/** Shows the theme on the page, and on the window's title bar in the app. */
export function applyTheme(theme: Theme): void {
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  if (isTauri()) getCurrentWindow().setTheme(theme === 'system' ? null : theme).catch(() => {})
}

/** Whether Windows (or the browser) is dark now. */
export function systemIsDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches
}
