// @vitest-environment happy-dom
// The Purchase page and the settlement switch (step 11; D6, D18, D20,
// D77–D80), on the made-up workbook's budget: the page shows the Purchase
// sheet's figures as Excel stored them; changing an estimate moves the check;
// "Settlement has happened…" asks for what happened, starting from the
// estimates, and the page leaves the menu; Money order then shows the
// settlement; Settings shows the page again, hides it, changes the settlement
// and takes it away. Files are kept in memory; "today" is the dev copy's
// pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { settle, showPurchasePage, type SettlementFields } from '../src/data/purchase'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { runBudget } from '../src/engine'
import { App } from '../src/ui/App'
import type { PageId } from '../src/ui/pages'
import { amountText, dollars, money } from '../src/ui/money'
import { workedRepayment } from '../src/ui/SettlementDialog'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { madeUp as workbook, MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-05-10'
const SETTLED: SettlementFields = { date: '2027-02-14', loan: 455000, cashKept: 12500.5, rate: 0.0612, repayment: 2965.4 }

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

/** The made-up workbook's budget (D36): price 545,000 at 5.89% over 25 years, Funded. */
function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}

async function show(budget: BudgetFile = madeUp(), start: PageId = 'purchase') {
  store = memoryStore({ 'budget.json': serialize(budget) })
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
  await settle_()
}

const settle_ = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await settle_()
}
const button = (name: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const hasButton = (name: string, within: ParentNode = host) => [...within.querySelectorAll('button')].some((b) => b.textContent === name)
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const text = (el: Element): string => {
  const parts: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.textContent ?? '')
    else if (n.nodeType === 1 && (n as Element).getAttribute('aria-hidden') !== 'true') n.childNodes.forEach(walk)
  }
  walk(el)
  return parts.join(' ').replace(/\s+/g, ' ').replace(/ ([.,:;)])/g, '$1').replace(/\( /g, '(').trim()
}
const card = (heading: string) => {
  const h = [...host.querySelectorAll('h2')].find((x) => x.textContent === heading)
  if (!h) throw new Error(`no ${heading} card`)
  return h.closest('section')!
}
/** A worked-out figure on the page, by its name. */
const figure = (name: string): string => {
  const row = [...host.querySelectorAll('.breakdown > div')].find((d) => d.querySelector('dt')!.textContent!.startsWith(name))
  if (!row) throw new Error(`no ${name} figure`)
  return row.querySelector('dd')!.textContent!
}
const menu = () => [...host.querySelectorAll('nav button')].map((b) => b.textContent)
const title = () => host.querySelector('h1')!.textContent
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
  await settle_()
}
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

describe('the Purchase page', () => {
  it("shows the estimates, and the Purchase sheet's figures as Excel stored them", async () => {
    const wb = workbook()
    await show()
    expect(title()).toBe('Purchase')
    expect(menu()).toContain('Purchase')
    expect(field('purchase-price').value).toBe('545000')
    expect(field('purchase-rate').value).toBe('5.89')
    expect(field('purchase-termYears').value).toBe('25')
    expect(field('purchase-adjustments').value).toBe('145.60')
    expect(field('purchase-cashToKeep').value).toBe('12000')
    expect(figure('Mortgage required')).toBe(money(wb.figure('Purchase!B6')))
    expect(figure('Loan-to-value ratio')).toBe(`${(wb.figure('Purchase!B10') * 100).toFixed(1)}%`)
    expect(figure('Monthly repayment')).toBe(money(wb.figure('Purchase!B11')))
    expect(figure('Limit remaining')).toBe(money(wb.figure('Purchase!B12')))
    expect(figure('Total costs')).toBe(money(wb.figure('Purchase!B21')))
    expect(figure('Total available')).toBe(money(wb.figure('Purchase!B25')))
    expect(figure('Deposit applied')).toBe(money(wb.figure('Purchase!B26')))
    expect(figure('Cash after settlement')).toBe(money(wb.figure('Purchase!B27')))
    expect(figure('Funding gap')).toBe(money(wb.figure('Purchase!B28')))
    const check = card('Funding check')
    expect(check.querySelector('.chip')!.textContent).toBe(wb.result('Purchase!B29'))
    expect(text(check)).toContain(
      `The gift and savings cover the costs and a deposit of ${dollars(wb.figure('Purchase!B26'))}, and the loan of ${dollars(wb.figure('Purchase!B6'))} is within the approved limit. ${dollars(wb.figure('Purchase!B27'))} is kept as cash`,
    )
    expect(text(check)).toContain('Maximum price $600,000, a setting.')
  })

  it('a changed estimate is saved when the box is left, and the check follows', async () => {
    await show()
    type(field('purchase-loanLimit'), '450,000')
    // Not on every key: only when the box is left.
    expect(saved().purchase.loanLimit).toBe(520000)
    await leave(field('purchase-loanLimit'))
    expect(saved().purchase.loanLimit).toBe(450000)
    const f = runBudget(toInputs(saved())).purchase
    expect(card('Funding check').querySelector('.chip')!.textContent).toBe('Shortfall')
    expect(text(card('Funding check'))).toContain(`Short by $${money(f.fundingGap)}: the loan is $${money(f.loan - 450000)} over the approved limit.`)
    expect(figure('Limit remaining')).toBe(money(450000 - f.loan))
    // Leaving a box without typing changes nothing, not even the time.
    const changed = saved().purchase.changed
    act(() => void field('purchase-rate').dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    await settle_()
    expect(saved().purchase.changed).toBe(changed)

    // The rate is typed as a percentage and kept as the fraction.
    type(field('purchase-rate'), '6.1%')
    await leave(field('purchase-rate'))
    expect(saved().purchase.rate).toBe(0.061)
  })

  it('a blank box, or one out of range, makes it Check inputs, saying why', async () => {
    await show()
    type(field('purchase-gift'), '')
    await leave(field('purchase-gift'))
    expect(saved().purchase.gift).toBeNull()
    expect(card('Funding check').querySelector('.chip')!.textContent).toBe('Check inputs')
    expect(text(card('Funding check'))).toContain("It can't be checked yet: the family gift is blank.")
    type(field('purchase-price'), '650000')
    await leave(field('purchase-price'))
    expect(text(card('Funding check'))).toContain('the family gift is blank; the purchase price is above the maximum, $600,000.')
    type(field('purchase-termYears'), '35')
    await leave(field('purchase-termYears'))
    expect(text(card('Funding check'))).toContain('the loan term should be 1 to 30 years')
    // Words aren't a figure: said by the box, and nothing saved.
    type(field('purchase-moving'), 'about 500')
    await leave(field('purchase-moving'))
    expect(text(field('purchase-moving').parentElement!)).toContain('An amount in dollars and cents, like 1,200 or 45.50.')
    expect(saved().purchase.costs.moving).toBe(480)
  })

  it('Change it in Settings goes to Settings, where the maximum price is', async () => {
    await show()
    await click(button('Change it in Settings'))
    expect(title()).toBe('Settings')
    expect(field('plan-maxPrice').value).toBe('600000')
  })
})

describe('Settlement has happened (D18, D78)', () => {
  it("starts from the estimates; the repayment follows the loan and rate until it's typed", async () => {
    const b = madeUp()
    const est = runBudget(toInputs(b)).purchase
    await show(b)
    await click(button('Settlement has happened…'))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Settlement has happened')
    expect(field('settlement-date').value).toBe(TODAY)
    expect(field('settlement-loan').value).toBe(amountText(Math.round(est.loan * 100) / 100))
    expect(field('settlement-cash').value).toBe('12000')
    expect(field('settlement-rate').value).toBe('5.89')
    const worked = workedRepayment(Math.round(est.loan * 100) / 100, 0.0589, 25)!
    expect(field('settlement-repayment').value).toBe(amountText(worked))
    expect(Math.abs(worked - est.repayment)).toBeLessThan(0.005)
    expect(text(dialog()!)).toContain('Worked out from the loan and rate over 25 years')

    type(field('settlement-loan'), '455000')
    type(field('settlement-rate'), '6.12')
    expect(field('settlement-repayment').value).toBe(amountText(workedRepayment(455000, 0.0612, 25)!))
    type(field('settlement-repayment'), '2965.40')
    type(field('settlement-loan'), '455001')
    expect(field('settlement-repayment').value).toBe('2965.40')
    expect(text(dialog()!)).toContain('As typed. Worked out from the loan and rate over 25 years, it would be')
  })

  it('says what is wrong by its box, and saves nothing', async () => {
    await show()
    await click(button('Settlement has happened…'))
    type(field('settlement-date'), '2027-05-11')
    await click(button('Save', dialog()!))
    expect(text(field('settlement-date').parentElement!)).toContain('Not after today: record settlement once it has happened.')
    type(field('settlement-date'), '2027-02-14')
    type(field('settlement-cash'), '')
    await click(button('Save', dialog()!))
    expect(text(field('settlement-cash').parentElement!)).toContain('The cash kept is needed.')
    type(field('settlement-cash'), '100.505')
    await click(button('Save', dialog()!))
    expect(text(field('settlement-cash').parentElement!)).toContain('Dollars and cents: at most two decimals.')
    type(field('settlement-cash'), '12500.50')
    type(field('settlement-rate'), '150')
    await click(button('Save', dialog()!))
    expect(text(field('settlement-rate').parentElement!)).toContain('A rate from 0 to 100%.')
    expect(saved().purchase.settlement).toBeNull()
    await click(button('Cancel', dialog()!))
    expect(dialog()).toBeNull()
  })

  it('Save records it; the page leaves the menu, and Money order shows the settlement', async () => {
    await show()
    await click(button('Settlement has happened…'))
    type(field('settlement-date'), SETTLED.date)
    type(field('settlement-loan'), '455000')
    type(field('settlement-cash'), '12500.50')
    type(field('settlement-rate'), '6.12')
    type(field('settlement-repayment'), '2965.40')
    await click(button('Save', dialog()!))
    expect(saved().purchase.settlement).toEqual({ ...SETTLED, showPage: false })
    expect(title()).toBe('Money order')
    expect(menu()).not.toContain('Purchase')
    const first = card('Investment check').querySelector('li')!
    expect(text(first)).toBe('Settled (done) Done: settled on 14 Feb 2027.')
    // The made-up ledger has a January entry, before settlement: the opening row, last, isn't dated out of order.
    const rows = [...card('Reserve ledger').querySelectorAll('tbody tr')]
    expect(text(rows[rows.length - 1])).toBe('At settlement Opening balance cash kept at settlement +12,500.50 12,500.50')
    const f = runBudget(toInputs(saved()))
    expect(f.expenses.emergency.mortgage).toBe(2965.4)
    expect(text(card('Emergency reserve'))).toContain(`4 × ${dollars(f.expenses.emergency.total)}`)
  })

  it('the opening row is dated with the settlement when every entry comes after it', async () => {
    await show(settle(madeUp(), { ...SETTLED, date: '2026-12-20' }, TODAY, T0), 'money-order')
    const rows = [...card('Reserve ledger').querySelectorAll('tbody tr')]
    expect(text(rows[rows.length - 1])).toBe('20 Dec 2026 Opening balance cash kept at settlement +12,500.50 12,500.50')
  })

  it('opened again on a rate from the workbook, Save keeps it exactly', async () => {
    const b = madeUp()
    await show({ ...b, purchase: { ...b.purchase, rate: 7 / 120 } })
    await click(button('Settlement has happened…'))
    await click(button('Save', dialog()!))
    expect(saved().purchase.settlement!.rate).toBe(7 / 120)
  })
})

describe('Settings › Data and backups (D79)', () => {
  const row = (label: string) => {
    const found = [...card('Data and backups').querySelectorAll('.row')].find((r) => r.querySelector('.label')?.textContent === label)
    if (!found) throw new Error(`no ${label} row`)
    return found as HTMLElement
  }

  it('before settlement: not yet, and the way to the Purchase page', async () => {
    await show(madeUp(), 'settings')
    expect(text(row('Settlement'))).toContain("Not yet: RJPACC counts with the Purchase page's estimates.")
    await click(button('Go to Purchase', row('Settlement')))
    expect(title()).toBe('Purchase')
  })

  it('after it: what was recorded; Show it and Hide it; the page shown again has its note and still changes', async () => {
    await show(settle(madeUp(), SETTLED, TODAY, T0), 'settings')
    expect(text(row('Settlement'))).toBe("Settlement Settled 14 Feb 2027 · loan $455,000.00 at 6.12%, $2,965.40 a month · cash kept $12,500.50 Change Settlement hasn't happened")
    expect(text(row('Purchase page'))).toBe('Purchase page Hidden since settlement Show it')
    expect(menu()).not.toContain('Purchase')
    await click(button('Show it', row('Purchase page')))
    expect(saved().purchase.settlement!.showPage).toBe(true)
    expect(menu()).toContain('Purchase')
    expect(text(row('Purchase page'))).toBe('Purchase page Shown in the menu, with the estimates Hide it')

    await click(button('Purchase', host.querySelector('nav')!))
    expect(text(host.querySelector('.note')!)).toContain('Settled on 14 Feb 2027. RJPACC now counts with the settlement')
    expect(hasButton('Settlement has happened…')).toBe(false)
    type(field('purchase-price'), '540000')
    await leave(field('purchase-price'))
    expect(saved().purchase.price).toBe(540000)
    // The estimates no longer drive the money order.
    expect(runBudget(toInputs(saved())).loan.balance).toBe(455000)

    await click(button('Settings', host.querySelector('nav')!))
    await click(button('Hide it', row('Purchase page')))
    expect(menu()).not.toContain('Purchase')
  })

  it('Change corrects the figures, keeping the page as it was', async () => {
    await show(showPurchasePage(settle(madeUp(), SETTLED, TODAY, T0), true, T0), 'settings')
    await click(button('Change', row('Settlement')))
    expect(dialog()!.querySelector('h2')!.textContent).toBe('Settlement')
    expect(field('settlement-repayment').value).toBe('2965.40')
    expect(field('settlement-rate').value).toBe('6.12')
    // A recorded repayment is the bank's: it doesn't follow the loan.
    type(field('settlement-loan'), '454000')
    expect(field('settlement-repayment').value).toBe('2965.40')
    await click(button('Save', dialog()!))
    expect(saved().purchase.settlement).toEqual({ ...SETTLED, loan: 454000, showPage: true })
    expect(title()).toBe('Settings')
  })

  it("Settlement hasn't happened asks first, then gives back the estimates and the page", async () => {
    const before = madeUp()
    await show(settle(before, SETTLED, TODAY, T0), 'settings')
    await click(button("Settlement hasn't happened", row('Settlement')))
    expect(text(row('Settlement'))).toContain('Take the settlement away?')
    await click(button('Keep it', row('Settlement')))
    expect(saved().purchase.settlement).not.toBeNull()
    await click(button("Settlement hasn't happened", row('Settlement')))
    await click(button('Take it away', row('Settlement')))
    expect(saved().purchase.settlement).toBeNull()
    expect(menu()).toContain('Purchase')
    expect(text(row('Settlement'))).toContain('Not yet')
    expect(runBudget(toInputs(saved()))).toEqual(runBudget(toInputs(before)))
  })
})
