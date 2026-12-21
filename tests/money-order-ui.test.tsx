// @vitest-environment happy-dom
// The Money order page (step 10, D75–D76), on the made-up workbooks' budgets:
// the investment check at each of its steps, this month step by step for the
// tracking plan, the reserve's card, and the ledger (newest first, the opening
// balance last), with adding, changing and deleting an entry. Files are kept
// in memory; "today" is the dev copy's pretend date. The figures are the
// engine's (tested against Excel in engine-workbook.test.ts), so this tests
// the screen.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { App } from '../src/ui/App'
import { entryDate } from '../src/ui/MoneyOrder'
import { dollars } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-05-10'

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

/** A made-up workbook's budget: base says Build reserve, ready says Ready (D36). Frugal is tracked. */
function madeUp(variant: 'base' | 'ready' = 'base'): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES[variant]))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}

async function show(budget: BudgetFile = madeUp()) {
  store = memoryStore({ 'budget.json': serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start="money-order" store={store} loaded={loaded} saveDelay={0} />))
  await settle()
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await settle()
}
const button = (name: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name || b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
/** What's read out: each piece of text spaced from the next, without what's hidden from a screen reader (the step numbers). */
const text = (el: Element): string => {
  const parts: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.textContent ?? '')
    else if (n.nodeType === 1 && (n as Element).getAttribute('aria-hidden') !== 'true') n.childNodes.forEach(walk)
  }
  walk(el)
  return parts.join(' ').replace(/\s+/g, ' ').replace(/ ([.,:)])/g, '$1').replace(/\( /g, '(').trim()
}
const card = (heading: string) => {
  const h = [...host.querySelectorAll('h2')].find((x) => x.textContent === heading)
  if (!h) throw new Error(`no ${heading} card`)
  return h.closest('section')!
}
const steps = (heading: string) => [...card(heading).querySelectorAll('li')].map(text)
const ledger = () => [...card('Reserve ledger').querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(text))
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
const figuresOf = (b: BudgetFile) => runBudget(toInputs(b))

describe('the Money order page', () => {
  it('Build reserve: the check at its second step, the step by step for the tracking plan, the reserve', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    const flow = f.cashFlow.frugal
    expect(f.investmentCheck).toBe('Build reserve')
    await show(b)
    expect(host.querySelector('h1')!.textContent).toBe('Money order')
    expect(text(host.querySelector('.page-tools')!)).toBe("After the bills, what's left goes in this order. Shown for the Frugal plan, the one being tracked.")

    const check = card('Investment check')
    expect(text(check.querySelector('.card-head')!)).toBe('Investment check Build reserve')
    expect(check.querySelector('[aria-current="step"]')!.textContent).toContain('Build reserve · now')
    expect(steps('Investment check')).toEqual([
      'No funding gap (done) Done: the purchase is funded.',
      'Build reserve · now Until it covers 4 months. Nothing goes to ETFs or extra repayments yet.',
      `Ready ETFs and extra repayments start. About ${f.reserve.monthsToTarget.frugal} months away on Frugal.`,
    ])

    expect(text(card('This month, step by step').querySelector('.sub')!)).toBe(`${dollars(flow.leftBeforeTransfers)} left before transfers`)
    expect(steps('This month, step by step')).toEqual([
      `Cash buffer Stays in the everyday account ${dollars(750)}`,
      `Emergency reserve Into the reserve, until it’s full ${dollars(flow.reserveTopUp)}`,
      'ETFs Once Ready waits',
      'Extra loan repayment Once Ready waits',
      `Cash left after transfers In the everyday account, the buffer included ${dollars(flow.cashLeft)}`,
    ])

    const reserve = card('Emergency reserve')
    expect(text(reserve)).toContain(`${dollars(f.reserve.balance)} of ${dollars(f.reserve.target)}`)
    expect(text(reserve)).toContain(`The target is 4 months of the Emergency plan's spending, mortgage included: 4 × ${dollars(f.expenses.emergency.total)}.`)
  })

  it('Ready: ETFs and extra repayments go on; the reserve is full', async () => {
    const b = madeUp('ready')
    const flow = figuresOf(b).cashFlow.frugal
    await show(b)
    expect(text(card('Investment check').querySelector('.card-head')!)).toBe('Investment check Ready')
    expect(steps('Investment check')[1]).toBe('Build reserve (done) Done: the reserve covers 4 months of Emergency spending.')
    expect(steps('Investment check')[2]).toBe(`Ready · now Now: ${dollars(flow.etf)} to ETFs and ${dollars(flow.extraRepayment)} in extra repayments a month, on Frugal.`)
    expect(steps('This month, step by step').slice(1, 4)).toEqual([
      'Emergency reserve Full: nothing more needed full',
      `ETFs Up to the ETF target ${dollars(flow.etf)}`,
      `Extra loan repayment From what’s left, up to its target ${dollars(flow.extraRepayment)}`,
    ])
  })

  it('Funding gap: the check at its first step, and nothing moves on', async () => {
    const b = madeUp()
    await show({ ...b, purchase: { ...b.purchase, price: null } })
    expect(text(card('Investment check').querySelector('.card-head')!)).toBe('Investment check Funding gap')
    expect(steps('Investment check')[0]).toBe(
      "Funding gap · now Some of the purchase's figures are blank or out of range, so it can't be checked. Nothing goes to the reserve, ETFs or extra repayments yet. Open the Purchase page",
    )
    expect(steps('This month, step by step')[1]).toBe('Emergency reserve Once the purchase is funded waits')
    // The way to fix it (step 11).
    await click(button('Open the Purchase page'))
    expect(host.querySelector('h1')!.textContent).toBe('Purchase')
  })

  it("the Emergency plan never invests; a plan that leaves nothing for the reserve says it's paused", async () => {
    const b = madeUp()
    await show({ ...b, settings: { ...b.settings, trackingPlan: 'emergency' } })
    expect(steps('This month, step by step').slice(2, 4)).toEqual(['ETFs The Emergency plan never invests never', 'Extra loan repayment The Emergency plan never pays extra never'])
    act(() => root.unmount())
    root = createRoot(host)
    // A buffer above what's left: nothing reaches the reserve.
    await show({ ...b, settings: { ...b.settings, cashBuffer: 99999 } })
    expect(steps('Investment check')[2]).toBe("Ready ETFs and extra repayments start once the reserve is full. Frugal leaves nothing for it each month, so that's paused.")
    expect(text(card('This month, step by step'))).toContain('Less is left before transfers than the cash buffer')
  })

  it('the ledger: newest first with the running balance, the opening balance last', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show(b)
    // The made-up ledger: Jan 1,180 in; Feb 1,150; Mar 920 in and 350 out; Apr 1,000 (Reserve rows 21 to 24).
    expect(ledger()).toEqual([
      ['Apr 2027', 'Top-up', '+1,000.00', '15,900.00'],
      ['Mar 2027', 'Top-up', '+920.00 −350.00', '14,900.00'],
      ['Feb 2027', 'Top-up', '+1,150.00', '14,330.00'],
      ['Jan 2027', 'Top-up', '+1,180.00', '13,180.00'],
      ['At settlement', 'Opening balance cash kept at settlement', '+12,000.00', '12,000.00'],
    ])
    expect(f.reserve.balance).toBeCloseTo(15900, 6)
  })

  it('adds an entry: the balance, the check and the ledger move', async () => {
    const b = madeUp()
    const remaining = figuresOf(b).reserve.remaining
    await show(b)
    await click(button('Add an entry'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Add a reserve entry')
    expect(field('reserve-date').value).toBe(TODAY)
    // Nothing typed: it says what's needed, and nothing is saved.
    await click(button('Add', dialog()!))
    expect(text(dialog()!)).toContain('An amount is needed.')
    type(field('reserve-what'), 'Made-up top-up')
    type(field('reserve-amount'), (Math.ceil(remaining * 100) / 100).toFixed(2))
    type(field('reserve-date'), '2027-05-11')
    await click(button('Add', dialog()!))
    expect(text(dialog()!)).toContain('Not after today')
    type(field('reserve-date'), '2027-05-09')
    await click(button('Add', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().reserve.at(-1)).toMatchObject({ date: '2027-05-09', what: 'Made-up top-up', cashOut: 0 })
    expect(ledger()[0].slice(0, 2)).toEqual(['9 May 2027', 'Made-up top-up'])
    expect(text(card('Investment check').querySelector('.card-head')!)).toBe('Investment check Ready')
  })

  it('adds a withdrawal for a whole month', async () => {
    await show()
    await click(button('Add an entry'))
    await click(button('A whole month', dialog()!))
    expect(field('reserve-date').type).toBe('month')
    expect(field('reserve-date').value).toBe('2027-05')
    type(field('reserve-amount'), '250')
    await click(button('Out', dialog()!))
    await click(button('Add', dialog()!))
    expect(saved().reserve.at(-1)).toMatchObject({ date: '2027-05', what: '', cashIn: 0, cashOut: 250 })
    expect(ledger()[0]).toEqual(['May 2027', 'Withdrawal', '−250.00', '15,650.00'])
  })

  it('changes and deletes an entry, asking first', async () => {
    await show()
    await click(button('Apr 2027'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Reserve entry')
    expect(button('A whole month', dialog()!).getAttribute('aria-pressed')).toBe('true')
    expect(field('reserve-date').value).toBe('2027-04')
    expect(field('reserve-amount').value).toBe('1000')
    type(field('reserve-amount'), '1100')
    await click(button('Save', dialog()!))
    expect(saved().reserve.find((e) => e.date === '2027-04')).toMatchObject({ cashIn: 1100, cashOut: 0 })

    await click(button('Apr 2027'))
    await click(button('Delete entry', dialog()!))
    await click(button('Keep it', dialog()!))
    expect(saved().reserve).toHaveLength(4)
    await click(button('Delete entry', dialog()!))
    const id = saved().reserve.find((e) => e.date === '2027-04')!.id
    await click(button('Delete', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().reserve).toHaveLength(3)
    expect(saved().removed.at(-1)).toMatchObject({ id, list: 'reserve' })
  })

  it('a workbook row with cash in and out shows its difference, and stays as it is when saved unchanged', async () => {
    await show()
    await click(button('Mar 2027'))
    expect(field('reserve-amount').value).toBe('570')
    expect(button('In', dialog()!).getAttribute('aria-pressed')).toBe('true')
    expect(text(dialog()!)).toContain('this row has 920.00 in and 350.00 out')
    type(field('reserve-what'), 'Made-up note')
    await click(button('Save', dialog()!))
    expect(saved().reserve.find((e) => e.date === '2027-03')).toMatchObject({ what: 'Made-up note', cashIn: 920, cashOut: 350 })
  })

  it('a workbook row in cents keeps its figures when saved unchanged; a problem is always said', async () => {
    const b = madeUp()
    await show({ ...b, reserve: [...b.reserve, { id: 'cents', changed: T0, date: '2027-05', what: '', cashIn: 100.1, cashOut: 50.05 }, { id: 'odd', changed: T0, date: '2027-05', what: 'Odd', cashIn: 333.3333, cashOut: 10 }] })
    const row = (what: string) => [...card('Reserve ledger').querySelectorAll('tbody tr')].find((tr) => tr.textContent?.startsWith('May 2027') && tr.textContent.includes(what))!
    await click(row('Top-up').querySelector('button')!)
    expect(field('reserve-amount').value).toBe('50.05')
    type(field('reserve-what'), 'Made-up note')
    await click(button('Save', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().reserve.find((e) => e.id === 'cents')).toMatchObject({ what: 'Made-up note', cashIn: 100.1, cashOut: 50.05 })
    // Finer than cents (a workbook formula's result): Save says why, by the amount.
    await click(row('Odd').querySelector('button')!)
    await click(button('Save', dialog()!))
    expect(dialog()).not.toBeNull()
    expect(text(dialog()!)).toContain('Dollars and cents: at most two decimals.')
  })

  it('switching between a day and a whole month keeps the month chosen', async () => {
    await show()
    await click(button('Add an entry'))
    type(field('reserve-date'), '2027-03-15')
    await click(button('A whole month', dialog()!))
    expect(field('reserve-date').value).toBe('2027-03')
    type(field('reserve-date'), '2027-02')
    await click(button('A day', dialog()!))
    expect(field('reserve-date').value).toBe('2027-02-01')
  })

  it("says what's already moved this month, a target of 1 month, and the Emergency plan at Build reserve", async () => {
    const b = madeUp()
    await show({ ...b, settings: { ...b.settings, reserveMonths: 1, trackingPlan: 'emergency' }, reserve: [...b.reserve, { id: 'may', changed: T0, date: '2027-05-02', what: '', cashIn: 300, cashOut: 0 }] })
    expect(text(card('This month, step by step'))).toContain('Already moved into the reserve this month: $300.')
    expect(text(card('Emergency reserve'))).toContain('The target is 1 month of the Emergency plan')
    act(() => root.unmount())
    root = createRoot(host)
    await show({ ...b, settings: { ...b.settings, trackingPlan: 'emergency' } })
    expect(steps('Investment check')[2]).toBe('Ready The Emergency plan never invests or pays extra, so nothing goes on once the reserve is full.')
  })

  it('says to start with the workbook while the budget is empty', async () => {
    await show(emptyBudget('2027-01-01', T0))
    expect(text(host.querySelector('main')!)).toContain('Start by importing your workbook')
  })

  it('shows a day or a whole month', () => {
    expect(entryDate('2027-03-15')).toBe('15 Mar 2027')
    expect(entryDate('2027-03')).toBe('Mar 2027')
  })
})
