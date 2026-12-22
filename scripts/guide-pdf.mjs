// Makes docs\08-how-to-use.pdf from docs\08-how-to-use.md: `npm run guide-pdf`.
//
// The guide is written in a small part of Markdown (headings, paragraphs,
// lists one level deep, pipe tables, **bold** and `code`), so this turns that
// into a web page itself rather than adding a library, then has Microsoft Edge
// (part of Windows) print the page to PDF, headless, with its own empty profile
// so it never touches the Edge Riley has open.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'docs', '08-how-to-use.md')
const out = join(root, 'docs', '08-how-to-use.pdf')
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
if (!edge) throw new Error('Microsoft Edge was not found.')

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** **bold** and `code`, with the code spans kept as they are. */
function inline(text) {
  return escape(text)
    .split(/(`[^`]+`)/)
    .map((part) => (part.startsWith('`') && part.endsWith('`') && part.length > 1 ? `<code>${part.slice(1, -1)}</code>` : part.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')))
    .join('')
}

const listItem = /^(\s*)(-|\d+\.) (.*)$/
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())

function toHtml(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const html = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '') {
      i++
    } else if (/^#{1,3} /.test(line)) {
      const level = line.indexOf(' ')
      html.push(`<h${level}>${inline(line.slice(level + 1))}</h${level}>`)
      i++
    } else if (line.startsWith('|')) {
      const rows = []
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++])
      const [head, , ...body] = rows
      html.push('<table><thead><tr>' + cells(head).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>')
      for (const r of body) html.push('<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>')
      html.push('</tbody></table>')
    } else if (listItem.test(line)) {
      // A list, with items indented under an item as a list inside it.
      const items = []
      while (i < lines.length && listItem.test(lines[i])) {
        const [, indent, mark, text] = lines[i].match(listItem)
        if (indent.length > 0 && items.length > 0) items[items.length - 1].sub.push({ mark, text })
        else items.push({ mark, text, sub: [] })
        i++
      }
      const tag = (mark) => (mark === '-' ? 'ul' : 'ol')
      html.push(`<${tag(items[0].mark)}>`)
      for (const item of items) {
        const sub = item.sub.length ? `<${tag(item.sub[0].mark)}>${item.sub.map((s) => `<li>${inline(s.text)}</li>`).join('')}</${tag(item.sub[0].mark)}>` : ''
        html.push(`<li>${inline(item.text)}${sub}</li>`)
      }
      html.push(`</${tag(items[0].mark)}>`)
    } else {
      const para = []
      while (i < lines.length && lines[i].trim() !== '' && !/^(#{1,3} |\|)/.test(lines[i]) && !listItem.test(lines[i])) para.push(lines[i++].trim())
      html.push(`<p>${inline(para.join(' '))}</p>`)
    }
  }
  return html.join('\n')
}

// The app's own font (Inter), from its fonts package, so the guide looks like RJPACC.
const inter = pathToFileURL(join(root, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2')).href

const page = `<!DOCTYPE html>
<html lang="en-AU"><head><meta charset="utf-8"><title>How to use RJPACC</title>
<style>
@font-face { font-family: Inter; src: url("${inter}") format("woff2"); font-weight: 100 900; }
@page { size: A4; margin: 16mm 16mm 18mm; }
body { font-family: Inter, "Segoe UI", sans-serif; font-size: 10pt; line-height: 1.45; color: #1d2530; margin: 0; }
h1 { font-size: 20pt; margin: 0 0 2pt; letter-spacing: -0.01em; }
h1 + p { color: #5b6573; margin-top: 0; }
h2 { font-size: 13pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #2563c9; break-after: avoid; }
h3 { font-size: 10.5pt; margin: 12pt 0 4pt; break-after: avoid; }
p { margin: 0 0 6pt; }
ul, ol { margin: 0 0 6pt; padding-left: 16pt; }
li { margin: 0 0 2.5pt; }
li > ul, li > ol { margin: 3pt 0 0; }
code { font-family: Consolas, monospace; font-size: 9pt; background: #eef1f5; padding: 0.5pt 3pt; border-radius: 3pt; }
strong { font-weight: 600; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 8pt; font-size: 9pt; }
th, td { text-align: left; vertical-align: top; padding: 4pt 6pt; border-bottom: 0.75pt solid #d5dbe3; }
th { background: #eef1f5; font-weight: 600; }
tr { break-inside: avoid; }
td:first-child { font-weight: 600; white-space: nowrap; }
</style></head>
<body>
${toHtml(readFileSync(source, 'utf8'))}
</body></html>`

const work = mkdtempSync(join(tmpdir(), 'rjpacc-guide-'))
try {
  const htmlFile = join(work, 'guide.html')
  writeFileSync(htmlFile, page)
  const run = spawnSync(
    edge,
    ['--headless', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(work, 'profile')}`, '--no-pdf-header-footer', `--print-to-pdf=${out}`, pathToFileURL(htmlFile).href],
    { encoding: 'utf8', timeout: 60000 },
  )
  if (run.error) throw run.error
  if (!existsSync(out) || statSync(out).mtimeMs < Date.now() - 60000) throw new Error(`Edge didn't write the PDF.\n${run.stderr}`)
  console.log(`Wrote ${out} (${Math.round(statSync(out).size / 1024)} KB)`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
