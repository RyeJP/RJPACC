// Starts the screens: puts the App into the page's empty <div id="root">.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { applyTheme, savedTheme } from './ui/theme'
// Inter and Inter Tight (design §11), bundled with the app so it works offline.
import '@fontsource-variable/inter'
import '@fontsource-variable/inter-tight'
import './ui/styles.css'

// The saved Light or Dark goes on before the first paint, so opening the app
// never flashes the other theme (the App keeps it in step after that).
applyTheme(savedTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
