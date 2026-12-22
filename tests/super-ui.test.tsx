// @vitest-environment happy-dom
// Step 15b: the Super page (log §30, D104–D110): the empty state, adding,
// changing and deleting a balance, the settings saved when left and the
// projection following, refusals, the headline in today's dollars with the
// figure then, year by year, the chart's readout, the Household and person
// views with a partner, and Net worth's Add a month-end starting Super from
// the people's balances (D108). Made-up figures only; files are kept in
// memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPartner, emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { addSuperBalance, changeSuperSetting, superFor } from '../src/data/superannuation'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import type { PageId } from '../src/ui/pages'
import { App } from '../src/ui/App'
import { dollars, wholeDollars } from '../src/ui/money'
import { RILEY } from '../src/workbook/budget-inputs'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-06-10'
const R = RILEY.id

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

async function show(budget: BudgetFile = emptyBudget('2027-01-01', T0), start: PageId = 'super') {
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
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const card = (id: string) => host.querySelector(`#${id}`)?.closest('section') ?? null
const rows = (id: string) => [...card(id)!.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent ?? ''))
const field = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!
const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()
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

/** Riley born June 1990, $80,000 at 12%, 7% a year, with a March and a May balance. */
function withRiley(b: BudgetFile = emptyBudget('2027-01-01', T0)): BudgetFile {
  b = addSuperBalance(b, { person: R, date: '2027-03-15', amount: 48_250.4 }, TODAY, T0)
  b = addSuperBalance(b, { person: R, date: '2027-05-20', amount: 51_020.15 }, TODAY, T0)
  b = changeSuperSetting(b, R, 'born', '1990-06', TODAY, T0)
  b = changeSuperSetting(b, R, 'salary', 80_000, TODAY, T0)
  return changeSuperSetting(b, R, 'annualReturn', 0.07, TODAY, T0)
}

describe('the Super page', () => {
  it('with no balance yet, says so; the first is added from its dialog', async () => {
    await show()
    expect(text(card('super-now-riley')!)).toContain('No balance yet')
    await click(button('Add Riley’s first balance'))
    expect(dialog()!.textContent).toContain('Add a super balance')
    // One person: no "Whose" choice.
    expect(dialog()!.textContent).not.toContain('Whose')
    expect(field('super-date').value).toBe(TODAY)
    type(field('super-date'), '2027-05-20')
    type(field('super-amount'), '51,020.15')
    await click(button('Add', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().superBalances).toMatchObject([{ person: R, date: '2027-05-20', amount: 51_020.15 }])
    expect(rows('super-balances-riley')).toEqual([['20 May 2027', '51,020.15', '—']])
    // No month of birth yet: the newest balance, and what's needed for a projection.
    const now = text(card('super-now-riley')!)
    expect(now).toContain('Riley’s newest balance$51,02020 May 2027')
    expect(now).toContain('Fill in Riley’s month of birth below')
    // One balance and no projection: no chart.
    expect(card('super-now-riley')!.querySelector('svg[role="img"]')).toBeNull()
  })

  it('a balance refused says why by its box, and nothing is added', async () => {
    await show(withRiley())
    await click(button('Add a balance'))
    type(field('super-date'), '2027-05-20')
    type(field('super-amount'), '-3')
    await click(button('Add', dialog()!))
    expect(dialog()!.textContent).toContain('Riley already has a balance on that day: open it from the table to change it.')
    expect(dialog()!.textContent).toContain('An amount can’t be below zero.')
    type(field('super-date'), '2027-06-11')
    expect(dialog()!.textContent).toContain('Not after today: a balance is what the fund said.')
    await click(button('Cancel', dialog()!))
    expect(saved().superBalances).toHaveLength(2)
  })

  it('a row opens its balance to change or delete', async () => {
    await show(withRiley())
    expect(rows('super-balances-riley')).toEqual([
      ['20 May 2027', '51,020.15', '+2,769.75'],
      ['15 Mar 2027', '48,250.40', '—'],
    ])
    await click(button('15 Mar 2027'))
    expect(field('super-amount').value).toBe('48250.40')
    type(field('super-amount'), '48300')
    await click(button('Save', dialog()!))
    expect(rows('super-balances-riley')[1]).toEqual(['15 Mar 2027', '48,300.00', '—'])
    await click(button('20 May 2027'))
    await click(button('Delete balance', dialog()!))
    await click(button('Delete', dialog()!))
    expect(rows('super-balances-riley')).toEqual([['15 Mar 2027', '48,300.00', '—']])
    expect(saved().removed.at(-1)).toMatchObject({ list: 'superBalances' })
  })

  it('the headline: at retirement in today’s dollars, the figure then, and the newest balance', async () => {
    const b = withRiley()
    await show(b)
    const x = superFor(b, R, TODAY)
    if (!x?.ok) throw new Error('no projection')
    const now = text(card('super-now-riley')!)
    expect(now).toContain(`Riley’s super at 67, June 2057${dollars(x.atRetirement.todays)}in today’s dollars · ${dollars(x.atRetirement.balance)} then`)
    expect(now).toContain('Newest balance$51,02020 May 2027')
    // What goes in each month to start: $800 from the employer, $120 tax.
    const settings = text(card('super-settings-riley')!)
    expect(settings).toContain('From the employer800.00')
    expect(settings).toContain('Contributions tax, 15% of those−120.00')
    expect(settings).toContain('Going in each month, to start680.00')
  })

  it('the monthly total is what its lines add up to, to the cent', async () => {
    // $70,005 at 12% is $700.05 a month; $1,001 of salary sacrifice, $83.42; the tax on both, $117.52.
    let b = changeSuperSetting(withRiley(), R, 'salary', 70_005, TODAY, T0)
    b = changeSuperSetting(b, R, 'salarySacrifice', 1_001, TODAY, T0)
    await show(b)
    const settings = text(card('super-settings-riley')!)
    expect(settings).toContain('From the employer700.05')
    expect(settings).toContain('Salary sacrifice83.42')
    expect(settings).toContain('Contributions tax, 15% of those−117.52')
    expect(settings).toContain('Going in each month, to start665.95')
  })

  it('a setting is saved when left, and the projection follows; blank stays blank', async () => {
    await show(withRiley())
    const before = text(card('super-now-riley')!)
    type(field('super-retireAge-riley'), '60')
    await leave(field('super-retireAge-riley'))
    expect(saved().superPeople[0].retireAge).toBe(60)
    expect(text(card('super-now-riley')!)).toContain('Riley’s super at 60, June 2050')
    expect(text(card('super-now-riley')!)).not.toBe(before)
    type(field('super-salaryGrowth-riley'), '3')
    await leave(field('super-salaryGrowth-riley'))
    expect(saved().superPeople[0].salaryGrowth).toBe(0.03)
    expect(field('super-salaryGrowth-riley').value).toBe('3%')
    type(field('super-employerRate-riley'), '')
    await leave(field('super-employerRate-riley'))
    expect(saved().superPeople[0].employerRate).toBeNull()
    expect(text(card('super-settings-riley')!)).toContain('From the employer0.00')
    // The month of birth: the window's own month box.
    expect(field('super-born-riley').type).toBe('month')
    type(field('super-born-riley'), '1985-01')
    await leave(field('super-born-riley'))
    expect(saved().superPeople[0].born).toBe('1985-01')
    expect(text(card('super-now-riley')!)).toContain('Riley’s super at 60, January 2045')
  })

  it("refuses what a box can't hold, saving nothing", async () => {
    await show(withRiley())
    const was = saved().superPeople[0]
    type(field('super-retireAge-riley'), '90')
    await leave(field('super-retireAge-riley'))
    expect(host.textContent).toContain('A whole number of years from 50 to 80.')
    type(field('super-retireAge-riley'), '6 7')
    expect(host.textContent).toContain('A whole number of years, like 67.')
    type(field('super-annualReturn-riley'), '150')
    await leave(field('super-annualReturn-riley'))
    expect(host.textContent).toContain('A return from −99% to 100% a year.')
    type(field('super-inflation-box'), '25')
    await leave(field('super-inflation-box'))
    expect(host.textContent).toContain('From −10% to 20% a year.')
    expect(saved().superPeople[0]).toEqual(was)
    expect(saved().super.inflation).toBe(0.025)
  })

  it('inflation changes today’s dollars, not the figure then', async () => {
    const b = withRiley()
    await show(b)
    const x = superFor(b, R, TODAY)
    if (!x?.ok) throw new Error('no projection')
    type(field('super-inflation-box'), '0')
    await leave(field('super-inflation-box'))
    expect(saved().super.inflation).toBe(0)
    expect(text(card('super-now-riley')!)).toContain(`${dollars(x.atRetirement.balance)}in today’s dollars · ${dollars(x.atRetirement.balance)} then`)
  })

  it('year by year: a row to each birthday, in whole dollars', async () => {
    const b = withRiley()
    await show(b)
    const x = superFor(b, R, TODAY)
    if (!x?.ok) throw new Error('no projection')
    expect(card('super-years-riley')!.querySelector('table')).toBeNull()
    await click(button('Show year by year'))
    const r = rows('super-years-riley')
    expect(r).toHaveLength(31)
    expect(r[0]).toEqual(['37Jun 2027', ...[x.rows[0].paidIn, x.rows[0].growth, x.rows[0].fees, x.rows[0].balance, x.rows[0].todays].map(wholeDollars)])
    expect(r.at(-1)![0]).toBe('67Jun 2057')
    await click(button('Hide year by year'))
    expect(card('super-years-riley')!.querySelector('table')).toBeNull()
  })

  it('a lower retirement age while the readout shows the last birthday: the readout clears, nothing breaks', async () => {
    await show(withRiley())
    const chart = host.querySelector<SVGSVGElement>('section svg[role="img"]')!
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })))
    expect(text(host.querySelector('.chart-readout')!)).toMatch(/^Age 67, Jun 2057/)
    type(field('super-retireAge-riley'), '60')
    await leave(field('super-retireAge-riley'))
    expect(text(card('super-now-riley')!)).toContain('Riley’s super at 60, June 2050')
    expect(text(host.querySelector('.chart-readout')!)).toContain('Point at the chart')
  })

  it('the chart’s readout steps through the balances and each birthday', async () => {
    await show(withRiley())
    const chart = host.querySelector<SVGSVGElement>('#super-now-riley ~ * svg[role="img"], section svg[role="img"]')!
    expect(chart.getAttribute('aria-label')).toMatch(/^Riley’s super: 15 Mar 2027 \$48,250; 20 May 2027 \$51,020; projected \$[\d,]+ at 67/)
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })))
    expect(text(host.querySelector('.chart-readout')!)).toBe('15 Mar 2027: balance $48,250')
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    await act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(text(host.querySelector('.chart-readout')!)).toMatch(/^Age 37, Jun 2027: projected \$[\d,]+ then, \$[\d,]+ in today’s dollars$/)
  })
})

describe('with a partner', () => {
  function two(): { b: BudgetFile; sam: string } {
    const b0 = addPartner(withRiley(), 'Sam', T0)
    const sam = b0.people[1].id
    return { b: addSuperBalance(b0, { person: sam, date: '2027-04-02', amount: 33_100.25 }, TODAY, T0), sam }
  }

  it('Household shows each person’s cards; a person’s view, theirs', async () => {
    const { b, sam } = two()
    await show(b)
    expect(card('super-now-riley')).not.toBeNull()
    expect(card(`super-now-${sam}`)).not.toBeNull()
    expect(text(card(`super-now-${sam}`)!)).toContain('Fill in Sam’s month of birth below')
    await click(button('Sam'))
    expect(card('super-now-riley')).toBeNull()
    expect(card(`super-settings-${sam}`)).not.toBeNull()
    expect(host.querySelector('.page-tools')!.textContent).toContain('Sam’s super')
  })

  it('a new balance asks whose it is', async () => {
    const { b, sam } = two()
    await show(b)
    await click(button('Add a balance'))
    expect(dialog()!.textContent).toContain('Whose')
    await click(button('Sam', dialog()!))
    type(field('super-amount'), '34000')
    await click(button('Add', dialog()!))
    expect(saved().superBalances.at(-1)).toMatchObject({ person: sam, date: TODAY, amount: 34_000 })
  })

  it('the partner can’t be removed in Settings while they have super balances', async () => {
    const { b } = two()
    await show(b, 'settings')
    await click(host.querySelector('button[aria-label="Remove Sam"]')!)
    expect(host.textContent).toContain('Sam still has 1 super balance: delete it on the Super page first.')
    expect(dialog()).toBeNull()
  })
})

describe("Net worth's Add a month-end (D108)", () => {
  it('starts Super from the people’s balances by the month’s end, and says so', async () => {
    const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
    if (!r.ok) throw new Error(r.problem)
    const imported = importInto(emptyBudget('2027-01-01', T0), r.read, T0, TODAY)
    // The made-up workbook's month-ends run to May: the suggestion is June, and Riley's 5 June balance is newer than May's end.
    const b = addSuperBalance({ ...imported, monthEnds: imported.monthEnds.filter((m) => m.month < '2027-06') }, { person: R, date: '2027-06-05', amount: 51_020.15 }, TODAY, T0)
    await show(b, 'net-worth')
    await click(button('Add a month-end'))
    expect(field('month-end-month').value).toBe('2027-06')
    expect(field('month-end-super').value).toBe('51020.15')
    expect(dialog()!.textContent).toContain('Super starts from Riley’s balance on 5 June 2027 on the Super page.')
    // Typed over: the note goes, as the box no longer shows the suggestion.
    type(field('month-end-super'), '52000')
    expect(dialog()!.textContent).not.toContain('Super starts from')
  })
})
