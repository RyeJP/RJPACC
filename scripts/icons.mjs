// `npm run icons`: makes every size of RJPACC's icon from the drawing in
// src-tauri\icons\source\rjpacc-icon.svg, and the dev copy's orange one from
// rjpacc-icon-dev.svg into icons\dev (D35). Tauri's icon tool also makes
// phone sizes; only the Windows ones are kept. (FJAMNG's script, renamed.)
import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const icons = join(root, 'src-tauri', 'icons')
const made = join(root, 'tests', 'tmp', 'icons')

for (const [drawing, to] of [['rjpacc-icon.svg', icons], ['rjpacc-icon-dev.svg', join(icons, 'dev')]]) {
  rmSync(made, { recursive: true, force: true })
  execSync(`npx tauri icon "${join(icons, 'source', drawing)}" -o "${made}"`, { cwd: root, stdio: 'ignore' })
  mkdirSync(to, { recursive: true })
  for (const f of ['32x32.png', '64x64.png', '128x128.png', '128x128@2x.png', 'icon.png', 'icon.ico']) {
    copyFileSync(join(made, f), join(to, f))
  }
  console.log(`Icons made in ${to}`)
}
rmSync(made, { recursive: true, force: true })
