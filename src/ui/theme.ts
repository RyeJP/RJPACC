// Light, dark, or following Windows (design §11; Settings › Look).
//
// The choice is kept in the window's own storage (localStorage) until step 3
// moves it into the settings file (D34). "Match Windows" leaves the page's
// data-theme unset, so styles.css follows Windows live through
// prefers-color-scheme; "Light" and "Dark" set it. In the app, the window's
// title bar is told too; in a plain browser (npm run dev:web, look.mjs,
// the tests) that part is skipped.
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'

export type Theme = 'system' | 'light' | 'dark'

export const THEME_KEY = 'rjpacc.theme'

/** The saved choice, or "Match Windows" if there's none (or it's unreadable). */
export function savedTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function saveTheme(theme: Theme): void {
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Storage refused (it shouldn't be in the app): the choice lasts until closing.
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
