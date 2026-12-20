// @vitest-environment happy-dom
// The Bills page (step 9, D70–D72), on the made-up workbook's budget: what's
// due this month and next, what isn't scheduled, the chart (by click, focus
// and pointing) and its table, when each bill falls, editing a line from the
// page, a person's view, and the page with no bills. Files are kept in
// memory; "today" is the dev copy's pretend date. The figures are the
// engine's (tested against Excel in bills-workbook.test.ts), so this tests
// the screen.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPartner, addRecord, changeRecord, emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { billsCalendar, dueSoon } from '../src/engine'
import { App } from '../src/ui/App'
import { dollars, money } from '../src/ui/money'
import { MONTHS } from '../src/ui/words'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const T1 = '2027-01-02T09:00:00.000Z'
const TODAY = '2027-02-06'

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

async function show(budget: BudgetFile = madeUp(), today = TODAY) {
  localStorage.setItem(PRETEND_KEY, today)
  store = memoryStore({ 'budget.json': serialize(budget) })
  const loaded = await loadBudget(store, today, T0)
  store.writes.length = 0
  await act(async () => root.render(<App start="bills" store={store} loaded={loaded} saveDelay={0} />))
  await settle()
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
function pick(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
const card = (heading: string) => {
  const h = [...host.querySelectorAll('h2')].find((x) => x.textContent?.startsWith(heading))
  if (!h) throw new Error(`no ${heading} card`)
  return h.closest('section')!
}
const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()
const monthButtons = () => buttons(card('Bills by month')).filter((b) => b.classList.contains('bills-month'))
const readout = () => text(host.querySelector('.bills-readout')!)
const tableRows = (section: Element) => [...section.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map(text))
const calendarOf = (b: BudgetFile, view: Parameters<typeof billsCalendar>[2] = 'household') => billsCalendar(b.lines, b.settings.trackingPlan, view)

describe('the Bills page', () => {
  it("shows what's due this month and next (D71), from today's month", async () => {
    const b = madeUp()
    await show(b)
    const due = dueSoon(calendarOf(b), 2)
    expect(due.length).toBeGreaterThan(0)
    const items = [...card('Due this month and next').querySelectorAll('li')].map(text)
    expect(items).toEqual(due.map((d) => `${d.bill.line.name}${MONTHS[d.month - 1]} · ${d.bill.frequency}${dollars(d.bill.each)}`))
  })

  it('goes from December into January', async () => {
    const b = madeUp()
    await show(b, '2027-12-10')
    const months = [...card('Due this month and next').querySelectorAll('li .sub')].map((x) => x.textContent!.split(' · ')[0])
    expect(months).toEqual(dueSoon(calendarOf(b), 12).map((d) => MONTHS[d.month - 1]))
    expect(new Set(months)).toEqual(new Set(['December', 'January']))
  })

  it('says when nothing is due', async () => {
    const b = madeUp()
    // Every bill without a month: nothing is due, and every bill is unscheduled.
    await show({ ...b, lines: b.lines.map((l) => ({ ...l, firstDue: null })) })
    expect(text(card('Due this month and next'))).toContain('Nothing due in February or March.')
  })

  it("names what isn't scheduled, and Choose its month sets it, so the calendar moves", async () => {
    const b = madeUp()
    const c = calendarOf(b)
    expect(c.unscheduled.bills).toHaveLength(1)
    const bill = c.unscheduled.bills[0]
    await show(b)
    const unscheduled = card('Not scheduled yet')
    expect(text(unscheduled)).toContain('1 bill')
    expect(text(unscheduled)).toContain(dollars(c.unscheduled.total))
    expect(text(unscheduled)).toContain(`${bill.line.name} has no due month, so it isn't in the months below.`)

    await click(button('Choose its month', unscheduled))
    expect(dialog()?.querySelector('h2')?.textContent).toBe(`Edit ${bill.line.name}`)
    pick(field('First due', dialog()!), '5')
    await click(button('Save', dialog()!))
    expect(dialog()).toBeNull()
    expect(saved().lines.find((l) => l.id === bill.line.id)!.firstDue).toBe(5)
    expect(host.textContent).not.toContain('Not scheduled yet')
    const after = calendarOf(saved())
    expect(after.byMonth[4]).toBeCloseTo(c.byMonth[4] + bill.each, 9)
    expect(text(card('Bills by month'))).toContain(`${money(after.scheduled)} scheduled across the year`)
  })

  it('says "Choose their months" and names them when there are several', async () => {
    const b = madeUp()
    const bills = calendarOf(b).bills.slice(0, 2)
    await show({ ...b, lines: b.lines.map((l) => (bills.some((x) => x.line.id === l.id) ? { ...l, firstDue: null } : l)) })
    const unscheduled = card('Not scheduled yet')
    expect(text(unscheduled)).toContain('3 bills')
    expect(text(unscheduled)).toContain("have no due month, so they aren't in the months below.")
    expect(button('Choose their months', unscheduled)).toBeTruthy()
  })
})

describe('Bills by month', () => {
  it("has a button a month, this month's chosen at first, its bills listed under the chart", async () => {
    const b = madeUp()
    const c = calendarOf(b)
    await show(b)
    const months = monthButtons()
    expect(months).toHaveLength(12)
    expect(months.filter((m) => m.getAttribute('aria-pressed') === 'true')).toEqual([months[1]])
    const inFeb = c.bills.filter((x) => x.months.includes(2)).length
    expect(months[1].getAttribute('aria-label')).toBe(`February (this month): ${money(c.byMonth[1])}, ${inFeb === 1 ? '1 bill' : `${inFeb} bills`}`)
    expect(months[1].querySelector('.bills-label')?.textContent).toBe('Feb')
    expect(months[1].querySelector('.bills-note')?.textContent).toBe('this month')
    expect(readout()).toContain(`February (this month): ${money(c.byMonth[1])}`)
    for (const bill of c.bills.filter((x) => x.months.includes(2))) expect(readout()).toContain(`${bill.line.name} ${money(bill.each)}`)
  })

  it('a click, focus or pointing chooses a month', async () => {
    const b = madeUp()
    const c = calendarOf(b)
    await show(b)
    await click(monthButtons()[11])
    expect(readout()).toContain(`December: ${money(c.byMonth[11])}`)
    expect(monthButtons()[11].getAttribute('aria-pressed')).toBe('true')
    await act(async () => monthButtons()[6].focus())
    expect(readout()).toContain(`July: ${money(c.byMonth[6])}`)
    // Pointing shows a month while the pointer is there; the one chosen stays chosen.
    await act(async () => void monthButtons()[3].dispatchEvent(new PointerEvent('pointerover', { bubbles: true })))
    await settle()
    expect(readout()).toContain(`April: ${money(c.byMonth[3])}`)
    expect(monthButtons()[6].getAttribute('aria-pressed')).toBe('true')
    await act(async () => void monthButtons()[3].dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })))
    await settle()
    expect(readout()).toContain(`July: ${money(c.byMonth[6])}`)
  })

  it('draws its lines at whole-dollar steps, even for small bills', async () => {
    const b = madeUp()
    const small = b.lines.find((l) => l.frequency === 'annual')!
    await show({ ...b, lines: [{ ...small, normal: 7, frugal: null, emergency: null, firstDue: 1 }] })
    expect([...host.querySelectorAll('.bills-grid span')].map((s) => s.textContent)).toEqual(['0', '5', '10'])
  })

  it('Show as a table swaps the chart for twelve rows, and back', async () => {
    const b = madeUp()
    const c = calendarOf(b)
    await show(b)
    await click(button('Show as a table'))
    const section = card('Bills by month')
    const rows = tableRows(section)
    expect(rows).toHaveLength(12)
    expect(rows.map((r) => r[2])).toEqual(c.byMonth.map(money))
    expect(rows[1][0]).toBe('Februarythis month')
    expect(monthButtons()).toHaveLength(0)
    await click(button('Show as a chart'))
    expect(monthButtons()).toHaveLength(12)
  })
})

describe('When each bill falls', () => {
  it('lists each bill, its months and its year, and what is scheduled', async () => {
    const b = madeUp()
    const c = calendarOf(b)
    await show(b)
    const section = card('When each bill falls')
    const rows = tableRows(section)
    expect(rows.map((r) => r[0])).toEqual(c.bills.map((x) => x.line.name))
    const quarterly = c.bills.find((x) => x.frequency === 'quarterly' && x.firstDue !== null)!
    expect(rows[c.bills.indexOf(quarterly)]).toEqual([
      quarterly.line.name,
      'Quarterly',
      money(quarterly.each),
      quarterly.months.map((m) => MONTHS[m - 1].slice(0, 3)).join(' · '),
      money(quarterly.each * 4),
    ])
    const none = c.unscheduled.bills[0]
    expect(rows[c.bills.indexOf(none)][3]).toBe('No month yet')
    expect([...section.querySelector('tfoot tr')!.children].map(text)).toEqual(['Scheduled', `plus ${money(c.unscheduled.total)} not scheduled`, money(c.scheduled)])
  })

  it('a click on a row opens its line, and a bill paused in the plan says so', async () => {
    const b = madeUp()
    const bill = calendarOf(b).bills.find((x) => x.firstDue !== null)!
    await show(changeRecord(b, 'lines', bill.line.id, { [b.settings.trackingPlan]: 0 } as never, T1))
    const section = card('When each bill falls')
    const row = [...section.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')?.textContent === bill.line.name)!
    expect(text(row.children[2])).toBe('paused')
    expect(dueSoon(calendarOf(saved()), 2).some((d) => d.bill.line.id === bill.line.id)).toBe(false)
    await click(row.children[1])
    expect(dialog()?.querySelector('h2')?.textContent).toBe(`Edit ${bill.line.name}`)
  })
})

describe('a view and an empty page', () => {
  it("a person's view shows their bills and Shared ones (D40)", async () => {
    let b = addPartner(madeUp(), 'Sam', T1)
    const sam = b.people.find((p) => p.name === 'Sam')!.id
    b = addRecord(b, 'lines', { name: 'Made-up licence', group: 'living', owner: sam, frequency: 'annual', normal: 90, frugal: null, emergency: null, firstDue: 6 }, T1)
    await show(b)
    const names = () => tableRows(card('When each bill falls')).map((r) => r[0])
    expect(names()).toContain('Made-up licence')
    expect(tableRows(card('When each bill falls'))[0]).toHaveLength(6) // an Owner column, with two people
    await click(button(b.people.find((p) => p.id !== sam)!.name))
    expect(names()).not.toContain('Made-up licence')
    await click(button('Sam'))
    expect(names()).toContain('Made-up licence')
  })

  it('with no quarterly or annual bills, says where they come from, and goes to Budget', async () => {
    const b = madeUp()
    await show({ ...b, lines: b.lines.filter((l) => l.frequency !== 'quarterly' && l.frequency !== 'annual') })
    expect(text(card('No quarterly or annual bills'))).toContain("A line's frequency and first due month are set in its dialog on Budget.")
    await click(button('Go to Budget'))
    expect(host.querySelector('h1')?.textContent).toBe('Budget')
  })
})
