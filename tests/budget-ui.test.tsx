// @vitest-environment happy-dom
// The budget screens (step 5): This month, Budget (editing lines and income in
// a dialog, D53; the period switch and the Periods card, D54), Settings ›
// People and Plans and money order, and the Household / person switch. The
// made-up workbook stands in for Riley's budget; files are kept in memory.
// Every figure checked is the engine's own, so these test the screens, not
// the maths (tested against Excel in step 2).
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPartner, addRecord, emptyBudget, importInto, parseBudget, serialize, toInputs } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { localDate } from '../src/data/today'
import type { BudgetFile, StoredLine } from '../src/data/types'
import { periods, runBudget } from '../src/engine'
import { PLANS } from '../src/engine/types'
import { App } from '../src/ui/App'
import { dollars, money } from '../src/ui/money'
import type { PageId } from '../src/ui/pages'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'

let host: HTMLDivElement
let root: Root
let store: MemoryStore

beforeEach(() => {
  localStorage.clear()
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

async function show(start: PageId, budget: BudgetFile = madeUp()) {
  store = memoryStore({ 'budget.json': serialize(budget) })
  const loaded = await loadBudget(store, localDate(), T0)
  store.writes.length = 0
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await settle()
}
const buttons = (within: ParentNode = host) => [...within.querySelectorAll<HTMLButtonElement>('button')]
const button = (name: string, within: ParentNode = host) => {
  const found = buttons(within).find((b) => b.textContent === name || b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const field = (label: string, within: ParentNode = host) => {
  const l = [...within.querySelectorAll('label')].find((x) => x.textContent === label)
  if (!l) throw new Error(`no ${label} field`)
  return within.querySelector<HTMLInputElement & HTMLSelectElement>(`#${l.htmlFor}`)!
}
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function pick(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
const leave = (input: HTMLInputElement) => act(() => void input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
const escape = (el: HTMLElement) => act(() => void el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
const card = (name: string) => host.querySelector<HTMLElement>(`[aria-label="${name}"], section[aria-labelledby="${name}"]`)!
const section = (heading: string) => [...host.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === heading)!
const rowOf = (name: string, within: ParentNode = host) => [...within.querySelectorAll('tr')].find((r) => r.querySelector('th')?.textContent?.startsWith(name))!
const cells = (tr: Element) => [...tr.querySelectorAll('td')].map((c) => c.textContent)
const figuresOf = (b: BudgetFile) => runBudget(toInputs(b))
const switchGroup = () => host.querySelector('[aria-label="Whose figures"]')

/** A made-up line in a group whose overrides are as asked: null (same) or 0 (paused). */
function lineWith(b: BudgetFile, test: (l: StoredLine) => boolean): StoredLine {
  const l = b.lines.find(test)
  if (!l) throw new Error('the made-up workbook has no such line')
  return l
}

describe('This month', () => {
  it('shows the three plans side by side with the engine figures, the tracking plan marked', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show('month', b)
    for (const p of PLANS) {
      const name = { normal: 'Normal', frugal: 'Frugal', emergency: 'Emergency' }[p]
      const c = card(`${name} plan`)
      expect(c.querySelector('.headline')?.textContent).toBe(dollars(f.cashFlow[p].leftBeforeTransfers))
      expect(c.textContent).toContain(`Take-home pay${money(f.cashFlow[p].pay)}`)
      expect(c.textContent).toContain(`Mortgage${money(-f.cashFlow[p].mortgage)}`)
      expect(c.textContent).toContain(`Living costs${money(-f.cashFlow[p].living)}`)
      expect(c.textContent).toContain(`Home costs${money(-f.cashFlow[p].home)}`)
      expect(c.textContent?.includes('Tracking')).toBe(p === b.settings.trackingPlan)
    }
  })

  it('where the rest goes: each step per plan; the Emergency plan never invests', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show('month', b)
    const rest = section('Where the rest goes')
    expect(cells(rowOf('2. Emergency reserve', rest))).toEqual(PLANS.map((p) => money(f.cashFlow[p].reserveTopUp)))
    expect(cells(rowOf('3. ETFs', rest))).toEqual([money(f.cashFlow.normal.etf), money(f.cashFlow.frugal.etf), 'never'])
    expect(cells(rowOf('Cash left after transfers', rest))).toEqual(PLANS.map((p) => money(f.cashFlow[p].cashLeft)))
  })

  it('the emergency reserve: the investment check, the balance against the target, and months to full', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show('month', b)
    const r = section('Emergency reserve')
    expect(r.textContent).toContain(f.investmentCheck)
    expect(r.textContent).toContain(dollars(f.reserve.balance))
    expect(r.textContent).toContain(`of ${dollars(f.reserve.target)}`)
    expect(r.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(`${Math.round((f.reserve.balance / f.reserve.target) * 100)}% of the target`)
  })

  it('has no Household switch while there is only Riley', async () => {
    await show('month')
    expect(switchGroup()).toBeNull()
  })
})

describe('Budget', () => {
  it('lists each group\'s lines with "same" for a blank override and "paused" for 0', async () => {
    const b = madeUp()
    const same = lineWith(b, (l) => l.group === 'living' && l.frugal === null)
    const paused = lineWith(b, (l) => l.group !== 'subscriptions' && l.emergency === 0)
    await show('budget', b)
    expect(cells(rowOf(same.name))[3]).toBe('same')
    expect(cells(rowOf(paused.name)).at(-1)).toBe('paused')
    const living = section('Living costs')
    for (const l of b.lines.filter((x) => x.group === 'living')) expect(rowOf(l.name, living)).toBeTruthy()
    expect(living.textContent).toContain(`Subscriptions ${b.lines.filter((l) => l.group === 'subscriptions').length} services`)
  })

  it('the totals rows are the engine\'s, a week, fortnight, month or year (the switch)', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show('budget', b)
    const living = section('Living costs')
    const monthly = (p: 'normal' | 'frugal' | 'emergency') => f.groups.living[p] + f.groups.subscriptions[p]
    expect(cells(rowOf('Per month', living)).slice(-3)).toEqual(PLANS.map((p) => money(monthly(p))))
    await click(button('Year'))
    expect(cells(rowOf('Per year', living)).slice(-3)).toEqual(PLANS.map((p) => money(periods(monthly(p)).annual)))
    await click(button('Week'))
    expect(cells(rowOf('Per week', section('Home costs'))).slice(-3)).toEqual(PLANS.map((p) => money(periods(f.groups.home[p]).weekly)))
    expect(cells(rowOf('Take-home pay', section('Income'))).at(-1)).toBe(money(periods(f.cashFlow.normal.pay).weekly))
  })

  it('the Periods card: the tracking plan four ways', async () => {
    const b = madeUp()
    const f = figuresOf(b)
    await show('budget', b)
    const p = section('Periods')
    const pay = periods(f.cashFlow[b.settings.trackingPlan].pay)
    expect(cells(rowOf('Take-home pay', p))).toEqual([money(pay.weekly), money(pay.fortnightly), money(pay.monthly), money(pay.annual)])
    expect(cells(rowOf('Cash left after transfers', p))[2]).toBe(money(f.cashFlow[b.settings.trackingPlan].cashLeft))
  })

  it('a line opens in a dialog; Save keeps the change, and This month follows', async () => {
    const b = madeUp()
    const line = lineWith(b, (l) => l.group === 'living' && l.frequency === 'monthly')
    await show('budget', b)
    await click(button(line.name))
    expect(dialog()?.querySelector('h2')?.textContent).toBe(`Edit ${line.name}`)
    expect(field('Name').value).toBe(line.name)
    type(field('Normal'), '1,234.50')
    type(field('Frugal'), '')
    type(field('Emergency'), '0')
    await click(button('Save'))
    expect(dialog()).toBeNull()
    const after = saved().lines.find((l) => l.id === line.id)!
    expect(after).toMatchObject({ normal: 1234.5, frugal: null, emergency: 0 })
    expect(after.changed).not.toBe(T0)
    expect(cells(rowOf(line.name)).slice(-3)).toEqual(['1,234.50', 'same', 'paused'])

    await click(button('This month'))
    const f = figuresOf(saved())
    expect(card('Normal plan').querySelector('.headline')?.textContent).toBe(dollars(f.cashFlow.normal.leftBeforeTransfers))
  })

  it('clicking anywhere on the row opens it too', async () => {
    const b = madeUp()
    await show('budget', b)
    await click(rowOf(b.lines[0].name).querySelector('td')!)
    expect(dialog()?.querySelector('h2')?.textContent).toBe(`Edit ${b.lines[0].name}`)
  })

  it('Cancel, Close and Escape change nothing', async () => {
    const b = madeUp()
    const line = b.lines[0]
    await show('budget', b)
    for (const close of [() => click(button('Cancel')), () => click(button('Close')), async () => escape(dialog()!)]) {
      await click(button(line.name))
      type(field('Normal'), '999')
      await close()
      expect(dialog()).toBeNull()
    }
    expect(store.writes).toHaveLength(0)
  })

  it('Tab goes round the dialog, never to the rows behind it; each line opens with its own figures', async () => {
    const b = madeUp()
    const [first, second] = b.lines.filter((l) => l.group === 'living')
    await show('budget', b)
    await click(button(first.name))
    const tab = (shiftKey = false) => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true })))
    // From the last button (Save), Tab goes back to the dialog's first (Close); Shift+Tab from there goes to Save.
    button('Save').focus()
    tab()
    expect(document.activeElement).toBe(button('Close'))
    tab(true)
    expect(document.activeElement).toBe(button('Save'))
    // Even with the focus somewhere behind, Tab brings it back in.
    ;(host.querySelector('nav button') as HTMLElement).focus()
    tab()
    expect(dialog()!.contains(document.activeElement)).toBe(true)
    await click(button('Cancel'))
    await click(button(second.name))
    expect(field('Name').value).toBe(second.name)
  })

  it('an amount that isn\'t one, a blank Normal, a missing or repeated name: refused with a message, nothing saved', async () => {
    const b = madeUp()
    const [first, second] = b.lines.filter((l) => l.group === 'living')
    await show('budget', b)
    await click(button(first.name))
    type(field('Frugal'), 'twelve')
    type(field('Normal'), '')
    type(field('Name'), second.name.toUpperCase())
    await click(button('Save'))
    expect(dialog()).not.toBeNull()
    expect(dialog()!.textContent).toContain('An amount in dollars and cents')
    expect(dialog()!.textContent).toContain('The Normal amount is needed')
    expect(dialog()!.textContent).toContain(`There's already a line called`)
    type(field('Name'), '  ')
    await click(button('Save'))
    expect(dialog()!.textContent).toContain('A name is needed')
    expect(store.writes).toHaveLength(0)
  })

  it('the first due month shows only for quarterly and annual lines, and is kept', async () => {
    const b = madeUp()
    const line = lineWith(b, (l) => l.group === 'home' && l.frequency === 'monthly')
    await show('budget', b)
    await click(button(line.name))
    expect(() => field('First due')).toThrow()
    pick(field('How often'), 'quarterly')
    pick(field('First due'), '3')
    await click(button('Save'))
    expect(saved().lines.find((l) => l.id === line.id)).toMatchObject({ frequency: 'quarterly', firstDue: 3 })
    expect(cells(rowOf(line.name))[1]).toBe('Quarterly from Mar')
  })

  it('Add a line opens the dialog empty; the line is added to its group', async () => {
    const b = madeUp()
    await show('budget', b)
    await click(button('Add a line', section('Home costs')))
    expect(dialog()?.querySelector('h2')?.textContent).toBe('Add a home cost')
    type(field('Name'), 'Made-up garden care')
    pick(field('How often'), 'annual')
    type(field('Normal'), '600')
    type(field('Emergency'), '0')
    await click(button('Add'))
    const added = saved().lines.at(-1)!
    expect(added).toMatchObject({ name: 'Made-up garden care', group: 'home', owner: 'shared', frequency: 'annual', normal: 600, frugal: null, emergency: 0, firstDue: null })
    expect(rowOf('Made-up garden care', section('Home costs'))).toBeTruthy()
  })

  it('Remove asks once more, then takes the line out and remembers it on the removed list (D52)', async () => {
    const b = madeUp()
    const line = b.lines[2]
    await show('budget', b)
    await click(button(line.name))
    await click(button('Remove line'))
    expect(dialog()!.textContent).toContain(`Remove ${line.name} from the budget?`)
    await click(button('Keep it'))
    expect(saved().lines.some((l) => l.id === line.id)).toBe(true)
    await click(button('Remove line'))
    await click(button('Remove'))
    expect(dialog()).toBeNull()
    expect(saved().lines.some((l) => l.id === line.id)).toBe(false)
    expect(saved().removed).toContainEqual(expect.objectContaining({ id: line.id, list: 'lines' }))
    expect(rowOf(line.name)).toBeUndefined()
  })

  it("an income is edited the same way", async () => {
    const b = madeUp()
    await show('budget', b)
    await click(button('Riley'))
    expect(dialog()?.querySelector('h2')?.textContent).toBe("Edit Riley's pay")
    pick(field('How often'), 'fortnightly')
    type(field('Net pay, each time'), '3000')
    await click(button('Save'))
    expect(saved().incomes[0]).toMatchObject({ owner: 'riley', frequency: 'fortnightly', amount: 3000 })
    expect(cells(rowOf('Take-home pay', section('Income'))).at(-1)).toBe(money((3000 * 26) / 12))
  })

  it('an empty budget can be built from nothing', async () => {
    await show('budget', emptyBudget('2027-01-01', T0))
    expect(section('Income').textContent).toContain('No income yet.')
    await click(button('Add income'))
    type(field('Net pay, each time'), '5000')
    await click(button('Add'))
    expect(saved().incomes).toEqual([expect.objectContaining({ owner: 'riley', frequency: 'monthly', amount: 5000 })])
  })
})

describe('Settings › People and the Household switch', () => {
  it('adding a partner brings the switch; a person\'s view shows their own and Shared lines only', async () => {
    await show('settings')
    await click(button('Add a partner'))
    type(field('Name'), 'Sam')
    await click(button('Add'))
    const sam = saved().people[1]
    expect(sam.name).toBe('Sam')

    // Give Sam a line, from the Budget page.
    await click(button('Budget'))
    expect(switchGroup()).not.toBeNull()
    await click(button('Add a line', section('Living costs')))
    type(field('Name'), 'Made-up climbing gym')
    pick(field('Owner'), sam.id)
    type(field('Normal'), '80')
    await click(button('Add'))
    expect(rowOf('Made-up climbing gym')).toBeTruthy()

    await click(button('Riley', switchGroup()!))
    expect(rowOf('Made-up climbing gym')).toBeUndefined()
    const shared = saved().lines.find((l) => l.owner === 'shared')!
    expect(rowOf(shared.name)).toBeTruthy()
    expect(host.textContent).toContain('Periods (the tracking plan')

    await click(button('Sam', switchGroup()!))
    expect(rowOf('Made-up climbing gym')).toBeTruthy()

    // This month keeps the view: totals only, no money order (D40).
    await click(button('This month'))
    expect(button('Sam', switchGroup()!).getAttribute('aria-pressed')).toBe('true')
    const totals = figuresOf(saved()).views.people[sam.id]
    expect(card('Normal plan').querySelector('.headline')?.textContent).toBe(dollars(totals.income - totals.spending.normal))
    expect(section('Where the rest goes')).toBeUndefined()
    await click(button('Household', switchGroup()!))
    expect(section('Where the rest goes')).toBeTruthy()
  })

  it("a partner who owns a line can't be removed until they own nothing; then the switch goes", async () => {
    let b = addPartner(madeUp(), 'Sam', T0)
    const sam = b.people[1].id
    b = addRecord(b, 'lines', { name: 'Made-up climbing gym', group: 'living', owner: sam, frequency: 'monthly', normal: 80, frugal: null, emergency: 0, firstDue: null }, T0)
    await show('settings', b)
    await click(button('Remove Sam'))
    expect(host.textContent).toContain('Sam still owns 1 thing')
    expect(dialog()).toBeNull()

    await click(button('Budget'))
    await click(button('Made-up climbing gym'))
    await click(button('Remove line'))
    await click(button('Remove'))
    await click(button('Settings'))
    await click(button('Remove Sam'))
    await click(button('Remove', dialog()!))
    expect(saved().people.map((p) => p.name)).toEqual(['Riley'])
    await click(button('This month'))
    expect(switchGroup()).toBeNull()
  })

  it("income added in a partner's view is theirs; the refusal goes once it no longer holds", async () => {
    let b = addPartner(madeUp(), 'Sam', T0)
    const sam = b.people[1].id
    b = addRecord(b, 'incomes', { owner: sam, frequency: 'monthly', amount: 100 }, T0)
    await show('settings', b)
    await click(button('Remove Sam'))
    expect(host.textContent).toContain('Sam still owns 1 thing')

    await click(button('Budget'))
    await click(button('Sam', switchGroup()!))
    await click(button('Sam', section('Income')))
    await click(button('Remove income'))
    await click(button('Remove'))
    await click(button('Add income'))
    expect(field('Person').value).toBe(sam)
    await click(button('Cancel'))

    await click(button('Settings'))
    expect(host.textContent).not.toContain('still owns')
  })

  it('renaming', async () => {
    await show('settings', addPartner(madeUp(), 'Sam', T0))
    await click(button('Rename Sam'))
    type(field('Name'), 'Samantha')
    await click(button('Save'))
    expect(saved().people[1].name).toBe('Samantha')
  })
})

describe('Settings › Plans and money order', () => {
  it('the plan being tracked: chosen here, marked on This month', async () => {
    const b = madeUp()
    expect(b.settings.trackingPlan).toBe('frugal')
    await show('settings', b)
    await click(button('Normal', host.querySelector('[aria-labelledby="tracking-label"]')!))
    expect(saved().settings.trackingPlan).toBe('normal')
    await click(button('This month'))
    expect(card('Normal plan').textContent).toContain('Tracking')
    expect(card('Frugal plan').textContent).not.toContain('Tracking')
  })

  it('each figure is saved on leaving its box; one that isn\'t a figure is not', async () => {
    const b = madeUp()
    await show('settings', b)
    const buffer = field('Cash buffer to keep, a month')
    type(buffer, '$1,500')
    expect(store.writes).toHaveLength(0)
    leave(buffer)
    await settle()
    expect(saved().settings.cashBuffer).toBe(1500)

    const months = field('Reserve covers, months')
    type(months, 'six')
    leave(months)
    await settle()
    expect(host.textContent).toContain('An amount in dollars and cents')
    expect(saved().settings.reserveMonths).toBe(b.settings.reserveMonths)
    type(months, '')
    leave(months)
    await settle()
    expect(host.textContent).toContain('A number of months (0 for none)')
    expect(saved().settings.reserveMonths).toBe(b.settings.reserveMonths)
  })
})
