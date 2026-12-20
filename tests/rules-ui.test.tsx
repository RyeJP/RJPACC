// @vitest-environment happy-dom
// Step 7 on screen: Tracking's "New rule?" card (D61) with Skip and its
// problems, the transaction dialog's "Also make a rule" and its note on what
// sorted it, Settings › Sorting rules (add, change and re-sort, delete back to
// Not sorted, D63), the ING import's preview sorting the new rows (D62), the
// fee and rebate chips (D64), and a removed line taking its rules (D65).
// The made-up workbook and made-up ING exports stand in for Riley's; files are
// kept in memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import { parseYear } from '../src/data/transactions-file'
import { PAIR, type BudgetFile, type TransactionsFile } from '../src/data/types'
import { App } from '../src/ui/App'
import type { PageId } from '../src/ui/pages'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES, MADE_UP_ING } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-03-10'
const { jan: JAN, feb: FEB, mar: MAR } = MADE_UP_ING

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

async function show(start: PageId, budget: BudgetFile = madeUp(), files: Record<string, string> = {}) {
  store = memoryStore({ 'budget.json': serialize(budget), ...files })
  const loaded = await loadBudget(store, TODAY, T0)
  store.writes.length = 0
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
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
const card = () => host.querySelector<HTMLElement>('section[aria-labelledby="new-rule"]')
const budgetSaved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const year = (y: number): TransactionsFile => {
  const parsed = parseYear(store.files.get(`transactions-${y}.json`)!, y)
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
async function tick(label: string) {
  const box = [...host.querySelectorAll('label.check')].find((l) => l.textContent?.startsWith(label))?.querySelector('input')
  if (!box) throw new Error(`no ${label} tick box`)
  await click(box)
}
const rowText = () => [...host.querySelectorAll('section[aria-labelledby="transactions"] tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent))
const tiles = () => [...dialog()!.querySelectorAll('.tile')].map((t) => t.textContent)

async function choose(name: string, text: string) {
  const input = host.querySelector<HTMLInputElement>('[data-testid="ing-file"]')!
  Object.defineProperty(input, 'files', { value: [new File([text], name)], configurable: true })
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
  await settle()
}
async function importFile(name: string, text: string) {
  await choose(name, text)
  const add = buttons(dialog()!).find((b) => b.textContent === 'Add ING Orange Everyday')
  if (add) await click(add)
  await click(buttons(dialog()!).find((b) => b.textContent?.startsWith('Add '))!)
}
const lineId = (b: BudgetFile, i: number) => b.lines[i].id

describe('the "New rule?" card (D61, D62)', () => {
  it('offers the newest Not sorted one shown, with its merchant as the words and how many it sorts', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    expect(card()?.textContent).toContain('New rule?')
    expect(field('Descriptions starting', card()!).value).toBe('PRETEND CAFE')
    // The café on the 20th, the two on the 2nd and its refund.
    expect(card()!.textContent).toContain('and 3 more not sorted yet, and every later one')
    expect(field('Sorted as', card()!).value).toBe('')
  })

  it('asks for what they are sorted as, and refuses words that are not the start of the description', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('Make the rule', card()!))
    expect(card()!.textContent).toContain("Choose what they're sorted as.")
    type(field('Descriptions starting', card()!), 'PRETEND CAF')
    expect(card()!.textContent).toContain('The words should be the start of this description, as whole words')
    expect(budgetSaved().rules).toEqual([])
  })

  it('Make the rule sorts this one and every other match, and says so; the next offer is the next merchant', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    pick(field('Sorted as', card()!), `line:${lineId(b, 0)}`)
    await click(button('Make the rule', card()!))
    expect(host.textContent).toContain(`Made the rule PRETEND CAFE → ${b.lines[0].name}: 4 sorted.`)
    const [r] = budgetSaved().rules
    expect(r).toMatchObject({ words: 'PRETEND CAFE', kind: 'spending', line: lineId(b, 0) })
    expect(year(2027).transactions.filter((t) => t.sortedBy === r.id).map((t) => t.description.slice(0, 19))).toEqual([
      'PRETEND CAFE - Visa',
      'PRETEND CAFE REFUND',
      'PRETEND CAFE - Visa',
      'PRETEND CAFE - Visa',
    ])
    expect(field('Descriptions starting', card()!).value).toBe('PRETEND POWER CO')
  })

  it('Skip passes over the words until RJPACC closes', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('Skip', card()!))
    expect(field('Descriptions starting', card()!).value).toBe('PRETEND POWER CO')
    await click(button('Skip', card()!))
    expect(field('Descriptions starting', card()!).value).toBe('MADE-UP GROCER')
    await click(button('Settings'))
    await click(button('Tracking'))
    await click(button('Previous month'))
    await click(button('Previous month'))
    expect(field('Descriptions starting', card()!).value).toBe('MADE-UP GROCER')
  })

  it("starts with what was last chosen by hand for those words", async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    // The 2nd's café, sorted by hand.
    const cafe = buttons().filter((x) => x.textContent?.startsWith('PRETEND CAFE - Visa Purchase - Receipt 100002'))[0]
    await click(cafe)
    pick(field('What it is', dialog()!), `line:${lineId(b, 1)}`)
    await click(button('Save', dialog()!))
    expect(field('Sorted as', card()!).value).toBe(`line:${lineId(b, 1)}`)
    expect(card()!.textContent).toContain('and 2 more not sorted yet')
  })
})

describe("the transaction's dialog (D61)", () => {
  it('sorting a Not sorted one by hand offers a rule, unticked; ticked, the rule sorts it and the rest', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('EXAMPLE CO PAYROLL'))
    expect(dialog()!.textContent).not.toContain('Also make a rule')
    pick(field('What it is', dialog()!), 'income')
    await tick('Also make a rule')
    expect(field('Descriptions starting', dialog()!).value).toBe('EXAMPLE CO PAYROLL')
    expect(dialog()!.textContent).toContain('It sorts this one.')
    await click(button('Save', dialog()!))
    const [r] = budgetSaved().rules
    expect(r).toMatchObject({ words: 'EXAMPLE CO PAYROLL', kind: 'income', line: null })
    expect(year(2027).transactions.find((t) => t.description === 'EXAMPLE CO PAYROLL')).toMatchObject({ kind: 'income', sortedBy: r.id })
    await click(button('EXAMPLE CO PAYROLL'))
    expect(dialog()!.textContent).toContain('Sorted by the rule EXAMPLE CO PAYROLL.')
    expect(dialog()!.textContent).not.toContain('Also make a rule')
  })

  it('unticked, it is sorted by hand only; the words are checked when ticked', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('EXAMPLE CO PAYROLL'))
    pick(field('What it is', dialog()!), 'income')
    await tick('Also make a rule')
    type(field('Descriptions starting', dialog()!), 'PAYROLL')
    await click(button('Save', dialog()!))
    expect(dialog()!.textContent).toContain('The words should be the start of this description')
    await tick('Also make a rule')
    await click(button('Save', dialog()!))
    expect(dialog()).toBeNull()
    expect(budgetSaved().rules).toEqual([])
    expect(year(2027).transactions.find((t) => t.description === 'EXAMPLE CO PAYROLL')).toMatchObject({ kind: 'income', sortedBy: null })
  })

  it('a typed-in one can make a rule too, which sorts it', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    await click(button('Add a transaction'))
    type(field('Description', dialog()!), 'MADE-UP GROCER cash')
    type(field('Amount', dialog()!), '12')
    type(field('Date', dialog()!), '2027-01-21')
    pick(field('What it is', dialog()!), `line:${lineId(b, 2)}`)
    await tick('Also make a rule')
    expect(field('Descriptions starting', dialog()!).value).toBe('MADE-UP GROCER cash')
    type(field('Descriptions starting', dialog()!), 'MADE-UP GROCER')
    expect(dialog()!.textContent).toContain('It sorts this one and 1 more not sorted yet.')
    await click(button('Add', dialog()!))
    const [r] = budgetSaved().rules
    expect(year(2027).transactions.filter((t) => t.sortedBy === r.id)).toHaveLength(2)
  })
})

describe('the fee and its rebate (D64)', () => {
  it('show as Fee, rebated and Rebate; the paired fee says so in its dialog', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    const pair = rowText().filter((r) => r[1]?.startsWith('International'))
    expect(pair.map((r) => r[2])).toEqual(['Rebate', 'Fee, rebated'])
    await click(button('International Transaction Fee'))
    expect(dialog()!.textContent).toContain('Paired with its rebate')
  })
})

describe('the import preview (D62, D64)', () => {
  it('says what the rules and pairs will sort, and shows the rows sorted', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    pick(field('Sorted as', card()!), `line:${lineId(b, 0)}`)
    await click(button('Make the rule', card()!))
    await importFile('feb.csv', FEB)
    await choose('mar.csv', MAR)
    // March's 14 new: two cafés by the rule, a fee and its rebate paired.
    expect(tiles()[0]).toContain('2 sorted by your rules, 2 are fees and rebates paired; 10 will need sorting')
    const chips = [...dialog()!.querySelectorAll('tbody tr')].map((r) => r.querySelectorAll('td')[2].textContent)
    expect(chips).toEqual(['Not sorted', 'Not sorted', 'Not sorted', 'Not sorted', 'Not sorted'])
    await click(button('Add 14 transactions', dialog()!))
    expect(year(2027).transactions.filter((t) => t.sortedBy === PAIR)).toHaveLength(4)
    expect(year(2027).transactions.filter((t) => t.description === 'PRETEND CAFE REFUND' && t.kind === 'spending')).toHaveLength(2)
  })
})

describe('Settings › Sorting rules (D63)', () => {
  async function withCafeRule(b: BudgetFile) {
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    pick(field('Sorted as', card()!), `line:${lineId(b, 0)}`)
    await click(button('Make the rule', card()!))
    await click(button('Settings'))
  }

  it('lists each rule with what it sorts as and how many', async () => {
    const b = madeUp()
    await withCafeRule(b)
    const rules = host.querySelector('section[aria-labelledby="rules"]')!
    expect([...rules.querySelectorAll('tbody tr')].map((r) => r.textContent)).toEqual([`PRETEND CAFE${b.lines[0].name}4`])
  })

  it('changing what a rule sorts as re-sorts what it sorted', async () => {
    const b = madeUp()
    await withCafeRule(b)
    await click(button('PRETEND CAFE'))
    expect(dialog()!.textContent).toContain('It sorts 4 now; saved, it would sort 4.')
    pick(field('Sorted as', dialog()!), 'not-spending')
    await click(button('Save', dialog()!))
    expect(year(2027).transactions.filter((t) => t.description.startsWith('PRETEND CAFE')).map((t) => t.kind)).toEqual(['not-spending', 'not-spending', 'not-spending', 'not-spending'])
  })

  it('deleting a rule says how many, then sends them back to Not sorted', async () => {
    const b = madeUp()
    await withCafeRule(b)
    await click(button('PRETEND CAFE'))
    await click(button('Delete rule', dialog()!))
    expect(dialog()!.textContent).toContain('The 4 transactions it sorted go back to Not sorted, unless another rule matches them.')
    await click(button('Delete', dialog()!))
    expect(budgetSaved().rules).toEqual([])
    expect(budgetSaved().removed.filter((r) => r.list === 'rules')).toHaveLength(1)
    expect(year(2027).transactions.filter((t) => t.description.startsWith('PRETEND CAFE')).every((t) => t.kind === 'unsorted' && t.sortedBy === null)).toBe(true)
  })

  it('a rule added here sorts the matches; the same words again are refused', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('Settings'))
    await click(button('Add a rule'))
    type(field('Descriptions starting', dialog()!), 'transfer to example savings')
    pick(field('Sorted as', dialog()!), 'not-spending')
    expect(dialog()!.textContent).toContain('It would sort 1 not sorted yet')
    await click(button('Add', dialog()!))
    expect(year(2027).transactions.find((t) => t.description === 'Transfer to Example Savings')).toMatchObject({ kind: 'not-spending' })
    await click(button('Add a rule'))
    type(field('Descriptions starting', dialog()!), 'Transfer to Example Savings')
    pick(field('Sorted as', dialog()!), 'income')
    await click(button('Add', dialog()!))
    expect(dialog()!.textContent).toContain("There's already a rule for transfer to example savings")
  })
})

describe('removing a line with rules (D65)', () => {
  it('says the rules go too, and takes them', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    pick(field('Sorted as', card()!), `line:${lineId(b, 0)}`)
    await click(button('Make the rule', card()!))
    await click(button('Budget'))
    await click(button(b.lines[0].name))
    await click(button('Remove line'))
    expect(dialog()!.textContent).toContain('The 4 transactions sorted to it go back to Not sorted, or to another sorting rule that matches. The sorting rule for it is deleted.')
    await click(button('Remove'))
    expect(budgetSaved().rules).toEqual([])
    expect(year(2027).transactions.filter((t) => t.description.startsWith('PRETEND CAFE')).every((t) => t.kind === 'unsorted')).toBe(true)
  })
})

describe('found in the review', () => {
  /** A year file as step 6 wrote it: a fee and its rebate, both Not sorted, nothing on what sorted them. */
  const step6Year = (): string =>
    JSON.stringify({
      format: 1,
      year: 2027,
      transactions: [
        { id: 'f', changed: T0, date: '2027-01-05', description: 'International Transaction Fee', cents: -57, account: 'acc', balanceCents: 100, imported: T0, kind: 'unsorted', line: null },
        { id: 'r', changed: T0, date: '2027-01-05', description: 'International Transaction Fee Rebate', cents: 57, account: 'acc', balanceCents: 157, imported: T0, kind: 'unsorted', line: null },
      ],
      removed: [],
    })

  it("a year from before step 7 has its fee and rebate paired once it's open, and saved", async () => {
    await show('tracking', madeUp(), { 'transactions-2027.json': step6Year() })
    expect(year(2027).transactions.map((t) => [t.kind, t.sortedBy])).toEqual([
      ['not-spending', PAIR],
      ['not-spending', PAIR],
    ])
  })

  it("the dialog's rule is refused when a longer rule already sorts the transaction", async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    await click(button('Settings'))
    await click(button('Add a rule'))
    type(field('Descriptions starting', dialog()!), 'PRETEND CAFE TAKEAWAY')
    pick(field('Sorted as', dialog()!), `line:${lineId(b, 1)}`)
    await click(button('Add', dialog()!))
    await click(button('Tracking'))
    await click(button('Add a transaction'))
    type(field('Description', dialog()!), 'PRETEND CAFE TAKEAWAY 2')
    type(field('Amount', dialog()!), '9')
    pick(field('What it is', dialog()!), `line:${lineId(b, 0)}`)
    await tick('Also make a rule')
    type(field('Descriptions starting', dialog()!), 'PRETEND CAFE')
    await click(button('Add', dialog()!))
    expect(dialog()!.textContent).toContain('The rule PRETEND CAFE TAKEAWAY sorts this one, its words being longer')
    expect(budgetSaved().rules.map((r) => r.words)).toEqual(['PRETEND CAFE TAKEAWAY'])
  })

  it("deleting a rule while a year can't be read keeps the dialog open, and says why", async () => {
    const b = madeUp()
    const withRule: BudgetFile = { ...b, rules: [{ id: 'r1', changed: T0, words: 'PRETEND CAFE', kind: 'income', line: null }] }
    await show('settings', withRule, { 'transactions-2027.json': '{ not json' })
    await click(button('PRETEND CAFE'))
    await click(button('Delete rule', dialog()!))
    await click(button('Delete', dialog()!))
    expect(dialog()).not.toBeNull()
    expect(host.textContent).toContain("That rule wasn't deleted: transactions-2027.json can't be read")
    expect(budgetSaved().rules).toHaveLength(1)
  })
})
