// The window: the side menu with the nine pages (design §11), and the page
// chosen. Plain React state, no router: the app has one window and nine pages.
// In step 0b every page but Settings is empty, saying which step fills it.
import { useEffect, useState } from 'react'
import { PAGES, type PageId } from './pages'
import { Settings } from './Settings'
import { applyTheme, savedTheme, saveTheme, type Theme } from './theme'

export function App({ start = 'month' }: { start?: PageId }) {
  const [current, setCurrent] = useState<PageId>(start)
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const page = PAGES.find((p) => p.id === current)!

  useEffect(() => applyTheme(theme), [theme])

  const chooseTheme = (t: Theme) => {
    saveTheme(t)
    setTheme(t)
  }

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
        <h1>{page.name}</h1>
        {page.id === 'settings' ? (
          <Settings theme={theme} onTheme={chooseTheme} />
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
