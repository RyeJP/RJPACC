// @vitest-environment happy-dom
// Step 12: the Loan and what-ifs page (D84–D87), on the made-up workbooks'
// budgets: its figures are the Redraw sheet's as Excel stored them; a box is
// saved when left, and the figures follow; the chart's table view; once
// settled, months are dates; the workbook's Redraw figures offered once
// (D49). Files are kept in memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { settle } from '../src/data/purchase'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { runBudget, scheduledToday, scheduleMonth } from '../src/engine'
import { App } from '../src/ui/App'
import { duration } from '../src/ui/Loan'
import { dollars, money } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { madeUp as workbook, MADE_UP_FILES } from './helpers/made-up'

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

function madeUp(file: string = MADE_UP_FILES.base): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(file))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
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
const hasButton = (name: string) => [...host.querySelectorAll('button')].some((b) => b.textContent === name)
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
/** One of the four figures at the top: its value and note. */
const stat = (name: string) => {
  const h = [...host.querySelectorAll('.stat h2')].find((x) => x.textContent === name)
  if (!h) throw new Error(`no ${name} figure`)
  const s = h.closest('.stat')!
  return { value: s.querySelector('.headline')!.textContent, note: s.querySelector('.sub')!.textContent }
}
/** A worked-out figure in the breakdown, by its name. */
const figure = (name: string): string => {
  const row = [...host.querySelectorAll('.breakdown > div')].find((d) => d.querySelector('dt')!.textContent!.startsWith(name))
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

describe('Loan and what-ifs, before settlement', () => {
  it("shows the Redraw sheet's figures as Excel stored them", async () => {
    const wb = workbook()
    await show()
    expect(host.querySelector('h1')!.textContent).toBe('Loan and what-ifs')
    expect(stat('Loan balance')).toEqual({ value: dollars(wb.figure('Redraw!B6')), note: 'the estimate, at settlement' })
    expect(stat('Interest rate').value).toBe('5.89%')
    expect(stat('Repayment')).toEqual({ value: dollars(wb.figure('Redraw!B10')), note: 'a month, principal and interest' })
    expect(stat('Paid off')).toEqual({ value: 'After 25 years', note: 'as scheduled' })
    expect(field('loan-extra').value).toBe(String(wb.input('Redraw!B11')))
    expect(field('loan-redraw').value).toBe(String(wb.input('Redraw!B13')))
    expect(field('loan-redraw-in').value).toBe(String(wb.input('Redraw!B12')))
    expect(figure('Interest as scheduled')).toBe(money(wb.figure('Redraw!B17')))
    expect(figure('Interest with extras')).toBe(money(wb.figure('Redraw!B18')))
    expect(figure('Interest saved')).toBe(money(wb.figure('Redraw!B19')))
    expect(figure('Extra paid')).toBe(money(wb.figure('Redraw!B20')))
    expect(figure('Redraw received')).toBe(money(wb.figure('Redraw!B21')))
    const strip = text(host.querySelector('.result-strip')!)
    expect(strip).toContain(`${duration(wb.result('Redraw!B22') as number)} sooner`)
    expect(strip).toContain(`$${money(wb.figure('Redraw!B19'))}`)
    const look = text(host.querySelector('#look-at')!.closest('section')!)
    expect(look).toContain(`Debt at the end of month ${wb.input('Redraw!B14')} $${money(wb.figure('Redraw!B23'))}`)
    expect(look).toContain(`Redraw left then $${money(wb.figure('Redraw!B24'))}`)
    // Imported with the workbook: no offer.
    expect(hasButton('Choose the workbook…')).toBe(false)
  })

  it('the Ready workbook: a later balance, the lender\'s minimum and months left (D86)', async () => {
    const wb = workbook('ready')
    await show(madeUp(MADE_UP_FILES.ready))
    expect(stat('Loan balance')).toEqual({ value: dollars(wb.input('Redraw!B5') as number), note: 'the later balance' })
    expect(stat('Repayment').note).toBe("a month, the lender's minimum")
    expect(field('loan-later').value).toBe('448213.37')
    expect(field('loan-minimum').value).toBe('3015')
    expect(field('loan-months').value).toBe('276')
    expect(figure('Interest saved')).toBe(money(wb.figure('Redraw!B19')))
  })

  it('a box is saved when left, and the figures follow', async () => {
    await show()
    type(field('loan-extra'), '1,000')
    expect(saved().loan.extraPerMonth).toBe(345)
    await leave(field('loan-extra'))
    expect(saved().loan.extraPerMonth).toBe(1000)
    const f = runBudget(toInputs(saved())).schedule.results
    expect(figure('Extra paid')).toBe(money(f.extraPaid))
    type(field('loan-extra'), '')
    await leave(field('loan-extra'))
    expect(saved().loan.extraPerMonth).toBeNull()
    // The redraw alone adds to the loan at the same repayment, so it's still owed at the term's end (Redraw B25, "Check term").
    expect(text(host.querySelector('.result-strip')!)).toContain('Not paid off within the term')
    expect(figure("Still owed at the term's end")).toBe(money(runBudget(toInputs(saved())).schedule.results.unpaidAtEnd))
  })

  it('a box that can\'t hold what\'s typed says so and saves nothing', async () => {
    await show()
    type(field('loan-redraw-in'), '18.5')
    await leave(field('loan-redraw-in'))
    expect(text(field('loan-redraw-in').closest('.field')!)).toContain('A whole number of months, like 240')
    type(field('loan-redraw-in'), '400')
    await leave(field('loan-redraw-in'))
    expect(text(field('loan-redraw-in').closest('.field')!)).toContain('A whole number of months, 1 to 360')
    expect(saved().loan.redrawMonth).toBe(18)
  })

  it("each blank box says what it's worked out from", async () => {
    await show()
    const s = runBudget(toInputs(madeUp())).schedule
    expect(text(field('loan-later').closest('.field')!)).toContain(`Blank: from the loan, $${money(s.start.balance)}`)
    expect(text(field('loan-months').closest('.field')!)).toContain("Blank: the loan's term, 300 months")
    expect(text(field('loan-minimum').closest('.field')!)).toContain(`Blank: worked out, $${money(s.start.payment)}`)
  })

  it('the chart swaps for a table by year, or every month', async () => {
    await show()
    expect(host.querySelector('svg.loan-chart')).not.toBeNull()
    await click(button('Show as a table'))
    const rows = () => [...host.querySelectorAll('.loan-table tbody tr')]
    expect(rows()).toHaveLength(25)
    expect(text(rows()[0].querySelector('th')!)).toBe('Year 1')
    const s = runBudget(toInputs(madeUp())).schedule
    expect(text(rows()[4])).toContain(money(s.rows[59].closing))
    await click(button('Every month'))
    expect(rows()).toHaveLength(300)
    expect(text(rows()[17].querySelector('th')!)).toBe('Month 18')
    expect(text(rows()[17])).toContain(money(s.rows[17].redraw))
    await click(button('Show as a chart'))
    expect(host.querySelector('svg.loan-chart')).not.toBeNull()
  })

  it('an empty budget says to start by importing', async () => {
    await show(emptyBudget('2027-01-01', T0))
    expect(text(host.querySelector('main')!)).toContain('Start by importing your workbook')
  })
})

describe('Loan and what-ifs, once settled (D84, D87)', () => {
  const SETTLED = { date: '2027-02-14', loan: 455000, cashKept: 12000, rate: 0.0612, repayment: 2965.4 }

  it("counts from the settlement: the bank's repayment, the balance today, and months as dates", async () => {
    const b = settle(madeUp(), SETTLED, TODAY, T0)
    await show(b)
    const s = runBudget(toInputs(b)).schedule
    expect(s.start.firstMonth).toBe('2027-03')
    expect(text(host.querySelector('.page-tools')!)).toContain('Home loan · settled 14 Feb 2027 · $455,000.00 over 25 years')
    const now = scheduledToday(s, TODAY)!
    // March's and April's are made; May's falls on the 14th, after today (the 10th).
    expect(now.repayments).toBe(2)
    expect(stat('Loan balance')).toEqual({ value: dollars(now.balance), note: 'after 2 repayments, as scheduled' })
    expect(stat('Interest rate')).toEqual({ value: '6.12%', note: "the settlement's" })
    expect(stat('Repayment')).toEqual({ value: dollars(2965.4), note: "a month, the bank's" })
    expect(stat('Paid off').value).toMatch(/^[A-Z][a-z]{2} \d{4}$/)
    // Month 18 is August 2028; the look-at month 60 is February 2032.
    expect(field('loan-redraw-in').type).toBe('month')
    expect(field('loan-redraw-in').value).toBe(scheduleMonth(s.start, 18))
    expect(field('loan-redraw-in').value).toBe('2028-08')
    expect(text(host.querySelector('#look-at')!.closest('section')!)).toContain('Debt at the end of Feb 2032')
  })

  it('a month chosen is saved when the box is left, kept as its number from month 1', async () => {
    await show(settle(madeUp(), SETTLED, TODAY, T0))
    const picker = field('loan-redraw-in')
    type(picker, '2027-12')
    expect(saved().loan.redrawMonth).toBe(18)
    await leave(picker)
    expect(saved().loan.redrawMonth).toBe(10)
  })

  // A month before the first repayment ("From Mar 2027, the first repayment") is checked in Edge with
  // look.mjs: happy-dom empties a month box typed below its minimum, where Chromium keeps it.

  it("a later balance asks for its month, and starts after it over what's left of the term", async () => {
    await show(settle(madeUp(), SETTLED, TODAY, T0))
    expect(host.querySelector('#loan-later-at')).toBeNull()
    type(field('loan-later'), '440000')
    await leave(field('loan-later'))
    const at = field('loan-later-at')
    expect(at.min).toBe('2027-02')
    expect(at.max).toBe('2027-05')
    type(at, '2027-04')
    await leave(at)
    expect(saved().loan.laterBalanceAsAt).toBe('2027-04')
    // Redraw in stays on August 2028, now month 16 from May 2027 (D84).
    expect(saved().loan.redrawMonth).toBe(16)
    expect(field('loan-redraw-in').value).toBe('2028-08')
    const s = runBudget(toInputs(saved())).schedule
    expect(s.start).toMatchObject({ balance: 440000, firstMonth: '2027-05', months: 298, monthsFrom: 'rest-of-term' })
    expect(text(field('loan-months').closest('.field')!)).toContain("what's left of the term, 298 months")
  })
})

describe("the workbook's Redraw figures, offered once (D49)", () => {
  /** A budget.json from before step 12: imported, with no loan what-if. */
  const beforeStep12 = () => {
    const o = JSON.parse(serialize(madeUp()))
    delete o.loan
    return JSON.stringify(o, null, 2) + '\n'
  }

  it('brings them in after a preview', async () => {
    await show(beforeStep12())
    expect(field('loan-extra').value).toBe('')
    expect(text(host.querySelector('.rule-card')!)).toContain("Bring in the Redraw sheet's figures?")
    const input = host.querySelector<HTMLInputElement>('[data-testid="redraw-file"]')!
    const file = new File([new Uint8Array(readFileSync(MADE_UP_FILES.ready))], 'made-up-budget-ready.xlsx')
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await wait()
    expect(text(dialog()!)).toContain('Months left (Term override in months) 276')
    await click(button('Bring them in', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().loan).toMatchObject({ monthsLeft: 276, lenderMinimum: 3015, offered: true })
    expect(field('loan-months').value).toBe('276')
    expect(hasButton('Choose the workbook…')).toBe(false)
  })

  it('a file that isn\'t the workbook is refused, and nothing changes', async () => {
    await show(beforeStep12())
    const input = host.querySelector<HTMLInputElement>('[data-testid="redraw-file"]')!
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1, 2, 3])], 'notes.xlsx')], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await wait()
    expect(text(dialog()!)).toContain("This file isn't an Excel workbook RJPACC can read")
    await click(button('Close', dialog()!.querySelector('.dialog-foot')!))
    expect(saved().loan.offered).toBe(false)
  })

  it('"No thanks" answers it for good', async () => {
    await show(beforeStep12())
    await click(button('No thanks'))
    expect(hasButton('Choose the workbook…')).toBe(false)
    expect(saved().loan.offered).toBe(true)
  })
})
