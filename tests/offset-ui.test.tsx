// @vitest-environment happy-dom
// Step 17: the offset account on screen (log §34, D115–D120): Settings ›
// Plans and money order's switch, the Loan page's offset sections in place
// of the redraw's, where the offset comes from in each case, adding,
// changing and deleting a balance, the what-if, and Money order's line. On
// the made-up workbook's budget; files kept in memory; "today" is the dev
// copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { changeSettings, emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { offsetFigures } from '../src/data/offset'
import { settle } from '../src/data/purchase'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { App } from '../src/ui/App'
import type { PageId } from '../src/ui/pages'
import { dollars, money } from '../src/ui/money'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-06-10'
const SETTLED = { date: '2027-02-14', loan: 455_000, cashKept: 15_000, rate: 0.0612, repayment: 2_965.4 }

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
const withOffset = (b: BudgetFile) => changeSettings(b, { loanKind: 'offset' }, T0)

async function show(budget: BudgetFile, start: PageId = 'loan') {
  store = memoryStore({ 'budget.json': serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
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
/** An element's words as they read: each piece of text spaced from the next (as loan-ui.test.tsx's). */
const text = (el: Element): string => {
  const parts: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.textContent ?? '')
    else if (n.nodeType === 1 && (n as Element).getAttribute('aria-hidden') !== 'true') n.childNodes.forEach(walk)
  }
  walk(el)
  return parts.join(' ').replace(/\s+/g, ' ').replace(/ ([.,:;)])/g, '$1').trim()
}
const card = (id: string) => host.querySelector(`#${id}`)?.closest('section') ?? null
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
const nav = (name: string) => click([...host.querySelectorAll('nav.side button')].find((b) => b.textContent === name)!)

describe('the loan kind (D115)', () => {
  it("Settings' switch swaps the redraw's sections for the offset's, and back", async () => {
    await show(madeUp(), 'settings')
    expect(button('Redraw').getAttribute('aria-pressed')).toBe('true')
    await click(button('Offset account'))
    expect(saved().settings.loanKind).toBe('offset')
    expect(text(card('plans')!)).toContain('The emergency reserve is kept in it.')

    await nav('Loan and what-ifs')
    expect(card('offset')).not.toBeNull()
    expect(card('add-offset')).not.toBeNull()
    expect(card('pay-extra')).toBeNull()
    expect(host.querySelector('#loan-available')).toBeNull()
    expect(text(host.querySelector('.page-tools')!)).toContain('with an offset account')

    await nav('Settings')
    await click(button('Redraw'))
    expect(saved().settings.loanKind).toBe('redraw')
    await nav('Loan and what-ifs')
    expect(card('offset')).toBeNull()
    expect(card('pay-extra')).not.toBeNull()
    expect(host.querySelector('#loan-available')).not.toBeNull()
  })

  it('Money order says the reserve is kept in the offset', async () => {
    await show(withOffset(madeUp()), 'money-order')
    expect(text(card('reserve')!)).toContain('Kept in the offset account')
  })

  it("…and doesn't with a redraw", async () => {
    await show(madeUp(), 'money-order')
    expect(text(card('reserve')!)).not.toContain('offset')
  })
})

describe('the offset account, before settlement', () => {
  it('is planned: the cash kept at settlement, with no balances to type yet', async () => {
    const b = withOffset(madeUp())
    const f = runBudget(toInputs(b))
    await show(b)
    const offset = card('offset')!
    expect(text(offset)).toContain(`Offset at settlement ${dollars(Math.max(0, f.loan.cashKept))}`)
    expect(text(offset)).toContain('planned: the cash kept at settlement')
    expect(text(offset)).toContain('Once settlement is recorded, add the offset')
    expect(hasButton('Add a balance')).toBe(false)
    expect(text(offset)).not.toContain('Saved so far')
  })

  it('What if I add to the offset?: the amount is saved when left, and the figures follow', async () => {
    const b = withOffset(madeUp())
    await show(b)
    expect(text(card('add-offset')!)).toContain('Type an amount to add each month')
    type(field('offset-add'), '500')
    await leave(field('offset-add'))
    expect(saved().offset.addEachMonth).toBe(500)
    const o = offsetFigures(saved(), runBudget(toInputs(saved())), TODAY)
    const strip = text(card('add-offset')!.querySelector('.result-strip')!)
    expect(strip).toContain('Paid off after')
    expect(strip).toContain('sooner than with the offset as it is')
    expect(strip).toContain(`Interest saved $${money(o.held.results.interestWith - o.added!.results.interestWith)} more`)
    expect(text(card('add-offset')!)).toContain(`With the offset and ${dollars(500)} more a month`)
    // A refused amount isn't saved.
    type(field('offset-add'), '-5')
    await leave(field('offset-add'))
    expect(saved().offset.addEachMonth).toBe(500)
    // The box's own check, as every amount box's (LoanBoxes' readBox).
    expect(text(card('add-offset')!)).toContain('An amount can’t be below zero')
  })

  it("the loan's table shows the offset's months", async () => {
    await show(withOffset(madeUp()))
    await click(button('Show as a table', card('add-offset')!))
    const heads = [...card('add-offset')!.querySelectorAll('th[scope="col"]')].map((th) => th.textContent)
    expect(heads).toEqual(['Year', 'Balance as scheduled', 'Balance with the offset', 'Interest as scheduled', 'Interest with the offset', 'Offset in its last month'])
  })
})

describe('the offset account, once settled', () => {
  const settled = (): BudgetFile => ({ ...withOffset(settle(madeUp(), SETTLED, TODAY, T0)), reserve: [] })

  it("counts the reserve until a balance is typed, then the newest balance", async () => {
    await show(settled())
    const offset = () => text(card('offset')!)
    expect(offset()).toContain(`Offset today ${dollars(15_000)}`)
    expect(offset()).toContain("the emergency reserve's balance")
    expect(offset()).toContain('No balances yet.')
    expect(offset()).toContain('Saved so far')
    expect(offset()).toContain('over 3 repayments, an estimate')

    await click(button('Add a balance'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Add an offset balance')
    type(field('offset-date'), '2027-05-31')
    type(field('offset-amount'), '21400.50')
    await click(button('Add', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().offsetBalances).toMatchObject([{ date: '2027-05-31', amount: 21_400.5 }])
    expect(offset()).toContain(`Offset today ${dollars(21_400.5)}`)
    expect(offset()).toContain('your balance on 31 May 2027')
    expect(offset()).toContain('21,400.50')
  })

  it("refuses a balance before settlement or after today, by its box, and saves nothing", async () => {
    await show(settled())
    await click(button('Add a balance'))
    type(field('offset-date'), '2027-02-01')
    type(field('offset-amount'), '100')
    await click(button('Add', dialog()!))
    expect(text(dialog()!)).toContain('Not before settlement: the offset opens then.')
    type(field('offset-date'), '2027-06-11')
    await click(button('Add', dialog()!))
    expect(text(dialog()!)).toContain('Not after today')
    expect(saved().offsetBalances).toEqual([])
  })

  it('a balance opens from its row to change it, or delete it after asking', async () => {
    const { addOffsetBalance } = await import('../src/data/offset')
    let b = addOffsetBalance(settled(), { date: '2027-04-30', amount: 18_000 }, TODAY, T0)
    b = addOffsetBalance(b, { date: '2027-05-31', amount: 19_250 }, TODAY, T0)
    await show(b)
    // Newest first, with the change since the one before; and the chart, with the settlement's cash and both balances.
    const rows = [...card('offset')!.querySelectorAll('tbody tr')].map((r) => text(r))
    expect(rows).toEqual(['31 May 2027 19,250.00 +1,250.00', '30 Apr 2027 18,000.00 —'])
    expect(card('offset')!.querySelector('svg.loan-chart')).not.toBeNull()
    expect(card('offset')!.querySelector('svg.loan-chart')!.getAttribute('aria-label')).toContain(`At settlement, 14 Feb 2027 ${dollars(15_000)}`)

    await click(button('31 May 2027'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Offset balance')
    type(field('offset-amount'), '19300')
    await click(button('Save', dialog()!))
    expect(saved().offsetBalances.find((x) => x.date === '2027-05-31')!.amount).toBe(19_300)

    await click(button('30 Apr 2027'))
    await click(button('Delete balance', dialog()!))
    await click(button('Keep it', dialog()!))
    expect(saved().offsetBalances).toHaveLength(2)
    await click(button('Delete balance', dialog()!))
    await click(button('Delete', dialog()!))
    expect(saved().offsetBalances.map((x) => x.date)).toEqual(['2027-05-31'])
    expect(saved().removed.at(-1)!.list).toBe('offsetBalances')
  })

  it("the figures at the top are the loan with the offset, and At a month you choose shows the offset as it is", async () => {
    const { changeLoanWhatIf } = await import('../src/data/loan')
    const { changeOffsetAdd } = await import('../src/data/offset')
    const b = changeOffsetAdd(changeLoanWhatIf(settled(), { inspectMonth: 12 }, TODAY, T0), 1_000, T0)
    const o = offsetFigures(b, runBudget(toInputs(b)), TODAY)
    await show(b)
    const stat = (name: string) => [...host.querySelectorAll('.stat')].find((s) => s.querySelector('h2')!.textContent === name)!
    expect(stat('Paid off').querySelector('.sub')!.textContent).toBe('with the offset as it is')
    // What's owed with the offset, the same loan as Paid off and the offset card's "owed now".
    expect(stat('Loan balance').querySelector('.headline')!.textContent).toBe(dollars(o.owedNow))
    expect(stat('Loan balance').querySelector('.sub')!.textContent).toBe('after 3 repayments, with the offset, an estimate')
    const look = text(card('look-at')!)
    expect(look).toContain(`Owed at the end of Feb 2028 $${money(o.held.rows[11].closing)}`)
    expect(look).toContain(`The offset then $${money(o.held.rows[11].offset)}`)
    expect(look).toContain(`isn't counted here`)
    // The what-if's breakdown: each saving beside the interest it comes from.
    const rows = [...card('add-offset')!.querySelectorAll('.breakdown > div')].map((d) => text(d))
    expect(rows).toEqual([
      `Interest as scheduled · no offset ${money(o.held.results.interestWithout)}`,
      `Interest with the offset · as it is ${money(o.held.results.interestWith)}`,
      `Interest saved · by the offset as it is ${money(o.held.results.interestSaved)}`,
      `Interest with the offset and more · ${dollars(1_000)} more a month ${money(o.added!.results.interestWith)}`,
      `Interest saved · with ${dollars(1_000)} more a month ${money(o.added!.results.interestSaved)}`,
    ])
  })
})
