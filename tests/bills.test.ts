// Step 9: the bills calendar's engine (src/engine/bills.ts), by hand, with
// made-up lines: when each bill falls, what each costs in the tracking plan,
// what's left out, a person's view, the order, and what's due soon. Excel's
// own Bills sheet is compared in bills-workbook.test.ts.
import { describe, expect, it } from 'vitest'
import { billsCalendar, dueInMonth, dueSoon, lineInMonth, type DatedLine } from '../src/engine'
import { SHARED } from '../src/engine/types'

const line = (over: Partial<DatedLine> = {}): DatedLine => ({
  id: 'l1',
  name: 'Made-up bill',
  group: 'home',
  owner: SHARED,
  frequency: 'quarterly',
  normal: 300,
  frugal: null,
  emergency: null,
  firstDue: null,
  ...over,
})

describe('when a bill falls', () => {
  it.each([
    [1, [1, 4, 7, 10]],
    [2, [2, 5, 8, 11]],
    [3, [3, 6, 9, 12]],
    [11, [2, 5, 8, 11]],
  ])('a quarterly bill first due in month %i falls in %j', (first, months) => {
    const c = billsCalendar([line({ firstDue: first })], 'normal')
    expect(c.bills[0].months).toEqual(months)
    expect(c.byMonth).toEqual(Array.from({ length: 12 }, (_, i) => (months.includes(i + 1) ? 300 : 0)))
    expect(c.scheduled).toBe(1200)
  })

  it('an annual bill falls in its month only', () => {
    const c = billsCalendar([line({ frequency: 'annual', normal: 1200, firstDue: 9 })], 'normal')
    expect(c.bills[0].months).toEqual([9])
    expect(c.bills[0].perYear).toBe(1200)
    expect(c.byMonth[8]).toBe(1200)
    expect(c.scheduled).toBe(1200)
  })

  it("is step 8's rule: a bill's months are those budget vs actual plans it in (D67)", () => {
    for (const frequency of ['quarterly', 'annual'] as const)
      for (let first = 1; first <= 12; first++) {
        const l = line({ frequency, firstDue: first })
        const fromActuals = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => lineInMonth(l, 'normal', m, first) !== 0)
        expect(billsCalendar([l], 'normal').bills[0].months, `${frequency} from ${first}`).toEqual(fromActuals)
        expect(fromActuals.every((m) => dueInMonth(frequency, first, m))).toBe(true)
      }
  })

  it("a bill with no first due month is in no month, and its year's value is unscheduled", () => {
    const c = billsCalendar([line({ id: 'q' }), line({ id: 'a', frequency: 'annual', normal: 500 }), line({ id: 'd', firstDue: 1 })], 'normal')
    expect(c.unscheduled.total).toBe(300 * 4 + 500)
    expect(c.unscheduled.bills.map((b) => b.line.id)).toEqual(['a', 'q'].sort())
    expect(c.bills.find((b) => b.line.id === 'q')!.months).toEqual([])
    expect(c.scheduled).toBe(1200)
  })
})

describe('what each bill costs', () => {
  it("is the tracking plan's amount: its override, else Normal", () => {
    const l = line({ firstDue: 1, frugal: 250, emergency: null })
    expect(billsCalendar([l], 'frugal').bills[0].each).toBe(250)
    expect(billsCalendar([l], 'emergency').bills[0].each).toBe(300)
    expect(billsCalendar([l], 'frugal').byMonth[0]).toBe(250)
  })

  it('a bill paused in the plan keeps its months and adds 0 (D72)', () => {
    const c = billsCalendar([line({ firstDue: 2, emergency: 0 })], 'emergency')
    expect(c.bills[0]).toMatchObject({ each: 0, paused: true, perYear: 0, months: [2, 5, 8, 11] })
    expect(c.byMonth.every((v) => v === 0)).toBe(true)
    expect(c.scheduled).toBe(0)
    expect(billsCalendar([line({ firstDue: 2, emergency: 0 })], 'normal').bills[0].paused).toBe(false)
  })

  it("a Normal amount of 0 isn't a pause", () => {
    expect(billsCalendar([line({ firstDue: 2, normal: 0 })], 'normal').bills[0]).toMatchObject({ each: 0, paused: false })
    expect(billsCalendar([line({ firstDue: 2, normal: 0 })], 'frugal').bills[0]).toMatchObject({ each: 0, paused: false })
  })

  it("a bill with nothing to pay isn't counted as unscheduled: it adds nothing", () => {
    const c = billsCalendar([line({ id: 'p', frugal: 0 }), line({ id: 'z', normal: 0 }), line({ id: 'u' })], 'frugal')
    expect(c.unscheduled.bills.map((b) => b.line.id)).toEqual(['u'])
    expect(c.unscheduled.total).toBe(1200)
  })

  it('leaves out weekly, fortnightly and monthly lines, whatever their first due month', () => {
    const c = billsCalendar(
      [line({ id: 'w', frequency: 'weekly', firstDue: 1 }), line({ id: 'f', frequency: 'fortnightly' }), line({ id: 'm', frequency: 'monthly', firstDue: 3 })],
      'normal',
    )
    expect(c.bills).toEqual([])
    expect(c.scheduled).toBe(0)
    expect(c.unscheduled.total).toBe(0)
  })
})

describe('a view and the order', () => {
  const sam = 'person-sam'
  const lines = [
    line({ id: 'shared', name: 'Shared water', firstDue: 3 }),
    line({ id: 'riley', name: 'Riley rego', owner: 'riley', frequency: 'annual', normal: 800, firstDue: 3 }),
    line({ id: 'sam', name: 'Sam gym fee', owner: sam, frequency: 'annual', normal: 400, firstDue: 1 }),
  ]

  it("a person's view has their own bills and Shared ones (D40)", () => {
    expect(billsCalendar(lines, 'normal', { person: sam }).bills.map((b) => b.line.id)).toEqual(['sam', 'shared'])
    expect(billsCalendar(lines, 'normal', { person: 'riley' }).bills.map((b) => b.line.id)).toEqual(['riley', 'shared'])
    expect(billsCalendar(lines, 'normal').bills).toHaveLength(3)
  })

  it('orders by first due month, then name in any case; no month last', () => {
    const c = billsCalendar(
      [line({ id: 'z', name: 'zoo pass', firstDue: 3 }), line({ id: 'n', name: 'No month' }), line({ id: 'a', name: 'Apple', firstDue: 3 }), line({ id: 'j', name: 'Jan bill', firstDue: 1 })],
      'normal',
    )
    expect(c.bills.map((b) => b.line.id)).toEqual(['j', 'a', 'z', 'n'])
  })
})

describe("what's due this month and next (D71)", () => {
  const c = billsCalendar(
    [
      line({ id: 'water', name: 'Water', firstDue: 1 }),
      line({ id: 'gifts', name: 'Gifts', frequency: 'annual', normal: 600, firstDue: 12 }),
      line({ id: 'rates', name: 'Rates', firstDue: 2 }),
      line({ id: 'cover', name: 'Cover', frequency: 'annual', normal: 400 }),
    ],
    'normal',
  )
  const ids = (month: number) => dueSoon(c, month).map((d) => `${d.month}:${d.bill.line.id}`)

  it("lists this month's bills, then next month's", () => {
    expect(ids(4)).toEqual(['4:water', '5:rates'])
    expect(ids(3)).toEqual(['4:water'])
  })

  it("goes from December into January, and never lists a bill with no month", () => {
    expect(ids(12)).toEqual(['12:gifts', '1:water'])
    expect(ids(11)).toEqual(['11:rates', '12:gifts'])
  })

  it("leaves out a bill paused in the plan: it isn't paid", () => {
    const paused = billsCalendar([line({ id: 'water', firstDue: 1, frugal: 0 }), line({ id: 'rates', firstDue: 2 })], 'frugal')
    expect(dueSoon(paused, 1).map((d) => d.bill.line.id)).toEqual(['rates'])
  })
})
