// @vitest-environment happy-dom
// Step 8 on screen: Tracking's "Budget vs actual" card (as the canvas's
// Tracking board), the month and the year to date, marking a month complete
// (asking first when some of it is Not sorted) and not complete (D68), a
// person's view (D40), and Mortgage as what a transaction is (D66). The made-up
// workbook stands in for Riley's budget; the transactions are made up here;
// files are kept in memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPartner, emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import { emptyYear, serializeYear } from '../src/data/transactions-file'
import type { BudgetFile, Transaction } from '../src/data/types'
import { App } from '../src/ui/App'
import { span } from '../src/ui/BudgetVsActual'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-02-20'
const ACC = 'acc-everyday'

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

/** The made-up workbook's budget (Frugal tracked), with one Shared everyday account. */
function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  const b = importInto(emptyBudget('2027-01-01', T0), r.read, T0)
  return { ...b, accounts: [{ id: ACC, changed: T0, name: 'Made-up Everyday', owner: 'shared', kind: 'everyday', imported: false }] }
}
const lineId = (b: BudgetFile, name: string) => b.lines.find((l) => l.name === name)!.id

let n = 0
const tx = (date: string, cents: number, kind: Transaction['kind'], line: string | null = null): Transaction => ({
  id: `t${++n}`,
  changed: T0,
  date,
  description: `MADE-UP ${n}`,
  cents,
  account: ACC,
  balanceCents: null,
  imported: null,
  kind,
  line,
  sortedBy: null,
})

/** January: pay, the mortgage, two supermarket shops; February: a shop and one Not sorted. */
function transactions(b: BudgetFile): Transaction[] {
  const shop = lineId(b, 'Supermarket')
  return [
    tx('2027-01-02', -293000, 'mortgage'),
    tx('2027-01-05', -40000, 'spending', shop),
    tx('2027-01-12', -30000, 'spending', shop),
    tx('2027-01-15', 724035, 'income'),
    tx('2027-01-20', -10000, 'not-spending'),
    tx('2027-02-04', -70000, 'spending', shop),
    tx('2027-02-06', -4250, 'unsorted'),
  ]
}

async function show(budget: BudgetFile = madeUp()) {
  const year = { ...emptyYear(2027), transactions: transactions(budget) }
  store = memoryStore({ 'budget.json': serialize(budget), 'transactions-2027.json': serializeYear(year) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start="tracking" store={store} loaded={loaded} saveDelay={0} />))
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
const card = () => host.querySelector<HTMLElement>('section[aria-labelledby="vs-actual"]')!
/** Each row of the card: name, plan, actual, difference. */
const cardRows = () =>
  [...card().querySelectorAll('tbody tr, tfoot tr')].map((r) => [r.querySelector('th')!.textContent, ...[...r.querySelectorAll('td')].map((c) => c.textContent)])
const row = (name: string) => cardRows().find((r) => r[0] === name)
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

describe('budget vs actual on Tracking', () => {
  it("shows the month's plan against what happened, with the difference in words", async () => {
    await show()
    await click(button('Previous month'))
    expect(card().querySelector('h2')!.textContent).toBe('Budget vs actual · January')
    expect(card().textContent).toContain('Against the Frugal plan')
    // Frugal's Supermarket is 606.67 a month; 700.00 spent.
    expect(row('Supermarket')).toEqual(['Supermarket', '606.67', '700.00', '93.33 over'])
    expect(row('Pay')).toEqual(['Pay', '7,240.35', '7,240.35', 'on plan'])
    expect(row('Mortgage')).toEqual(['Mortgage', '2,931.06', '2,930.00', '1.06 under'])
    // Not spending never counts; nothing was Not sorted in January.
    expect(row('Not sorted')).toBeUndefined()
    // Then the money order's rows (step 10): the reserve's top-up, Cash left after transfers last.
    expect(cardRows().slice(-3).map((r) => r[0])).toEqual(['Left before transfers', 'Emergency reserve top-up', 'Cash left after transfers'])
    expect(card().textContent).toMatch(/\d+ lines with nothing planned or spent in January not shown/)
  })

  it("the money order's rows: the ledger's top-up, ETFs and extra repayments sorted as them, the cash left (D73, D74)", async () => {
    const b = madeUp()
    // The made-up ledger: January 1,180 in; March 920 in and 350 out. Frugal plans 754.90 a month for the reserve.
    const year = {
      ...emptyYear(2027),
      transactions: [...transactions(b), tx('2027-01-25', -50000, 'etf'), tx('2027-01-26', -20000, 'extra-repayment'), tx('2027-03-02', -10000, 'etf')],
    }
    store = memoryStore({ 'budget.json': serialize(b), 'transactions-2027.json': serializeYear(year) })
    const loaded = await loadBudget(store, '2027-03-20', T0)
    localStorage.setItem(PRETEND_KEY, '2027-03-20')
    await act(async () => root.render(<App start="tracking" store={store} loaded={loaded} saveDelay={0} />))
    await settle()
    await click(button('Previous month'))
    await click(button('Previous month'))
    expect(row('Emergency reserve top-up')).toEqual(['Emergency reserve top-up', '754.90', '1,180.00', '425.10 more'])
    expect(row('ETF contribution')).toEqual(['ETF contribution', '0.00', '500.00', '500.00 more'])
    expect(row('Extra repayment')).toEqual(['Extra repayment', '0.00', '200.00', '200.00 more'])
    const left = Number(row('Left before transfers')![2]!.replace(/,/g, ''))
    expect(row('Cash left after transfers')![2]).toBe((left - 1880).toLocaleString('en-AU', { minimumFractionDigits: 2 }))
    // February: no ETF or extra repayment, so only the reserve's row; March's top-up is its cash in, not less the 350 out (D74).
    await click(button('Next month'))
    expect(row('ETF contribution')).toBeUndefined()
    expect(row('Extra repayment')).toBeUndefined()
    await click(button('Next month'))
    expect(row('Emergency reserve top-up')![2]).toBe('920.00')
  })

  it('marks a month complete, keeping its plan; year to date counts it', async () => {
    await show()
    await click(button('Previous month'))
    await click(button('Mark January complete'))
    expect(dialog()).toBeNull()
    expect(saved().months.map((m) => [m.month, m.plan])).toEqual([['2027-01', 'frugal']])
    expect(card().textContent).toContain('Complete · against the Frugal plan as it was then')
    await click(button('Year to date'))
    expect(card().querySelector('h2')!.textContent).toBe('Budget vs actual · 2027 so far')
    expect(card().textContent).toContain('January complete (1 month)')
    expect(row('Supermarket')).toEqual(['Supermarket', '606.67', '700.00', '93.33 over'])
    expect(card().textContent).toContain('Left before transfers, month by month against plan: January')
  })

  it('asks first when some of the month is Not sorted', async () => {
    await show()
    expect(card().textContent).toContain('1 Not sorted in February: it counts as spending until sorted.')
    expect(row('Not sorted')).toEqual(['Not sorted', '0.00', '42.50', '42.50 over'])
    await click(button('Mark February complete'))
    expect(dialog()!.textContent).toContain('still Not sorted')
    await click(button('Sort them first', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().months).toEqual([])
    await click(button('Mark February complete'))
    await click(button('Mark complete', dialog()!))
    expect(saved().months.map((m) => m.month)).toEqual(['2027-02'])
  })

  it('marks a month not complete again, after asking', async () => {
    await show()
    await click(button('Mark February complete'))
    await click(button('Mark complete', dialog()!))
    await click(button('Mark February not complete'))
    await click(button('Keep it complete', dialog()!))
    expect(saved().months).toHaveLength(1)
    await click(button('Mark February not complete'))
    await click(button('Mark not complete', dialog()!))
    expect(saved().months).toEqual([])
    expect(saved().removed.at(-1)).toMatchObject({ list: 'months' })
  })

  it('year to date with nothing complete says how to start', async () => {
    await show()
    await click(button('Year to date'))
    expect(card().textContent).toContain('No month of 2027 is complete yet')
    expect(card().querySelector('table')).toBeNull()
  })

  it("a person's view: no mortgage, and income less spending", async () => {
    await show(addPartner(madeUp(), 'Partner', T0))
    await click(button('Riley'))
    await click(button('Previous month'))
    expect(row('Mortgage')).toBeUndefined()
    expect(cardRows().at(-1)![0]).toBe('Income less spending')
    expect(row('Emergency reserve top-up')).toBeUndefined()
    expect(row('Cash left after transfers')).toBeUndefined()
    expect(card().textContent).toContain("The mortgage and the money order's transfers are the household's")
  })

  it("a person's view counts only Not sorted in their own and Shared accounts; marking complete asks about every account's", async () => {
    const b = addPartner(madeUp(), 'Partner', T0)
    const partner = b.people.find((p) => p.name === 'Partner')!.id
    // The February Not sorted one moves to the partner's own account.
    const theirs = { ...b, accounts: [...b.accounts, { id: 'acc-theirs', changed: T0, name: 'Theirs', owner: partner, kind: 'everyday' as const, imported: false }] }
    const year = { ...emptyYear(2027), transactions: transactions(theirs).map((t) => (t.kind === 'unsorted' ? { ...t, account: 'acc-theirs' } : t)) }
    store = memoryStore({ 'budget.json': serialize(theirs), 'transactions-2027.json': serializeYear(year) })
    const loaded = await loadBudget(store, TODAY, T0)
    await act(async () => root.render(<App start="tracking" store={store} loaded={loaded} saveDelay={0} />))
    await settle()
    await click(button('Riley'))
    expect(card().textContent).not.toContain('Not sorted in February')
    expect(row('Not sorted')).toBeUndefined()
    await click(button('Mark February complete'))
    expect(dialog()!.textContent).toContain('1 transaction in February is still Not sorted')
  })

  it('says it covers every account when the switch shows one', async () => {
    const b = madeUp()
    await show({ ...b, accounts: [...b.accounts, { id: 'acc-card', changed: T0, name: 'Made-up Card', owner: 'shared', kind: 'credit-card', imported: false }] })
    await click(button('Made-up Card'))
    expect(card().textContent).toContain('Budget vs actual covers every account, not only Made-up Card')
  })

  it('names the complete months, with gaps', () => {
    expect(span(['2027-01'])).toBe('January')
    expect(span(['2027-01', '2027-02', '2027-03', '2027-04'])).toBe('January to April')
    expect(span(['2027-01', '2027-04'])).toBe('January and April')
    expect(span(['2027-01', '2027-03', '2027-04'])).toBe('January, March and April')
  })

  it('offers Mortgage (D66), ETF contribution and Extra repayment (D73) as what a transaction is', async () => {
    await show()
    await click(button('Add a transaction'))
    const options = [...dialog()!.querySelectorAll('option')].map((o) => o.textContent)
    expect(options).toEqual(expect.arrayContaining(['Mortgage', 'ETF contribution', 'Extra repayment']))
  })

  it('is hidden while searching', async () => {
    await show()
    const input = host.querySelector<HTMLInputElement>('#tx-search')!
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      set.call(input, 'MADE-UP')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(host.querySelector('section[aria-labelledby="vs-actual"]')).toBeNull()
  })
})
