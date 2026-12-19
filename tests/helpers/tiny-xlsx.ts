// A minimal .xlsx built in a test: one or more sheets (name → the XML inside
// <sheetData>), and optional shared strings. Enough for the reader and the
// leak check; Excel itself would want more files to open it.
import { strToU8, zipSync } from 'fflate'

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

export function tinyXlsx(
  sheets: Record<string, string>,
  shared: string[] = [],
  /** Any other files to put in, by path. */
  extra: Record<string, string | Uint8Array> = {},
): Uint8Array {
  const names = Object.keys(sheets)
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const files: Record<string, Uint8Array> = {
    'xl/workbook.xml': strToU8(
      `<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets>` +
        names.map((n, i) => `<sheet name="${escape(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        '</sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        '</Relationships>',
    ),
  }
  names.forEach((n, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${sheets[n]}</sheetData></worksheet>`)
  })
  if (shared.length) {
    files['xl/sharedStrings.xml'] = strToU8(`<sst xmlns="${MAIN}">${shared.map((s) => `<si>${s}</si>`).join('')}</sst>`)
  }
  for (const [path, content] of Object.entries(extra)) files[path] = typeof content === 'string' ? strToU8(content) : content
  return zipSync(files)
}
