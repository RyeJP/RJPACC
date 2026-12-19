// Makes the made-up workbooks the tests check RJPACC's maths against (step 1,
// design §9, D10). Riley's real workbook is the template: its formulas stay,
// and every input, line name and personal note is replaced from inputs.json.
// Excel then recalculates and saves each copy, so the files hold Excel's own
// answers. Finally a leak check makes sure nothing real survived.
//
//   npm run made-up-workbook -- "C:\path\to\the real workbook.xlsx"
//   npm run made-up-workbook -- "<real workbook>" --list    (what must be replaced; amounts masked)
//   ... --inputs <file>      use another inputs file (to prove the leak check fails)
//
// Never prints a real amount or name: cells are named by address only.
// See docs/05-explainers.md § "The made-up workbook".
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir, userInfo } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import {
  attr,
  columnName,
  decodeXml,
  elements,
  isExcelError,
  parseAddress,
  readWorkbook,
  splitRef,
  type CellValue,
  type Workbook,
} from '../../src/workbook/xlsx.ts'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const OUTPUTS = {
  base: join(root, 'tests/fixtures/made-up-budget.xlsx'),
  ready: join(root, 'tests/fixtures/made-up-budget-ready.xlsx'),
}
/** The light blue the workbook gives its input cells. */
const INPUT_FILL = '00E4F0FF'
/** Sheets whose column A holds line names Riley chose. */
const NAME_COLUMNS = { Spending: [5, 33], Subscriptions: [5, 17] } as const
/** List choices: a made-up input may equal the real one when it's one of these. */
const CHOICES = new Set([
  'Weekly', 'Fortnightly', 'Monthly', 'Quarterly', 'Annual',
  'Normal', 'Frugal', 'Emergency', 'Yes', 'No',
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
])

type InputValue = number | string | null
export interface InputsFile {
  about?: string
  /**
   * Cells left exactly as they are, each with the reason: the template's own
   * wording that happens to hold a figure, or an input that isn't personal.
   */
  sameAsReal: Record<string, string>
  base: Record<string, InputValue>
  ready: Record<string, InputValue>
  /** New upper limits for inputs whose real limit is a real figure, by the validation's first cell. */
  limits?: Record<string, { max: number; message: string }>
}

// --- What in the real workbook must be replaced ---------------------------

export interface ToReplace {
  ref: string
  /** An input; a line name; a note; a formula with a figure written in; a validation limit. */
  why: 'input' | 'name' | 'note' | 'formula' | 'limit'
  value?: CellValue
  formula?: string
  limits?: number[]
}

/** Every cell holding something of Riley's: inputs, line names, notes with figures, formulas with real figures in them. */
export function findPersonal(wb: Workbook): ToReplace[] {
  const found: ToReplace[] = []
  const inputStyles = stylesWithFill(wb, INPUT_FILL)
  const names = lineNames(wb)
  for (const sheet of wb.sheetNames) {
    const cells = wb.sheets[sheet]
    const validated = validatedCells(wb, sheet)
    const nameRows = NAME_COLUMNS[sheet as keyof typeof NAME_COLUMNS]
    for (const [address, cell] of Object.entries(cells)) {
      const ref = `${sheet}!${address}`
      const { col, row } = parseAddress(address)
      if (cell.formula !== undefined) {
        if (bigLiterals(cell.formula).length) found.push({ ref, why: 'formula', formula: cell.formula })
        continue
      }
      if (cell.value === undefined) continue
      if (inputStyles.has(cell.style) || validated.has(address)) {
        found.push({ ref, why: 'input', value: cell.value })
      } else if (nameRows && col === 1 && row >= nameRows[0] && row <= nameRows[1]) {
        found.push({ ref, why: 'name', value: cell.value })
      } else if (typeof cell.value === 'string' && isPersonalNote(cell.value, names)) {
        found.push({ ref, why: 'note', value: cell.value })
      }
    }
    // A number limit on an input can be a real figure: Purchase's price is
    // limited to the maximum price (D20).
    for (const dv of validations(wb, sheet)) {
      const limits = dv.limits.filter((l) => /^\d+(\.\d+)?$/.test(l) && !isTemplateLimit(Number(l)))
      if (limits.length) {
        const first = dv.sqref.split(/[\s:]/)[0]
        found.push({ ref: `${sheet}!${first}`, why: 'limit', value: dv.error, limits: limits.map(Number) })
      }
    }
  }
  return found
}

/** The line names in Spending and Subscriptions, lower case. */
function lineNames(wb: Workbook): string[] {
  const names: string[] = []
  for (const [sheet, [from, to]] of Object.entries(NAME_COLUMNS)) {
    for (let row = from; row <= to; row++) {
      const v = wb.sheets[sheet]?.[`A${row}`]?.value
      if (typeof v === 'string' && v.trim()) names.push(v.trim().toLowerCase())
    }
  }
  return names
}

/**
 * A note that holds a figure ("$50", "Rows 21–26") or mentions a line by
 * name. Section headings' numbers ("01   /   Monthly budget") don't count.
 */
function isPersonalNote(text: string, names: string[]): boolean {
  const body = text.replace(/^\d+\s+\/\s+/, '').replace(/^\d{2}\s{2,}/, '')
  if (/\d{2,}|\$\s?\d/.test(body)) return true
  const lower = body.toLowerCase()
  return names.some((n) => n !== lower && wholeWord(n).test(lower))
}

function wholeWord(w: string): RegExp {
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(w)}([^a-z0-9]|$)`)
}

/** Numbers of 100 or more written into a formula (not cell or row references). */
export function bigLiterals(formula: string): number[] {
  const out: number[] = []
  const withoutText = formula.replace(/"[^"]*"/g, '""')
  const re = /(?<![A-Za-z$\d.:_])(\d+(?:\.\d+)?)(?![\d:A-Za-z_(])/g
  let m: RegExpExecArray | null
  while ((m = re.exec(withoutText))) {
    const n = Number(m[1])
    if (n >= 100) out.push(n)
  }
  return out
}

function stylesWithFill(wb: Workbook, rgb: string): Set<number> {
  const styles = strFromU8(wb.parts['xl/styles.xml'])
  const fills = elements(elements(styles, 'fills')[0]?.body ?? '', 'fill').map(
    (f) => attr(elements(f.body, 'fgColor')[0]?.open ?? '', 'rgb') ?? '',
  )
  const xfs = elements(elements(styles, 'cellXfs')[0]?.body ?? '', 'xf')
  const out = new Set<number>()
  xfs.forEach((xf, i) => {
    if (fills[Number(attr(xf.open, 'fillId') ?? 0)] === rgb) out.add(i)
  })
  return out
}

function sheetXml(wb: Workbook, sheet: string): string {
  const index = wb.sheetNames.indexOf(sheet)
  const rels = strFromU8(wb.parts['xl/_rels/workbook.xml.rels'])
  const book = strFromU8(wb.parts['xl/workbook.xml'])
  const rid = attr(elements(book, 'sheet')[index].open, 'r:id')
  const rel = elements(rels, 'Relationship').find((r) => attr(r.open, 'Id') === rid)
  const target = attr(rel!.open, 'Target')!
  return strFromU8(wb.parts[target.startsWith('/') ? target.slice(1) : `xl/${target}`])
}

/** A sheet's data validations (drop-downs and number limits): where, the limits, the error message. */
function validations(wb: Workbook, sheet: string) {
  return elements(sheetXml(wb, sheet), 'dataValidation').map((dv) => ({
    sqref: attr(dv.open, 'sqref') ?? '',
    limits: ['formula1', 'formula2'].map((f) => decodeXml(elements(dv.body, f)[0]?.body ?? '')),
    error: decodeXml(attr(dv.open, 'error') ?? ''),
  }))
}

/**
 * The template's own limits, not anyone's figures: "no limit" (a power of ten
 * from a million up, e.g. 100 000 000), a number of months (360 or less), or
 * a year (2000 to 2100).
 */
export function isTemplateLimit(n: number): boolean {
  const noLimit = n >= 1e6 && Number.isInteger(Math.log10(n))
  return noLimit || n <= 360 || (n >= 2000 && n <= 2100 && Number.isInteger(n))
}

/** Addresses covered by data validation: the workbook's input ranges. */
function validatedCells(wb: Workbook, sheet: string): Set<string> {
  const out = new Set<string>()
  for (const dv of validations(wb, sheet)) {
    for (const range of dv.sqref.split(/\s+/).filter(Boolean)) {
      const [a, b = a] = range.split(':')
      const from = parseAddress(a)
      const to = parseAddress(b)
      for (let r = from.row; r <= to.row; r++)
        for (let c = from.col; c <= to.col; c++) out.add(`${columnName(c)}${r}`)
    }
  }
  return out
}

// --- Checks ---------------------------------------------------------------

/** Cells the real workbook has that inputs.json doesn't replace. */
export function missingFromInputs(personal: ToReplace[], inputs: InputsFile): string[] {
  return personal
    .filter((p) =>
      p.why === 'limit' ? !(p.ref in (inputs.limits ?? {})) : !(p.ref in inputs.base) && !(p.ref in inputs.sameAsReal),
    )
    .map((p) => `${p.ref} (${p.why})`)
}

function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))
  if (typeof a === 'string' && typeof b === 'string') return a.trim().toLowerCase() === b.trim().toLowerCase()
  return a === b
}

/**
 * What must never appear in a made-up file: the real figures and names.
 * Numbers of 100 or more and fractions (rates) from the real inputs, formulas
 * and notes, unless the template itself uses that number; line names and
 * rewritten notes, unless the template's own wording uses them.
 */
export function forbidden(real: Workbook, personal: ToReplace[], inputs: InputsFile) {
  const sameAsReal = new Set(Object.keys(inputs.sameAsReal))
  const replaced = new Set(personal.filter((p) => !sameAsReal.has(p.ref)).map((p) => p.ref))
  // What the template itself says and uses: cells not replaced, and the
  // colouring rules (conditional formatting). Sizes only: the sign doesn't matter.
  const templateNumbers = new Set<number>()
  const templateText: string[] = []
  for (const sheet of real.sheetNames) {
    for (const [address, cell] of Object.entries(real.sheets[sheet])) {
      const ref = `${sheet}!${address}`
      if (cell.formula !== undefined) {
        if (!replaced.has(ref)) for (const n of numbersIn(cell.formula)) templateNumbers.add(Math.abs(n))
        continue
      }
      if (replaced.has(ref)) continue
      if (typeof cell.value === 'number') templateNumbers.add(Math.abs(cell.value))
      if (typeof cell.value === 'string') templateText.push(cell.value.toLowerCase())
    }
    for (const rule of elements(sheetXml(real, sheet), 'formula'))
      for (const n of numbersIn(decodeXml(rule.body))) templateNumbers.add(Math.abs(n))
  }
  const numbers = new Set<number>()
  const words = new Set<string>()
  for (const p of personal) {
    if (sameAsReal.has(p.ref)) continue
    const candidates: number[] = []
    if (typeof p.value === 'number') candidates.push(p.value)
    if (typeof p.value === 'string') candidates.push(...numbersIn(p.value))
    if (p.formula) candidates.push(...bigLiterals(p.formula))
    if (p.limits) candidates.push(...p.limits)
    for (const n of candidates.map(Math.abs)) {
      // 100 or more, or more than two decimal places (a rate such as 0.0614).
      const distinctive = n >= 100 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-9
      if (distinctive && !templateNumbers.has(n)) numbers.add(n)
    }
    if (typeof p.value === 'string' && (p.why === 'name' || p.why === 'note')) {
      const text = p.value.trim().toLowerCase()
      if (text && !templateText.some((t) => t.includes(text))) words.add(text)
    }
  }
  return { numbers, words }
}

/**
 * Numbers written in text, a formula or a stored result, in Excel's exponent
 * form too ("6.1E-2"). Cell references are skipped, so C364's row isn't read
 * as a figure. In text, thousands commas join a number ("$1,234" → 1234); in
 * a formula a comma separates arguments, so pass `commas: false`.
 */
export function numbersIn(text: string, { commas = true } = {}): number[] {
  const withoutRefs = text.replace(/\$?\b[A-Z]{1,3}\$?\d+\b/g, ' ')
  const plain = /-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g
  const withCommas = /-?\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g
  return [...withoutRefs.matchAll(commas ? withCommas : plain)].map((m) => Number(m[0].replaceAll(',', '')))
}

/** Everything in a made-up file that's real. Returns where, never what. */
export function leaks(
  made: Workbook,
  real: Workbook,
  personal: ToReplace[],
  inputs: InputsFile,
  extraWords: string[],
): string[] {
  const found: string[] = []
  const { numbers, words } = forbidden(real, personal, inputs)
  for (const w of extraWords) if (w.trim().length >= 3) words.add(w.trim().toLowerCase())

  // 1. No input cell keeps its real value (zero, blank and list choices aside).
  for (const p of personal) {
    if (p.ref in inputs.sameAsReal || p.why === 'limit') continue // limits: checked with the rest of the file below
    const { sheet, address } = splitRef(p.ref)
    const now = made.sheets[sheet]?.[address]
    if (p.formula !== undefined) {
      if (now?.formula !== undefined && sameValue(now.formula.replace(/\s/g, ''), p.formula.replace(/\s/g, '')))
        found.push(`${p.ref}: formula unchanged`)
      continue
    }
    const v = now?.formula === undefined ? now?.value : undefined
    if (v === undefined || v === 0 || (typeof v === 'string' && CHOICES.has(v))) continue
    if (sameValue(v, p.value)) found.push(`${p.ref}: still its real value`)
  }

  // 2. No real figure or name anywhere in the file. First every cell (its
  // value, stored result and formula), named by address...
  const scanFigures = (where: string, text: string, commas = true) => {
    for (const n of numbersIn(text, { commas }))
      for (const bad of numbers) if (sameValue(Math.abs(n), bad)) found.push(`${where}: a real figure`)
  }
  const scanWords = (where: string, text: string) => {
    const lower = text.toLowerCase()
    for (const w of words) if (wholeWord(w).test(lower)) found.push(`${where}: a real name or note`)
  }
  for (const sheet of made.sheetNames) {
    for (const [address, cell] of Object.entries(made.sheets[sheet])) {
      const where = `${sheet}!${address}`
      const v = cell.value
      if (typeof v === 'number' || typeof v === 'string') {
        scanFigures(where, String(v))
        scanWords(where, String(v))
      }
      if (cell.formula !== undefined) {
        scanFigures(where, cell.formula, false)
        scanWords(where, cell.formula)
      }
    }
  }
  // ...then everything else in the file: charts, properties, sheet headers,
  // colouring rules, validations: every part outside the cells.
  const FORMULA_TAGS = /^(f|formula|formula1|formula2|c:f)$/
  for (const [path, bytes] of Object.entries(made.parts)) {
    if (path.endsWith('/')) continue // a folder entry
    if (!/\.(xml|rels)$/.test(path)) {
      found.push(`${path}: a file the leak check can't read`)
      continue
    }
    const xml = strFromU8(bytes)
    if (/[a-z]:\\users\\|\\downloads\\|absPath/i.test(xml)) found.push(`${path}: a folder path`)
    if (path === 'xl/sharedStrings.xml') continue // the cells' own text, checked above
    const outsideCells = xml.replace(/<sheetData>[\s\S]*<\/sheetData>/, '')
    // Text between tags, named by its tag (a chart figure, a validation limit)...
    for (const m of outsideCells.matchAll(/<([\w:]+)[^>]*>([^<]+)</g)) {
      const text = decodeXml(m[2])
      scanFigures(`${path} <${m[1]}>`, text, !FORMULA_TAGS.test(m[1]))
      scanWords(`${path} <${m[1]}>`, text)
    }
    // ...and every attribute: figures in any (a rule's threshold, val="…"),
    // words in those holding text (a validation's error message). Not the
    // figures in the theme's and styles' attributes: they're fonts, colours
    // and spacing (val="50000"), Office's design, not anyone's money.
    const design = path.startsWith('xl/theme/') || path === 'xl/styles.xml'
    for (const m of outsideCells.matchAll(/\s([\w:]+)="([^"]*)"/g)) {
      const text = decodeXml(m[2])
      if (!design) scanFigures(`${path} ${m[1]}="…"`, text.replace(/\{[0-9A-Fa-f-]+\}/g, ' ')) // not the IDs Excel gives things
      if (/\s/.test(text)) scanWords(`${path} ${m[1]}="…"`, text)
    }
  }
  return [...new Set(found)]
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// --- Making the files ---------------------------------------------------

/** The cells to write for one variant: base, then the variant's changes on top. */
export function cellsFor(inputs: InputsFile, variant: 'base' | 'ready'): Record<string, InputValue> {
  return variant === 'base' ? { ...inputs.base } : { ...inputs.base, ...inputs.ready }
}

/** Takes out what Excel writes about who saved the file and where. */
export function cleanParts(parts: Record<string, Uint8Array>): Record<string, Uint8Array> {
  const out = { ...parts }
  out['docProps/core.xml'] = strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>RJPACC made-up budget (test data)</dc:title>' +
      '<dc:creator>RJPACC test fixture</dc:creator></cp:coreProperties>',
  )
  out['docProps/app.xml'] = strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
      '<Application>Microsoft Excel</Application></Properties>',
  )
  const book = strFromU8(out['xl/workbook.xml'])
  out['xl/workbook.xml'] = strToU8(
    book
      .replace(/<mc:AlternateContent\b(?:(?!<\/mc:AlternateContent>)[\s\S])*?absPath[\s\S]*?<\/mc:AlternateContent>/g, '')
      .replace(/<x15ac:absPath\b[^>]*\/>/g, ''),
  )
  return out
}

function runExcel(job: object, scratch: string): { pid: number; userName: string; organization: string } {
  const jobFile = join(scratch, 'job.json')
  const pidFile = join(scratch, 'excel.pid')
  writeFileSync(jobFile, JSON.stringify({ ...job, pidFile }, null, 2))
  // Windows PowerShell 5.1, which has Excel's COM support built in. Without
  // PSModulePath: one inherited from PowerShell 7 stops 5.1 loading its own commands.
  const env = { ...process.env }
  delete env.PSModulePath
  try {
    const out = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(here, 'excel-fill.ps1'), '-Job', jobFile],
      { env, encoding: 'utf8', timeout: 5 * 60_000 },
    )
    const last = out.trim().split(/\r?\n/).pop() ?? ''
    return JSON.parse(last)
  } catch (error) {
    // If PowerShell was stopped (the time limit), its own clean-up never ran:
    // stop the Excel it started, by the process ID it wrote down, and only that one.
    if (existsSync(pidFile)) {
      const pid = Number(readFileSync(pidFile, 'utf8').trim())
      try {
        if (pid > 0) process.kill(pid)
      } catch {
        // already closed
      }
    }
    throw error
  }
}

function main() {
  const args = process.argv.slice(2)
  const realPath = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--inputs'))
  const inputsAt = args.indexOf('--inputs')
  const inputsPath = inputsAt >= 0 ? resolve(args[inputsAt + 1]) : join(here, 'inputs.json')
  if (!realPath || !existsSync(realPath)) {
    console.error('Give the path to the real workbook: npm run made-up-workbook -- "C:\\...\\Homeowner_Budget_Complete.xlsx"')
    process.exit(2)
  }

  // A fresh copy outside the repo. Reading and writing the bytes (not copying
  // the file) leaves behind Windows' "downloaded from the internet" mark.
  const scratch = mkdtempSync(join(tmpdir(), 'rjpacc-made-up-'))
  try {
    const realBytes = new Uint8Array(readFileSync(realPath))
    const source = join(scratch, 'template.xlsx')
    writeFileSync(source, realBytes)
    const real = readWorkbook(realBytes)
    const personal = findPersonal(real)

    if (args.includes('--list')) {
      for (const p of personal) console.log(`${p.ref.padEnd(22)} ${p.why.padEnd(7)} ${describe(p)}`)
      console.log(`${personal.length} cells to replace`)
      return
    }

    const inputs: InputsFile = JSON.parse(readFileSync(inputsPath, 'utf8'))
    const missing = missingFromInputs(personal, inputs)
    if (missing.length) {
      console.error(`inputs.json doesn't replace ${missing.length} cells:\n  ${missing.join('\n  ')}`)
      process.exitCode = 1 // not process.exit(): the clean-up below must still run
      return
    }

    // Both files are kept in memory, and written only once both pass.
    const problems: string[] = []
    const made: Partial<Record<keyof typeof OUTPUTS, Uint8Array>> = {}
    for (const variant of ['base', 'ready'] as const) {
      const raw = join(scratch, `${variant}.xlsx`)
      const cells = Object.entries(cellsFor(inputs, variant)).map(([ref, value]) => ({ ...splitRef(ref), value }))
      const limits = Object.entries(inputs.limits ?? {}).map(([ref, l]) => ({ ...splitRef(ref), ...l }))
      const excel = runExcel({ source, output: raw, cells, limits }, scratch)
      const parts = cleanParts(unzipSync(new Uint8Array(readFileSync(raw))))
      const bytes = zipSync(parts, { level: 6, mtime: new Date('2027-01-01T00:00:00Z') })
      const workbook = readWorkbook(bytes)
      const extraWords = [excel.userName, excel.organization, userInfo().username]
      const found = leaks(workbook, real, personal, inputs, extraWords)
      problems.push(...found.map((f) => `${variant}: ${f}`))
      const formulas = Object.values(workbook.sheets).flatMap((s) => Object.values(s)).filter((c) => c.formula !== undefined)
      const unanswered = formulas.filter((c) => c.value === undefined).length
      const errors = formulas.filter((c) => isExcelError(c.value)).length
      console.log(
        `${variant}: ${cells.length} cells written; ${formulas.length} formulas, ${unanswered} without a result, ${errors} Excel errors`,
      )
      made[variant] = bytes
    }
    if (problems.length) {
      for (const f of Object.values(OUTPUTS)) rmSync(f, { force: true })
      console.error(`LEAK CHECK FAILED: nothing written, and the old made-up files deleted.\n  ${problems.join('\n  ')}`)
      process.exitCode = 1
      return
    }
    for (const [variant, bytes] of Object.entries(made)) writeFileSync(OUTPUTS[variant as keyof typeof OUTPUTS], bytes)
    console.log('Leak check passed: nothing from the real workbook survives.')
    console.log(Object.values(OUTPUTS).join('\n'))
  } finally {
    // The copy of the real workbook goes, however the script ends. Retries
    // give a just-stopped Excel time to let go of the file.
    rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
  }
}

/** A cell's kind with any figure masked, for --list. */
function describe(p: ToReplace): string {
  if (p.formula !== undefined) return `formula with ${bigLiterals(p.formula).length} figure(s) written in`
  const v = p.value
  if (typeof v === 'number') return Number.isInteger(v) ? `whole number, ${String(Math.abs(v)).length} digits${v < 0 ? ', negative' : ''}` : `fraction`
  if (typeof v === 'string') return CHOICES.has(v) ? `choice "${v}"` : `text, ${v.length} characters`
  return typeof v
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
