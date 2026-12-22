// @vitest-environment happy-dom
// Step 13: the rate and levy what-ifs on Loan and what-ifs (log §27), on the
// made-up workbook's budget: the tables show the Rates and Levies sheets'
// figures as Excel stored them; a box is saved when left and the figures
// follow; the colours; the cash-kept card before settlement only (or with
// the Purchase page shown again); the levy line and its due month; and the
// workbook's figures offered once (D49). Files are kept in memory; "today"
// is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { settle, showPurchasePage } from '../src/data/purchase'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import { money } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { madeUp as workbook, MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-05-10'
const SETTLED = { date: '2027-02-14', loan: 455000, cashKept: 12000, rate: 0.0612, repayment: 2965.4 }

let host: HTMLDivElement
let root: Root
let store: MemoryStore

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(PRETEND_KEY, TODAY)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/** Imported today, so the levy is due the workbook's 9 months on, as Excel counts it. */
function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0, TODAY)
}

async function show(budget: BudgetFile | string = madeUp()) {
  store = memoryStore({ 'budget.json': typeof budget === 'string' ? budget : serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start="loan" store={store} loaded={loaded} saveDelay={0} />))
  await wait()
}

const wait = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await wait()
}
const button = (name: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const card = (id: string) => host.querySelector(`#${id}`)?.closest('section') ?? null
/** A card's table: each row's cells as text (the first is the box, or words). */
const rows = (id: string) => [...card(id)!.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent ?? ''))
const cells = (id: string) => [...card(id)!.querySelectorAll('tbody tr')].map((tr) => [...tr.children])
const figure = (within: Element, name: string): string => {
  const row = [...within.querySelectorAll('.breakdown > div')].find((d) => d.querySelector('dt')!.textContent!.startsWith(name))
  if (!row) throw new Error(`no ${name} figure`)
  return row.querySelector('dd')!.textContent!
}
const field = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const leave = async (input: HTMLInputElement) => {
  act(() => void input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
  await wait()
}
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

describe('the rate and levy what-ifs, before settlement', () => {
  it("show the Rates sheet's figures as Excel stored them, no change in the middle", async () => {
    const wb = workbook()
    await show()
    const r = rows('rate-change')
    expect(r).toHaveLength(8)
    expect(r[3][0]).toBe('No change')
    expect(field('rateChanges-0').value).toBe('−1.75')
    expect(field('rateChanges-3').value).toBe('+0.25')
    r.forEach((row, i) => {
      const at = i + 5
      expect(row.slice(1)).toEqual([
        `${(wb.figure(`Rates!B${at}`) * 100).toFixed(2)}%`,
        money(wb.figure(`Rates!C${at}`)),
        money(wb.figure(`Rates!D${at}`)),
        money(wb.figure(`Rates!E${at}`)),
        money(wb.figure(`Rates!F${at}`)),
      ])
    })
    rows('cash-kept').forEach((row, i) => {
      const at = i + 17
      expect(row.slice(1, 6)).toEqual(['B', 'C', 'D', 'E', 'F'].map((c) => money(wb.figure(`Rates!${c}${at}`))))
    })
  })

  it("shows the Levies sheet's figures, the levy line's amount saved each month", async () => {
    const wb = workbook()
    await show()
    const levy = card('levy')!
    expect(figure(levy, 'Saved each month')).toBe(money(wb.figure('Levies!B7')))
    expect(figure(levy, "Months of saving before it's due")).toBe('9')
    expect(figure(levy, 'Saved by then')).toBe(money(wb.figure('Levies!B8')))
    expect(field('levy-due').value).toBe('2028-02')
    expect(field('levy-instalments').value).toBe(String(wb.input('Levies!B6')))
    expect(host.querySelector<HTMLSelectElement>('#levy-line')!.selectedOptions[0].textContent).toBe(wb.input('Spending!A33'))
    rows('levy').forEach((row, i) => {
      const at = i + 11
      expect(row.slice(1)).toEqual(['B', 'C', 'D', 'E', 'F'].map((c) => money(wb.figure(`Levies!${c}${at}`))))
    })
  })

  it('colours a surplus that is short red, and one under the cash buffer shaded', async () => {
    const wb = workbook()
    const b = madeUp()
    await show(b)
    const buffer = b.settings.cashBuffer
    const levy = cells('levy')
    // Levies D15 is short; D14 is above 0 but under the buffer in the made-up workbook.
    expect(wb.figure('Levies!D15')).toBeLessThan(0)
    expect(levy[4][3].className).toContain('bad-text')
    expect(wb.figure('Levies!D14')).toBeLessThan(buffer)
    expect(levy[3][3].className).toContain('below-buffer')
    expect(levy[0][5].className).not.toMatch(/bad-text|below-buffer/)
    expect(card('levy')!.textContent).toContain(`less than the cash buffer of $${money(buffer)}`)
  })

  it('a box is saved when left, and the figures follow; a blank row shows dashes', async () => {
    await show()
    type(field('rateChanges-0'), '+1')
    await leave(field('rateChanges-0'))
    expect(saved().whatIfs.rateChanges[0]).toBe(0.01)
    expect(rows('rate-change')[0][1]).toBe('6.89%')
    type(field('levyAmounts-0'), '')
    await leave(field('levyAmounts-0'))
    expect(saved().whatIfs.levy.amounts[0]).toBeNull()
    expect(rows('levy')[0].slice(1)).toEqual(['–', '–', '–', '–', '–'])
  })

  it("a box that can't hold what's typed says so and saves nothing", async () => {
    const before = madeUp()
    await show(before)
    type(field('rateChanges-0'), '+60')
    await leave(field('rateChanges-0'))
    expect(card('rate-change')!.textContent).toContain('A change from −50 to +50 points.')
    type(field('rateChanges-1'), 'lots')
    expect(card('rate-change')!.textContent).toContain('Percentage points, like +1.5 or −0.25.')
    type(field('levy-instalments'), '0')
    await leave(field('levy-instalments'))
    expect(card('levy')!.textContent).toContain('A whole number of months, 1 to 120.')
    expect(saved().whatIfs).toEqual(before.whatIfs)
  })

  it('choosing no levy line saves nothing a month', async () => {
    await show()
    const select = host.querySelector<HTMLSelectElement>('#levy-line')!
    await act(async () => {
      select.value = ''
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await wait()
    expect(saved().whatIfs.levy.line).toBeNull()
    const levy = card('levy')!
    expect(figure(levy, 'Saved each month')).toBe('0.00')
    expect(levy.textContent).toContain('no line chosen')
  })
})

describe('the rate and levy what-ifs, once settled', () => {
  it("work on today's balance from the bank's repayment, and the cash-kept card goes", async () => {
    await show(settle(madeUp(), SETTLED, TODAY, T0))
    const words = card('rate-change')!.textContent!
    expect(words).toContain("On what's owed as scheduled today")
    expect(words).toContain('the 298 months left')
    expect(rows('rate-change')[3].slice(1, 3)).toEqual(['6.12%', money(2965.4)])
    expect(card('cash-kept')).toBeNull()
  })

  it('the cash-kept card comes back while the Purchase page is shown again', async () => {
    await show(showPurchasePage(settle(madeUp(), SETTLED, TODAY, T0), true, T0))
    expect(card('cash-kept')!.textContent).toContain('as the Purchase page is shown again')
  })
})

describe("the workbook's Rates and Levies figures, offered once (D49)", () => {
  /** A budget.json from before step 13: imported, with no rate or levy what-ifs. */
  const beforeStep13 = () => {
    const o = JSON.parse(serialize(madeUp()))
    delete o.whatIfs
    return JSON.stringify(o, null, 2) + '\n'
  }

  it('brings them in after a preview', async () => {
    await show(beforeStep13())
    expect(field('rateChanges-0').value).toBe('')
    expect(host.textContent).toContain("Bring in the Rates and Levies sheets' figures?")
    const input = host.querySelector<HTMLInputElement>('[data-testid="what-ifs-file"]')!
    const file = new File([new Uint8Array(readFileSync(MADE_UP_FILES.base))], 'made-up-budget.xlsx')
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await wait()
    expect(dialog()!.textContent).toContain('Months until due9')
    await click(button('Bring them in', dialog()!))
    expect(dialog()).toBeNull()
    const w = saved().whatIfs
    expect(w).toMatchObject({ offered: true, rateChanges: madeUp().whatIfs.rateChanges })
    // Nine months from May 2027.
    expect(w.levy.dueMonth).toBe('2028-02')
    expect(saved().lines.find((l) => l.id === w.levy.line)!.name).toBe(workbook().input('Spending!A33'))
    expect(field('rateChanges-0').value).toBe('−1.75')
  })

  it('"No thanks" answers it for good', async () => {
    await show(beforeStep13())
    await click(button('No thanks'))
    expect(host.textContent).not.toContain("Bring in the Rates and Levies sheets' figures?")
    expect(saved().whatIfs.offered).toBe(true)
  })
})
