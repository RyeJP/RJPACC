// Reads an Excel workbook (.xlsx): every cell's stored value and formula.
//
// An .xlsx is a zip of XML files (docs/05-explainers.md § "Inside an .xlsx").
// This reads only what RJPACC needs: the sheets, their cells, and the text
// they share. It runs anywhere (Node, the tests and the app's window), since
// it uses only fflate to unzip and plain string scanning for the XML: Excel's
// sheet XML is regular enough that a full XML parser isn't needed.
//
// Used by the tests (the made-up workbook, step 1) and by the import of
// Riley's real workbook (step 4, D10).
import { strFromU8, unzipSync } from 'fflate'

/** An Excel error such as #N/A or #DIV/0!, kept apart from ordinary text. */
export interface ExcelError {
  error: string
}

export type CellValue = number | string | boolean | ExcelError

/**
 * One cell. `value` is what Excel stored: for a typed-in cell, the input; for a
 * formula, the result of its last calculation (absent if it was never
 * calculated). `formula` is the formula without its leading `=`.
 */
export interface Cell {
  value?: CellValue
  formula?: string
  /** Index into the workbook's cell styles (styles.xml), for anyone who needs the formatting. */
  style: number
}

/** A sheet's cells, keyed by address ("B5"). Empty cells are absent. */
export type Sheet = Record<string, Cell>

export interface Workbook {
  /** Sheet names in tab order. */
  sheetNames: string[]
  sheets: Record<string, Sheet>
  /** Every file inside the .xlsx, by its path ("xl/styles.xml"). */
  parts: Record<string, Uint8Array>
}

export function readWorkbook(bytes: Uint8Array): Workbook {
  const parts = unzipSync(bytes)
  const text = (path: string): string => {
    const part = parts[path]
    if (!part) throw new Error(`Not a workbook RJPACC can read: ${path} is missing`)
    return strFromU8(part)
  }

  const shared = parts['xl/sharedStrings.xml'] ? readSharedStrings(text('xl/sharedStrings.xml')) : []

  // Which file holds which sheet: workbook.xml names them, its .rels file points at the files.
  const targets: Record<string, string> = {}
  for (const rel of elements(text('xl/_rels/workbook.xml.rels'), 'Relationship')) {
    const id = attr(rel.open, 'Id')
    const target = attr(rel.open, 'Target')
    if (id && target) targets[id] = target.startsWith('/') ? target.slice(1) : `xl/${target}`
  }
  const sheetNames: string[] = []
  const sheets: Record<string, Sheet> = {}
  for (const el of elements(text('xl/workbook.xml'), 'sheet')) {
    const name = decodeXml(attr(el.open, 'name') ?? '')
    const path = targets[attr(el.open, 'r:id') ?? '']
    if (!path) throw new Error(`Sheet "${name}" has no file`)
    sheetNames.push(name)
    sheets[name] = readSheet(text(path), shared)
  }
  return { sheetNames, sheets, parts }
}

/** The cell at "Sheet!A1" (quotes around the sheet name are allowed). */
export function cellAt(workbook: Workbook, ref: string): Cell | undefined {
  const { sheet, address } = splitRef(ref)
  const cells = workbook.sheets[sheet]
  if (!cells) throw new Error(`No sheet "${sheet}"`)
  return cells[address]
}

export function splitRef(ref: string): { sheet: string; address: string } {
  const bang = ref.lastIndexOf('!')
  if (bang < 0) throw new Error(`"${ref}" should look like Sheet!A1`)
  let sheet = ref.slice(0, bang)
  if (sheet.startsWith("'") && sheet.endsWith("'")) sheet = sheet.slice(1, -1).replaceAll("''", "'")
  return { sheet, address: ref.slice(bang + 1).replaceAll('$', '').toUpperCase() }
}

export function isExcelError(value: unknown): value is ExcelError {
  return typeof value === 'object' && value !== null && 'error' in value
}

// --- Sheets ---------------------------------------------------------------

function readSheet(xml: string, shared: string[]): Sheet {
  const cells: Sheet = {}
  // Shared formulas: Excel writes the formula once (on the first cell of a
  // block) and gives the others only its number, `si`.
  const masters: Record<string, { formula: string; address: string }> = {}

  for (const el of elements(xml, 'c')) {
    const address = attr(el.open, 'r')
    if (!address) throw new Error('A cell without an address: RJPACC needs Excel-saved workbooks')
    const type = attr(el.open, 't') ?? 'n'
    const cell: Cell = { style: Number(attr(el.open, 's') ?? 0) }

    const f = first(el.body, 'f')
    if (f) {
      const si = attr(f.open, 'si')
      if (f.body) {
        cell.formula = decodeXml(f.body)
        if (attr(f.open, 't') === 'shared' && si !== undefined) masters[si] = { formula: cell.formula, address }
      } else if (si !== undefined && masters[si]) {
        cell.formula = shiftFormula(masters[si].formula, masters[si].address, address)
      }
    }

    const v = first(el.body, 'v')
    const raw = v ? decodeXml(v.body) : undefined
    switch (type) {
      case 'n':
        if (raw !== undefined && raw !== '') cell.value = Number(raw)
        break
      case 's':
        if (raw !== undefined) cell.value = shared[Number(raw)] ?? ''
        break
      case 'str':
      case 'd':
        if (raw !== undefined) cell.value = raw
        break
      case 'inlineStr': {
        const is = first(el.body, 'is')
        if (is) cell.value = richText(is.body)
        break
      }
      case 'b':
        if (raw !== undefined) cell.value = raw === '1'
        break
      case 'e':
        if (raw !== undefined) cell.value = { error: raw }
        break
      default:
        throw new Error(`Cell ${address} has a type RJPACC doesn't know: ${type}`)
    }

    if (cell.value !== undefined || cell.formula !== undefined) cells[address] = cell
  }
  return cells
}

function readSharedStrings(xml: string): string[] {
  return elements(xml, 'si').map((si) => richText(si.body))
}

/** The text of a string item: one <t>, or several runs of formatted text, never the phonetic guide (<rPh>). */
function richText(body: string): string {
  const withoutPhonetic = body.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')
  return elements(withoutPhonetic, 't')
    .map((t) => decodeXml(t.body))
    .join('')
}

// --- Shared formulas ------------------------------------------------------

/** A cell reference (B5, $B$5); whole rows (5:5); whole columns (B:B). */
const REF = /(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(A-Za-z_])/y
const ROWS = /(\$?)(\d+):(\$?)(\d+)(?![\d(A-Za-z_.])/y
const COLUMNS = /(\$?)([A-Z]{1,3}):(\$?)([A-Z]{1,3})(?![\d(A-Za-z_])/y

/**
 * A shared formula as it reads in another cell: references without a `$`
 * move by the distance between the two cells, as when Excel fills a formula
 * down or across. Text in double quotes is left alone.
 */
export function shiftFormula(formula: string, from: string, to: string): string {
  const a = parseAddress(from)
  const b = parseAddress(to)
  const dRow = b.row - a.row
  const dCol = b.col - a.col
  let out = ''
  let i = 0
  while (i < formula.length) {
    const ch = formula[i]
    if (ch === '"') {
      const end = formula.indexOf('"', i + 1)
      const stop = end < 0 ? formula.length : end + 1
      out += formula.slice(i, stop)
      i = stop
      continue
    }
    if (ch === "'") {
      // A quoted sheet name: copy it whole.
      let j = i + 1
      while (j < formula.length && !(formula[j] === "'" && formula[j + 1] !== "'")) j += formula[j] === "'" ? 2 : 1
      out += formula.slice(i, j + 1)
      i = j + 1
      continue
    }
    const prev = formula[i - 1] ?? ''
    if (!/[A-Za-z0-9_.]/.test(prev)) {
      ROWS.lastIndex = i
      const rows = ROWS.exec(formula)
      if (rows) {
        const [whole, aAbs, a, bAbs, b] = rows
        const move = (abs: string, n: string) => `${abs}${abs ? n : Number(n) + dRow}`
        out += `${move(aAbs, a)}:${move(bAbs, b)}`
        i += whole.length
        continue
      }
      COLUMNS.lastIndex = i
      const cols = COLUMNS.exec(formula)
      if (cols) {
        const [whole, aAbs, a, bAbs, b] = cols
        const move = (abs: string, name: string) => `${abs}${abs ? name : columnName(columnNumber(name) + dCol)}`
        out += `${move(aAbs, a)}:${move(bAbs, b)}`
        i += whole.length
        continue
      }
      REF.lastIndex = i
      const m = REF.exec(formula)
      if (m) {
        const [whole, colAbs, colName, rowAbs, rowNum] = m
        const col = colAbs ? columnNumber(colName) : columnNumber(colName) + dCol
        const row = rowAbs ? Number(rowNum) : Number(rowNum) + dRow
        out += `${colAbs}${columnName(col)}${rowAbs}${row}`
        i += whole.length
        continue
      }
    }
    out += ch
    i += 1
  }
  return out
}

export function parseAddress(address: string): { col: number; row: number } {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(address.toUpperCase())
  if (!m) throw new Error(`"${address}" isn't a cell address`)
  return { col: columnNumber(m[1]), row: Number(m[2]) }
}

export function columnNumber(name: string): number {
  let n = 0
  for (const ch of name) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}

export function columnName(n: number): string {
  let name = ''
  while (n > 0) {
    const r = (n - 1) % 26
    name = String.fromCharCode(65 + r) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

// --- A small XML scanner --------------------------------------------------

interface Element {
  /** The opening tag, attributes included. */
  open: string
  /** What's between the opening and closing tags ('' for <x/>). */
  body: string
}

/** Every <name …>…</name> or <name …/> in `xml`, at any depth, not nested in another of the same name. */
export function elements(xml: string, name: string): Element[] {
  const found: Element[] = []
  const openRe = new RegExp(`<${name}(?=[\\s/>])[^>]*?(/?)>`, 'g')
  const close = `</${name}>`
  let m: RegExpExecArray | null
  while ((m = openRe.exec(xml))) {
    if (m[1] === '/') {
      found.push({ open: m[0], body: '' })
      continue
    }
    const start = m.index + m[0].length
    const end = xml.indexOf(close, start)
    if (end < 0) throw new Error(`<${name}> isn't closed`)
    found.push({ open: m[0], body: xml.slice(start, end) })
    openRe.lastIndex = end + close.length
  }
  return found
}

function first(xml: string, name: string): Element | undefined {
  return elements(xml, name)[0]
}

export function attr(openTag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name.replace(':', '\\:')}="([^"]*)"`).exec(openTag)
  return m ? m[1] : undefined
}

/** XML's entities, and Excel's own escapes for control characters (_x000D_). */
export function decodeXml(s: string): string {
  return s
    .replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_, e: string) => {
      switch (e) {
        case 'lt':
          return '<'
        case 'gt':
          return '>'
        case 'amp':
          return '&'
        case 'quot':
          return '"'
        case 'apos':
          return "'"
        default:
          return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      }
    })
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
}
