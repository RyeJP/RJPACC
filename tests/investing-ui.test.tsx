// @vitest-environment happy-dom
// Step 15: the Investing page (log §29), on the made-up workbooks' budgets:
// the tables show the Investing sheet's figures as Excel stored them; a box
// is saved when left and the figures follow; refusals; the banner for each
// state of the investment check; Show the detail; once settled, counted from
// today with dates and a month-end's ETFs; a paid-off loan; and the
// workbook's figures offered once (D49). Files are kept in memory; "today"
// is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize, storedMonthEnd } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { rateToPercent, settle } from '../src/data/purchase'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import { wholeDollars } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { madeUp as workbook, MADE_UP_FILES, type Variant } from './helpers/made-up'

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

function madeUp(variant: Variant = 'base'): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES[variant]))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0, TODAY)
}

async function show(budget: BudgetFile | string = madeUp()) {
  store = memoryStore({ 'budget.json': typeof budget === 'string' ? budget : serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start="investing" store={store} loaded={loaded} saveDelay={0} />))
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
const rows = (id: string) => [...card(id)!.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent ?? ''))
const banner = () => host.querySelector('[aria-label="Investment check"]')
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

describe.each<Variant>(['base', 'ready'])('the Investing page before settlement (%s)', (variant) => {
  const wb = workbook(variant)
  const f = (ref: string) => wholeDollars(wb.figure(ref))

  it("shows the Investing sheet's figures as Excel stored them", async () => {
    await show(madeUp(variant))
    expect(field('investing-monthly').value).toBe(String(wb.input('Investing!B7')))
    expect(field('investing-return').value).toBe(`${rateToPercent(wb.input('Investing!B6') as number)}%`)
    expect(card('projections')!.textContent).toContain(`$${(wb.input('Investing!B7') as number).toLocaleString('en-AU')} a month into ETFs`)
    expect(rows('projections')).toEqual(
      [13, 14, 15, 16].map((r) => [`${wb.input(`Investing!A${r}`)} years`, f(`Investing!B${r}`), f(`Investing!D${r}`), f(`Investing!C${r}`), f(`Investing!E${r}`), f(`Investing!F${r}`)]),
    )
    const net = (a: string, b: string) => wholeDollars(wb.figure(a) - wb.figure(b))
    const ahead = (r: number) => {
      const adv = wb.figure(`Investing!F${r}`)
      return `${adv > 0 ? 'ETFs first' : 'Loan first'}, by $${Math.round(Math.abs(adv)).toLocaleString('en-AU')}`
    }
    expect(rows('etfs-or-loan')).toEqual(
      [21, 22, 23, 24].map((r) => [`${wb.figure(`Investing!A${r}`)} years`, net(`Investing!B${r}`, `Investing!C${r}`), net(`Investing!D${r}`, `Investing!E${r}`), ahead(r)]),
    )
    expect(host.textContent).toContain('Counted from settlement')
  })
})

describe('the boxes', () => {
  it('a box is saved when left, and the figures follow', async () => {
    await show()
    const before = rows('projections')[0][2]
    type(field('investing-return'), '7.5')
    await leave(field('investing-return'))
    expect(saved().investing.annualReturn).toBe(0.075)
    expect(field('investing-return').value).toBe('7.5%')
    expect(rows('projections')[0][2]).not.toBe(before)
    type(field('investing-monthly'), '')
    await leave(field('investing-monthly'))
    expect(saved().investing.monthly).toBeNull()
    expect(card('projections')!.textContent).toContain('$0 a month into ETFs')
  })

  it("refuses what a box can't hold, saving nothing", async () => {
    await show()
    const was = saved().investing
    type(field('investing-return'), '150')
    await leave(field('investing-return'))
    expect(host.textContent).toContain('A return from −99% to 100% a year.')
    type(field('investing-return'), 'lots')
    expect(host.textContent).toContain('A percentage, like 6.5.')
    type(field('investing-monthly'), '-5')
    await leave(field('investing-monthly'))
    expect(host.textContent).toContain('An amount can’t be below zero.')
    expect(saved().investing).toEqual(was)
  })
})

describe('the banner', () => {
  it('Build reserve: not yet, with how far away the reserve is', async () => {
    await show()
    expect(banner()!.textContent).toContain('The investment check says Build reserve')
    // The base workbook tracks the Frugal plan.
    expect(banner()!.textContent).toMatch(/About \d+ months? away on Frugal\./)
    await click(button('See the money order', banner()!))
    expect(host.querySelector('h1')!.textContent).toBe('Money order')
  })

  it('Ready: no banner; on the Emergency plan, it never invests', async () => {
    await show(madeUp('ready'))
    expect(banner()).toBeNull()
    const emergency = madeUp('ready')
    emergency.settings.trackingPlan = 'emergency'
    act(() => root.unmount())
    root = createRoot(host)
    await show(emergency)
    expect(banner()!.textContent).toContain('The Emergency plan, the one being tracked, never invests')
  })

  it('Funding gap: the purchase isn’t funded', async () => {
    const b = madeUp()
    b.purchase.price = null
    await show(b)
    expect(banner()!.textContent).toContain('Funding gap')
    // With no price there's no loan either: both sides are the same.
    expect(card('etfs-or-loan')!.textContent).toContain('There’s no loan to pay off, so both are the same')
  })
})

describe('ETFs first or loan first', () => {
  it('Show the detail opens the ETFs and what’s owed behind each figure', async () => {
    const wb = workbook()
    await show()
    expect(rows('etfs-or-loan').flat().join(' ')).not.toContain('owed')
    await click(button('Show the detail'))
    const first = rows('etfs-or-loan')[0]
    expect(first[1]).toContain(`${wholeDollars(wb.figure('Investing!B21'))} less ${wholeDollars(wb.figure('Investing!C21'))} owed`)
    expect(first[2]).toContain(`${wholeDollars(wb.figure('Investing!D21'))} less ${wholeDollars(wb.figure('Investing!E21'))} owed`)
    await click(button('Hide the detail'))
    expect(rows('etfs-or-loan').flat().join(' ')).not.toContain('owed')
  })

  it('says when loan first clears the loan, and who’s ahead after 30 years', async () => {
    await show()
    const text = card('etfs-or-loan')!.textContent!
    expect(text).toMatch(/until it’s paid off \(after \d+ years( \d+ months?)?\)/)
    expect(text).toMatch(/After 30 years, ETFs first is ahead by \$[\d,]+\./)
  })
})

describe('once settled, from today (D100)', () => {
  it('counts from this month, dates each period, and starts from the newest month-end’s ETFs', async () => {
    const b = settle(madeUp(), SETTLED, TODAY, T0)
    // The workbook's month-ends, their ETFs blanked, and one in April with ETFs: the newest up to May with a figure.
    b.monthEnds = b.monthEnds.filter((m) => m.month !== '2027-04').map((m) => ({ ...m, etfs: null }))
    b.monthEnds.push(storedMonthEnd({ month: '2027-04', property: null, loan: null, cash: null, etfs: 3210, super: null, otherDebts: null }, 'april', T0))
    await show(b)
    expect(host.textContent).toContain('Counted from today (May 2027)')
    // Settled on the 14th; on 10 May, May's repayment is still to come: month 1 is May, and 60 repayments end in April 2032.
    expect(rows('projections')[0][0]).toBe('5 yearsApr 2032')
    expect(rows('etfs-or-loan')[3][0]).toBe('30 yearsApr 2057')
    expect(card('assumptions')!.textContent).toContain('Net worth, end of Apr 2027')
    expect(card('assumptions')!.textContent).toContain('$3,210')
    expect(card('etfs-or-loan')!.textContent).toMatch(/until it’s paid off \([A-Z][a-z]{2} \d{4}\)/)
  })

  it('a paid-off loan says so instead of comparing', async () => {
    await show(settle(madeUp(), { ...SETTLED, loan: 1000, repayment: 600 }, TODAY, T0))
    expect(card('etfs-or-loan')!.textContent).toContain('The loan is paid off as scheduled')
    expect(rows('projections')).toHaveLength(4)
  })
})

describe("the workbook's Investing figures, offered once (D49)", () => {
  /** A budget.json from before step 15: imported, with no Investing boxes. */
  const beforeStep15 = () => {
    const o = JSON.parse(serialize(madeUp()))
    delete o.investing
    return JSON.stringify(o, null, 2) + '\n'
  }

  it('brings them in after a preview', async () => {
    await show(beforeStep15())
    expect(field('investing-return').value).toBe('')
    expect(host.textContent).toContain('Bring in the Investing sheet?')
    const input = host.querySelector<HTMLInputElement>('[data-testid="investing-file"]')!
    const file = new File([new Uint8Array(readFileSync(MADE_UP_FILES.base))], 'made-up-budget.xlsx')
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await wait()
    expect(dialog()!.textContent).toContain('Return after tax and fees, a year6.25%')
    expect(dialog()!.textContent).toContain('Each month$450')
    await click(button('Bring them in', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().investing).toMatchObject({ annualReturn: 0.0625, monthly: 450, offered: true })
    expect(field('investing-return').value).toBe('6.25%')
    expect(host.textContent).not.toContain('Bring in the Investing sheet?')
  })

  it('"No thanks" answers it for good', async () => {
    await show(beforeStep15())
    await click(button('No thanks'))
    expect(host.textContent).not.toContain('Bring in the Investing sheet?')
    expect(saved().investing.offered).toBe(true)
  })
})
