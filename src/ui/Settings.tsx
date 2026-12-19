// Settings. In step 0b only the Look card (the theme), as on the canvas's
// Settings board; people, plan settings, accounts, rules, the data folder and
// backups join it in later steps.
import { useEffect, useState } from 'react'
import { systemIsDark, type Theme } from './theme'

const CHOICES: { theme: Theme; label: string }[] = [
  { theme: 'system', label: 'Match Windows' },
  { theme: 'light', label: 'Light' },
  { theme: 'dark', label: 'Dark' },
]

export function Settings({ theme, onTheme }: { theme: Theme; onTheme: (t: Theme) => void }) {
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
    </div>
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
