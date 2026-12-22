// @vitest-environment happy-dom
// Step 14: the Net worth page (D94–D99), on the made-up workbook's budget:
// the headline from the newest month-end with every balance, the table newest
// first with the settlement row last, a month-end added from the suggestion,
// changed and deleted, the settlement row's own boxes, the chart's readout
// marking its row, and the workbook's NetWorth sheet offered once (D98).
// Files are kept in memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-06-10'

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

function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}

async function show(budget: BudgetFile | string = madeUp()) {
  store = memoryStore({ 'budget.json': typeof budget === 'string' ? budget : serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start="net-worth" store={store} loaded={loaded} saveDelay={0} />))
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
const text = (el: Element): string => {
  const parts: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.textContent ?? '')
    else if (n.nodeType === 1 && (n as Element).getAttribute('aria-hidden') !== 'true') n.childNodes.forEach(walk)
  }
  walk(el)
  return parts.join(' ').replace(/\s+/g, ' ').replace(/ ([.,:;)])/g, '$1').trim()
}
const rows = () => [...host.querySelectorAll('table.net-worth tbody tr')].map((tr) => [...tr.children].map(text))
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const field = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const headline = () => text(host.querySelector('[aria-labelledby="net-worth-now"]')!.querySelector('.headline-row')!)

describe('the Net worth page', () => {
  it('the headline from the newest month-end with every balance; the table newest first, the estimated settlement on top', async () => {
    await show()
    // April: NetWorth I9 and H9; up from March's I8.
    expect(headline()).toBe('Net worth, end of April 2027 $157,366 up $4,165 since the end of March 2027 Equity in the home $91,121 property less loan')
    const r = rows()
    // Before settlement, its row is the purchase's estimates, still to come: first.
    expect(r.map((x) => x[0])).toEqual(['Settlement estimated', 'May 2027 Other debts blank', 'Apr 2027', 'Mar 2027', 'Feb 2027', 'Jan 2027'])
    expect(r[0].slice(1)).toEqual(['545,000.00', '459,705.60', '12,000.00', '2,500.00', '48,000.00', '3,500.00', '85,294.40', '144,294.40'])
    expect(r[1].slice(1)).toEqual(['549,300.00', '457,325.20', '16,420.00', '2,700.00', '51,240.00', '—', '91,974.80', '—'])
    expect(r[2].at(-1)).toBe('157,366.40')
    expect(host.textContent).toContain('The scale starts at')
  })

  it('adds a month-end from the suggestion: May’s balances, other debts still blank until typed', async () => {
    await show()
    await click(button('Add a month-end'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Add a month-end')
    expect(field('month-end-month').value).toBe('2027-06')
    expect(field('month-end-property').value).toBe('549300')
    expect(field('month-end-loan').value).toBe('457325.20')
    expect(field('month-end-otherDebts').value).toBe('')
    expect(text(dialog()!)).toContain('Net worth needs other debts')
    type(field('month-end-otherDebts'), '2,600')
    type(field('month-end-cash'), '17000')
    // 91,974.80 + 17,000 + 2,700 + 51,240 − 2,600.
    expect(text(dialog()!)).toContain('Net worth $160,315')
    // A month with a row already is refused, and says so.
    type(field('month-end-month'), '2027-05')
    await click(button('Add', dialog()!))
    expect(text(dialog()!)).toContain('May 2027 already has a row')
    type(field('month-end-month'), '2027-06')
    await click(button('Add', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().monthEnds.at(-1)).toMatchObject({ month: '2027-06', property: 549_300, loan: 457_325.2, cash: 17_000, otherDebts: 2_600 })
    expect(headline()).toContain('Net worth, end of June 2027 $160,315')
    expect(rows()[1][0]).toBe('Jun 2027')
  })

  it('opens a row to change it; Delete asks first', async () => {
    await show()
    await click(button('Apr 2027'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Month-end balances')
    expect(field('month-end-month').value).toBe('2027-04')
    type(field('month-end-cash'), '16000')
    await click(button('Save', dialog()!))
    expect(saved().monthEnds.find((m) => m.month === '2027-04')!.cash).toBe(16_000)
    await click(button('Apr 2027'))
    await click(button('Delete month-end', dialog()!))
    expect(text(dialog()!)).toContain('Delete this month-end?')
    await click(button('Delete', dialog()!))
    expect(saved().monthEnds.map((m) => m.month)).not.toContain('2027-04')
    expect(headline()).toContain('end of March 2027')
  })

  it('the settlement row opens its own boxes; the rest says where it comes from', async () => {
    await show()
    await click(button('Settlement'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('At settlement')
    expect(text(dialog()!)).toContain('the purchase’s estimates')
    expect(field('settlement-super').value).toBe('48000')
    type(field('settlement-super'), '49000')
    await click(button('Save', dialog()!))
    expect(saved().netWorth).toMatchObject({ super: 49_000, etfs: 2_500, otherDebts: 3_500 })
    expect(rows()[0].at(-1)).toBe('145,294.40')
  })

  it('the chart: the arrow keys read out a point, and its row is marked', async () => {
    await show()
    const chart = host.querySelector<SVGElement>('svg.loan-chart')!
    expect(chart.getAttribute('aria-label')).toContain('End of April 2027 $157,366')
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })))
    // From none, an arrow starts at the newest: April.
    expect(text(host.querySelector('.chart-readout')!)).toBe('End of April 2027: net worth $157,366 · equity $91,121')
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })))
    expect(text(host.querySelector('.chart-readout')!)).toContain('End of March 2027')
    expect(text(host.querySelector('table.net-worth tr.marked')!)).toMatch(/^Mar 2027/)
  })
})

describe("the workbook's NetWorth sheet, offered once (D98)", () => {
  /** A budget.json from before step 14: imported, with no net worth. */
  const beforeStep14 = () => {
    const o = JSON.parse(serialize(madeUp()))
    delete o.netWorth
    delete o.monthEnds
    return JSON.stringify(o, null, 2) + '\n'
  }

  it('says what’s needed until a row has every balance, then brings the sheet in after a preview', async () => {
    await show(beforeStep14())
    expect(host.textContent).toContain('Net worth shows once a month-end has all six balances')
    expect(host.textContent).toContain('Bring in the NetWorth sheet?')
    const input = host.querySelector<HTMLInputElement>('[data-testid="net-worth-file"]')!
    const file = new File([new Uint8Array(readFileSync(MADE_UP_FILES.base))], 'made-up-budget.xlsx')
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await wait()
    expect(text(dialog()!)).toContain('Month-ends 5, Jan 2027 to May 2027')
    await click(button('Bring them in', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().monthEnds).toHaveLength(5)
    expect(saved().netWorth).toMatchObject({ etfs: 2_500, super: 48_000, otherDebts: 3_500, offered: true })
    expect(host.textContent).not.toContain('Bring in the NetWorth sheet?')
    expect(headline()).toContain('$157,366')
  })

  it('"No thanks" answers it for good', async () => {
    await show(beforeStep14())
    await click(button('No thanks'))
    expect(host.textContent).not.toContain('Bring in the NetWorth sheet?')
    expect(saved().netWorth.offered).toBe(true)
  })
})
