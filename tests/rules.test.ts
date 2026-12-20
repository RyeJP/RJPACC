// Step 7: sorting rules and the international fee pairs (src\data\rules.ts;
// D61–D65): the words offered from ING's descriptions, matching as whole words
// in any case with the longest winning, sorting everything again after each
// change without touching what's sorted by hand, rules changed and deleted,
// fees paired with their rebates, the import preview's sorting, and the made-up
// exports imported one after another with the rules carrying over.
// Every description and figure is made up.
import { describe, expect, it } from 'vitest'
import { addRecord, changeRecord, emptyBudget, importInto, parseBudget, removeLine, removeRecord, serialize } from '../src/data/budget-file'
import { planImport, readIngExport } from '../src/data/ing-csv'
import {
  isFee,
  isRebate,
  lastHandChoice,
  matches,
  offeredWords,
  pairedIds,
  ruleFor,
  sortAll,
  sortedByRule,
  sortNew,
  wordsProblem,
  wouldSort,
} from '../src/data/rules'
import { addImported, addTransaction, allTransactions, changeTransaction, changeWhat, undoImport, unsortLine, type Years } from '../src/data/transactions'
import { emptyYear, parseYear, serializeYear } from '../src/data/transactions-file'
import { PAIR, type BudgetFile, type Rule, type Transaction } from '../src/data/types'
import { MADE_UP_ING } from './helpers/made-up'

const T0 = '2027-02-06T09:00:00.000Z'
const T1 = '2027-02-07T09:00:00.000Z'
const T2 = '2027-02-08T09:00:00.000Z'
const T3 = '2027-03-09T09:00:00.000Z'
const ACC = 'acc-orange'
const years = (...ys: number[]): Years => Object.fromEntries(ys.map((y) => [y, emptyYear(y)]))
const { jan: JAN, feb: FEB, mar: MAR } = MADE_UP_ING

const rule = (id: string, words: string, over: Partial<Rule> = {}): Rule => ({ id, changed: T0, words, kind: 'spending', line: 'line-groceries', ...over })

let n = 0
const tx = (description: string, cents: number, over: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`,
  changed: T0,
  date: '2027-01-10',
  description,
  cents,
  account: ACC,
  balanceCents: null,
  imported: T0,
  kind: 'unsorted',
  line: null,
  sortedBy: null,
  ...over,
})
const withTx = (...list: Transaction[]): Years => ({ 2027: { ...emptyYear(2027), transactions: list } })
const all = (ys: Years) => allTransactions(ys)
const byDesc = (ys: Years, start: string) => all(ys).filter((t) => t.description.startsWith(start))

function importInto2027(text: string, existing: Years, now: string): Years {
  const r = readIngExport(text)
  if (!r.ok) throw new Error(r.problem)
  return addImported(existing, planImport(r.rows, ACC, allTransactions(existing), '2027-01-01', now).toAdd)
}

describe('the words offered (D65)', () => {
  it('a card purchase: the merchant, before the store number and suburb', () => {
    expect(offeredWords('MADE-UP GROCER 0101 SOMEWHERE - Visa Purchase - Receipt 100005')).toBe('MADE-UP GROCER')
    expect(offeredWords('MADE-UP GROCER 0202 ELSEWHERE - Visa Purchase - Receipt 100009')).toBe('MADE-UP GROCER')
    expect(offeredWords('PRETEND CAFE - Visa Purchase - Receipt 100002 In SOMEWHERE Date 01 Jan 2027 Card 000000xxxxxx0000')).toBe('PRETEND CAFE')
  })

  it("ING's other kinds of line: BPAY, a direct debit, a transfer, the fee and its rebate, pay", () => {
    expect(offeredWords('PRETEND POWER CO - BPAY')).toBe('PRETEND POWER CO')
    expect(offeredWords('PRETEND GYM - Direct Debit')).toBe('PRETEND GYM')
    expect(offeredWords('Transfer to Example Savings')).toBe('Transfer to Example Savings')
    expect(offeredWords('International Transaction Fee')).toBe('International Transaction Fee')
    expect(offeredWords('International Transaction Fee Rebate')).toBe('International Transaction Fee Rebate')
    expect(offeredWords('EXAMPLE CO PAYROLL')).toBe('EXAMPLE CO PAYROLL')
  })

  it('a description with a comma and quotes, one starting with a digit, lower case, extra spaces', () => {
    expect(offeredWords('FAKE STREAMING, INC - Visa Purchase - Receipt 100003')).toBe('FAKE STREAMING, INC')
    expect(offeredWords('THE "QUOTED" SHOP, NORTH - Visa Purchase - Receipt 100004')).toBe('THE "QUOTED" SHOP, NORTH')
    expect(offeredWords('7-PRETEND 1234 TOWN - Visa Purchase')).toBe('7-PRETEND')
    expect(offeredWords('pretend deli 22 lane')).toBe('pretend deli')
    expect(offeredWords('  PRETEND   CAFE  - Visa Purchase')).toBe('PRETEND CAFE')
  })

  it('always starts the description it came from', () => {
    for (const line of [...JAN.split('\n'), ...FEB.split('\n'), ...MAR.split('\n')].slice(1)) {
      const r = readIngExport(`Date,Description,Credit,Debit,Balance\n${line}`)
      if (!r.ok || r.rows.length === 0) continue
      const d = r.rows[0].description
      expect(matches(offeredWords(d), d)).toBe(true)
    }
  })
})

describe('matching (D65)', () => {
  it('the start of a description, as whole words, in any case', () => {
    expect(matches('pretend cafe', 'PRETEND CAFE - Visa Purchase')).toBe(true)
    expect(matches('PRETEND  CAFE', 'Pretend Cafe')).toBe(true)
    expect(matches('PRETEND CAF', 'PRETEND CAFE - Visa Purchase')).toBe(false)
    expect(matches('PRE', 'PRETEND CAFE')).toBe(false)
    expect(matches('CAFE', 'PRETEND CAFE')).toBe(false)
    expect(matches('MADE-UP', 'MADE-UP GROCER')).toBe(true)
    expect(matches('MADE', 'MADE-UP GROCER')).toBe(true)
    expect(matches('FAKE STREAMING,', 'FAKE STREAMING, INC')).toBe(true)
    expect(matches('   ', 'ANYTHING')).toBe(false)
  })

  it('the longest words win, so a refund can have a rule of its own', () => {
    const rules = [rule('r1', 'PRETEND CAFE'), rule('r2', 'PRETEND CAFE REFUND', { kind: 'irregular-income', line: null })]
    expect(ruleFor(rules, 'PRETEND CAFE - Visa Purchase')?.id).toBe('r1')
    expect(ruleFor(rules, 'PRETEND CAFE REFUND')?.id).toBe('r2')
    expect(ruleFor(rules.slice(0, 1), 'PRETEND CAFE REFUND')?.id).toBe('r1')
    expect(ruleFor(rules, 'PRETEND GYM')).toBeNull()
  })

  it("the words' problems: blank, or a rule for them already (in any case), but not the rule being changed", () => {
    const rules = [rule('r1', 'PRETEND CAFE')]
    expect(wordsProblem('  ', rules)).toMatch(/Words are needed/)
    expect(wordsProblem('pretend  cafe', rules)).toBe("There's already a rule for PRETEND CAFE")
    expect(wordsProblem('PRETEND CAFE', rules, 'r1')).toBeNull()
    expect(wordsProblem('PRETEND GYM', rules)).toBeNull()
  })
})

describe('sorting everything again (D62, D63)', () => {
  it('sorts the Not sorted ones that match, across years, and leaves the rest', () => {
    const a = tx('PRETEND CAFE - Visa Purchase', -450)
    const b = tx('PRETEND CAFE - Visa Purchase', -300, { date: '2026-12-30' })
    const c = tx('PRETEND GYM - Direct Debit', -1990)
    const ys: Years = { 2026: { ...emptyYear(2026), transactions: [b] }, 2027: { ...emptyYear(2027), transactions: [a, c] } }
    const out = sortAll(ys, [rule('r1', 'PRETEND CAFE')], T1)
    expect(all(out).map((t) => [t.description.slice(0, 12), t.kind, t.line, t.sortedBy, t.changed])).toEqual([
      ['PRETEND CAFE', 'spending', 'line-groceries', 'r1', T1],
      ['PRETEND CAFE', 'spending', 'line-groceries', 'r1', T1],
      ['PRETEND GYM ', 'unsorted', null, null, T0],
    ])
  })

  it('never touches one sorted by hand', () => {
    const hand = tx('PRETEND CAFE - Visa Purchase', -450, { kind: 'spending', line: 'line-eating-out' })
    const out = sortAll(withTx(hand), [rule('r1', 'PRETEND CAFE')], T1)
    expect(all(out)[0]).toBe(hand)
  })

  it('changes nothing, not even the times, when nothing is different; an untouched year stays the same object', () => {
    const ys: Years = { 2026: emptyYear(2026), 2027: { ...emptyYear(2027), transactions: [tx('PRETEND CAFE', -450)] } }
    const once = sortAll(ys, [rule('r1', 'PRETEND CAFE')], T1)
    expect(once[2026]).toBe(ys[2026])
    expect(sortAll(once, [rule('r1', 'PRETEND CAFE')], T2)).toBe(once)
    expect(sortAll(ys, [], T1)).toBe(ys)
  })

  it('a changed rule re-sorts what it sorted; changed words let go of what no longer matches and take what does', () => {
    const cafe = tx('PRETEND CAFE - Visa Purchase', -450)
    const refund = tx('PRETEND CAFE REFUND', 450)
    let ys = sortAll(withTx(cafe, refund), [rule('r1', 'PRETEND CAFE')], T1)
    expect(all(ys).every((t) => t.sortedBy === 'r1')).toBe(true)
    ys = sortAll(ys, [rule('r1', 'PRETEND CAFE', { line: 'line-eating-out' })], T2)
    expect(all(ys).map((t) => t.line)).toEqual(['line-eating-out', 'line-eating-out'])
    ys = sortAll(ys, [rule('r1', 'PRETEND CAFE REFUND', { line: 'line-eating-out' })], T2)
    expect(all(ys).map((t) => [t.kind, t.sortedBy])).toEqual([
      ['unsorted', null],
      ['spending', 'r1'],
    ])
  })

  it('a deleted rule sends what it sorted back to Not sorted, or to a shorter rule that matches', () => {
    const cafe = tx('PRETEND CAFE REFUND', 450)
    const rules = [rule('short', 'PRETEND'), rule('long', 'PRETEND CAFE', { kind: 'not-spending', line: null })]
    let ys = sortAll(withTx(cafe), rules, T1)
    expect(all(ys)[0]).toMatchObject({ kind: 'not-spending', sortedBy: 'long' })
    ys = sortAll(ys, rules.slice(0, 1), T2)
    expect(all(ys)[0]).toMatchObject({ kind: 'spending', line: 'line-groceries', sortedBy: 'short' })
    ys = sortAll(ys, [], T2)
    expect(all(ys)[0]).toMatchObject({ kind: 'unsorted', line: null, sortedBy: null })
  })

  it('choosing by hand afterwards takes it out of the rule; a removed line sends its transactions back to Not sorted', () => {
    let ys = sortAll(withTx(tx('PRETEND CAFE', -450)), [rule('r1', 'PRETEND CAFE')], T1)
    const id = all(ys)[0].id
    ys = changeWhat(ys, id, { kind: 'spending', line: 'line-eating-out' }, T2)
    expect(all(ys)[0]).toMatchObject({ line: 'line-eating-out', sortedBy: null })
    expect(sortAll(ys, [rule('r1', 'PRETEND CAFE')], T2)).toBe(ys)
    ys = unsortLine(ys, 'line-eating-out', T2)
    expect(all(ys)[0]).toMatchObject({ kind: 'unsorted', sortedBy: null })
  })

  it("editing a typed-in one's other fields keeps it sorted by its rule; choosing differently makes it by hand (review)", () => {
    const fields = { date: '2027-01-10', description: 'PRETEND CAFE', cents: -500, account: 'cash', what: { kind: 'unsorted' as const } }
    let ys = sortAll(addTransaction(years(2027), fields, T0), [rule('r1', 'PRETEND CAFE')], T0)
    const t = all(ys)[0]
    ys = changeTransaction(ys, t.id, { ...fields, cents: -650, what: { kind: 'spending', line: 'line-groceries' } }, T1)
    expect(all(ys)[0]).toMatchObject({ cents: -650, sortedBy: 'r1' })
    ys = changeTransaction(ys, t.id, { ...fields, what: { kind: 'spending', line: 'line-eating-out' } }, T2)
    expect(all(ys)[0]).toMatchObject({ line: 'line-eating-out', sortedBy: null })
  })

  it('a typed-in one is sorted by hand when added; one added Not sorted is sorted by a rule that matches', () => {
    const ys = addTransaction(years(2027), { date: '2027-01-10', description: 'PRETEND CAFE', cents: -500, account: 'cash', what: { kind: 'unsorted' } }, T1)
    expect(all(ys)[0].sortedBy).toBeNull()
    expect(all(sortAll(ys, [rule('r1', 'PRETEND CAFE')], T1))[0]).toMatchObject({ kind: 'spending', sortedBy: 'r1' })
  })

  it('the counts for the screens: what a rule would sort, what it sorts, what was last chosen by hand', () => {
    const list = [
      tx('PRETEND CAFE - one', -450),
      tx('PRETEND CAFE - two', -300),
      tx('PRETEND CAFE - three', -200, { kind: 'spending', line: 'line-eating-out' }),
      tx('PRETEND GYM', -1990),
    ]
    const ys = withTx(...list)
    const draft = { id: null, words: 'pretend cafe', kind: 'spending' as const, line: 'line-groceries' }
    expect(wouldSort(ys, draft, [])).toBe(2)
    expect(wouldSort(ys, { ...draft, words: '' }, [])).toBe(0)
    // A longer rule already there keeps what it sorts.
    expect(wouldSort(ys, draft, [rule('r9', 'PRETEND CAFE - one')])).toBe(1)
    const sorted = sortAll(ys, [rule('r1', 'PRETEND CAFE')], T1)
    expect(sortedByRule(sorted, 'r1')).toBe(2)
    expect(lastHandChoice(all(sorted), 'PRETEND CAFE')).toEqual({ kind: 'spending', line: 'line-eating-out' })
    expect(lastHandChoice(all(sorted), 'PRETEND GYM')).toBeNull()
  })
})

describe('international fees and their rebates (D64)', () => {
  const fee = (date: string, cents = -57, over: Partial<Transaction> = {}) => tx('International Transaction Fee', cents, { date, ...over })
  const rebate = (date: string, cents = 57, over: Partial<Transaction> = {}) => tx('International Transaction Fee Rebate', cents, { date, ...over })

  it("ING's wording: a fee is money out, a rebate money in", () => {
    expect(isFee(fee('2027-01-05'))).toBe(true)
    expect(isFee(rebate('2027-01-05'))).toBe(false)
    expect(isRebate(rebate('2027-01-05'))).toBe(true)
    expect(isRebate(rebate('2027-01-05', -57))).toBe(false)
    expect(isFee(tx('PRETEND FEE', -57))).toBe(false)
  })

  it('the same day, or the rebate up to 7 days later; not 8, not before, not another amount or account', () => {
    const pairs = (...list: Transaction[]) => [...pairedIds(list)].length / 2
    expect(pairs(fee('2027-01-05'), rebate('2027-01-05'))).toBe(1)
    expect(pairs(fee('2027-01-05'), rebate('2027-01-12'))).toBe(1)
    expect(pairs(fee('2027-01-05'), rebate('2027-01-13'))).toBe(0)
    expect(pairs(fee('2027-01-05'), rebate('2027-01-04'))).toBe(0)
    expect(pairs(fee('2027-01-05'), rebate('2027-01-05', 58))).toBe(0)
    expect(pairs(fee('2027-01-05'), rebate('2027-01-05', 57, { account: 'other' }))).toBe(0)
    expect(pairs(fee('2027-12-30'), rebate('2028-01-02'))).toBe(1)
  })

  it('one to one: two fees and one rebate pair once, the older fee first', () => {
    const f1 = fee('2027-01-05')
    const f2 = fee('2027-01-06')
    const r = rebate('2027-01-06')
    expect([...pairedIds([f2, r, f1])].sort()).toEqual([f1.id, r.id].sort())
  })

  it('a pair already made keeps its rebate when an older fee of the same amount comes in later (review)', () => {
    const kept = sortAll(withTx(fee('2027-03-10', -120), rebate('2027-03-12', 120)), [], T0)
    const [f, r] = all(kept)
    const older = fee('2027-03-06', -120)
    const out = sortAll({ 2027: { ...kept[2027], transactions: [older, f, r] } }, [], T1)
    expect(all(out).map((t) => [t.date, t.sortedBy])).toEqual([
      ['2027-03-06', null],
      ['2027-03-10', PAIR],
      ['2027-03-12', PAIR],
    ])
  })

  it('pairs are Not spending, sorted by the pair; a fee not rebated is left for a rule, which gets only that one', () => {
    const f1 = fee('2027-01-05')
    const r1 = rebate('2027-01-05')
    const f2 = fee('2027-01-20', -123)
    const rules = [rule('bank', 'International Transaction Fee', { line: 'line-bank-fees' })]
    const out = all(sortAll(withTx(f1, r1, f2), rules, T1))
    expect(out.map((t) => [t.kind, t.sortedBy])).toEqual([
      ['not-spending', PAIR],
      ['not-spending', PAIR],
      ['spending', 'bank'],
    ])
    expect(all(sortAll(withTx(f1, r1, f2), [], T1)).map((t) => t.kind)).toEqual(['not-spending', 'not-spending', 'unsorted'])
  })

  it('a fee sorted by hand stays out of the pairing', () => {
    const f = fee('2027-01-05', -57, { kind: 'spending', line: 'line-bank-fees' })
    const out = all(sortAll(withTx(f, rebate('2027-01-05')), [], T1))
    expect(out.map((t) => [t.kind, t.sortedBy])).toEqual([
      ['spending', null],
      ['unsorted', null],
    ])
  })

  it("a rebate in a later import pairs with the earlier fee; undoing that import sends the fee back to Not sorted", () => {
    let ys = addImported(years(2027), [fee('2027-01-30', -70, { imported: T0 })])
    ys = sortAll(ys, [], T0)
    expect(all(ys)[0].kind).toBe('unsorted')
    ys = sortAll(addImported(ys, [rebate('2027-02-02', 70, { imported: T1 })]), [], T1)
    expect(all(ys).map((t) => t.sortedBy)).toEqual([PAIR, PAIR])
    ys = sortAll(undoImport(ys, T1, T2), [], T2)
    expect(all(ys).map((t) => [t.kind, t.sortedBy])).toEqual([['unsorted', null]])
  })
})

describe("an import's rows, sorted (D62, D64)", () => {
  it('the preview sorts the new rows as adding will: by the rules, and pairs with a fee kept already', () => {
    const kept = [tx('International Transaction Fee', -70, { date: '2027-02-14' })]
    const toAdd = [tx('International Transaction Fee Rebate', 70, { date: '2027-02-15' }), tx('PRETEND CAFE - x', -450), tx('PRETEND GYM', -1990)]
    const out = sortNew(kept, toAdd, [rule('r1', 'PRETEND CAFE')])
    expect(out.map((t) => [t.kind, t.sortedBy])).toEqual([
      ['not-spending', PAIR],
      ['spending', 'r1'],
      ['unsorted', null],
    ])
  })

  it('January, then rules, then February and March: the later imports arrive sorted (the build plan\'s test)', () => {
    let ys = sortAll(importInto2027(JAN, years(2026, 2027), T0), [], T0)
    // January's fee and rebate pair on their own.
    expect(byDesc(ys, 'International').map((t) => t.sortedBy)).toEqual([PAIR, PAIR])
    const rules: Rule[] = [
      rule('grocer', offeredWords('MADE-UP GROCER 0101 SOMEWHERE - Visa Purchase')),
      rule('cafe', 'PRETEND CAFE', { line: 'line-eating-out' }),
      rule('pay', 'EXAMPLE CO PAYROLL', { kind: 'income', line: null }),
      rule('savings', 'Transfer to Example Savings', { kind: 'not-spending', line: null }),
      rule('streaming', 'FAKE STREAMING, INC', { line: 'line-streaming' }),
    ]
    ys = sortAll(ys, rules, T1)
    const janLeft = all(ys).filter((t) => t.date >= '2027-01-01' && t.kind === 'unsorted').map((t) => t.description)
    expect(janLeft).toEqual(['THE "QUOTED" SHOP, NORTH - Visa Purchase - Receipt 100004', 'PRETEND POWER CO - BPAY'])

    ys = sortAll(importInto2027(FEB, ys, T2), rules, T2)
    ys = sortAll(importInto2027(MAR, ys, T3), rules, T3)
    const fromMar = all(ys).filter((t) => t.imported === T3)
    expect(fromMar).toHaveLength(14)
    expect(fromMar.map((t) => [t.date, t.kind, t.sortedBy ?? '-'])).toEqual([
      ['2027-02-10', 'income', 'pay'],
      ['2027-02-12', 'spending', 'grocer'],
      ['2027-02-14', 'unsorted', '-'],
      ['2027-02-14', 'not-spending', PAIR],
      ['2027-02-15', 'not-spending', PAIR],
      ['2027-02-18', 'spending', 'cafe'],
      ['2027-02-19', 'spending', 'cafe'],
      ['2027-02-22', 'not-spending', 'savings'],
      ['2027-02-24', 'income', 'pay'],
      ['2027-03-01', 'spending', 'streaming'],
      ['2027-03-03', 'unsorted', '-'],
      ['2027-03-03', 'unsorted', '-'],
      ['2027-03-06', 'spending', 'grocer'],
      ['2027-03-08', 'unsorted', '-'],
    ])
  })
})

describe('the rules in budget.json', () => {
  const budget = (): BudgetFile => emptyBudget('2027-01-01', T0)
  const withLine = (): BudgetFile =>
    addRecord(budget(), 'lines', { name: 'Groceries', group: 'living', owner: 'shared', frequency: 'weekly', normal: 100, frugal: null, emergency: null, firstDue: null }, T0)

  it('saved and read back are the same; a file from before step 7 reads as having none', () => {
    const b = withLine()
    const line = b.lines[0].id
    const withRules = addRecord(addRecord(b, 'rules', { words: 'PRETEND CAFE', kind: 'spending', line }, T0), 'rules', { words: 'EXAMPLE CO PAYROLL', kind: 'income', line: null }, T0)
    expect(parseBudget(serialize(withRules))).toEqual({ ok: true, file: withRules })
    const { rules: _, ...old } = b
    expect(parseBudget(JSON.stringify(old))).toEqual({ ok: true, file: b })
  })

  it('refuses blank words, the same words twice (in any case), a spending rule without its line, an unknown kind', () => {
    const b = withLine()
    const text = (rules: object[]) => serialize({ ...b, rules } as BudgetFile)
    const ok = { id: 'r1', changed: T0, words: 'PRETEND CAFE', kind: 'income', line: null }
    expect(parseBudget(text([ok]))).toMatchObject({ ok: true })
    expect(parseBudget(text([{ ...ok, words: '  ' }]))).toMatchObject({ ok: false, problem: 'budget.json › rules[0] › words is empty' })
    expect(parseBudget(text([ok, { ...ok, id: 'r2', words: 'pretend  cafe' }]))).toMatchObject({ ok: false, problem: 'budget.json › rules[1] has the same words as an earlier rule' })
    expect(parseBudget(text([{ ...ok, kind: 'spending' }]))).toMatchObject({ ok: false, problem: expect.stringContaining('line should be set for spending') })
    expect(parseBudget(text([{ ...ok, kind: 'unsorted' }]))).toMatchObject({ ok: false, problem: expect.stringContaining('kind should be one of') })
    expect(parseBudget(text([{ ...ok, kind: 'spending', line: b.lines[0].id }]))).toMatchObject({ ok: true })
    expect(parseBudget(text([{ ...ok, kind: 'spending', line: 'gone' }]))).toMatchObject({ ok: false, problem: "budget.json › rules[0] › line isn't one of the budget's lines" })
  })

  it('a rule can be changed and removed, and its removal is noted (D52)', () => {
    let b = addRecord(budget(), 'rules', { words: 'PRETEND CAFE', kind: 'income', line: null }, T0)
    const id = b.rules[0].id
    b = changeRecord(b, 'rules', id, { kind: 'not-spending' }, T1)
    expect(b.rules[0]).toMatchObject({ kind: 'not-spending', changed: T1 })
    b = removeRecord(b, 'rules', id, T2)
    expect(b.rules).toEqual([])
    expect(b.removed).toEqual([{ id, list: 'rules', changed: T2 }])
  })

  it("removing a line removes its rules (D65); the others stay", () => {
    let b = withLine()
    const line = b.lines[0].id
    b = addRecord(b, 'rules', { words: 'MADE-UP GROCER', kind: 'spending', line }, T0)
    b = addRecord(b, 'rules', { words: 'EXAMPLE CO PAYROLL', kind: 'income', line: null }, T0)
    const groceries = b.rules[0].id
    const after = removeLine(b, line, T1)
    expect(after.lines).toEqual([])
    expect(after.rules.map((r) => r.words)).toEqual(['EXAMPLE CO PAYROLL'])
    expect(after.removed).toEqual([
      { id: line, list: 'lines', changed: T1 },
      { id: groceries, list: 'rules', changed: T1 },
    ])
  })

  it("importing the workbook again keeps the rules, but not those for a line it replaces", () => {
    let b = withLine()
    const line = b.lines[0].id
    b = addRecord(b, 'rules', { words: 'MADE-UP GROCER', kind: 'spending', line }, T0)
    b = addRecord(b, 'rules', { words: 'EXAMPLE CO PAYROLL', kind: 'income', line: null }, T0)
    const imp = { inputs: { people: [], incomes: [], lines: [], settings: { cashBuffer: 0, etfTarget: 0, extraLoanTarget: 0, trackingPlan: 'normal' as const, reserveMonths: 0, maxPrice: 0 }, purchase: b.purchase, reserve: [] }, firstDue: {} }
    const after = importInto(b, imp, T1)
    expect(after.rules.map((r) => r.words)).toEqual(['EXAMPLE CO PAYROLL'])
    expect(after.removed.filter((r) => r.list === 'rules')).toHaveLength(1)
  })
})

describe('the year file, with what sorted each one', () => {
  it('saved and read back are the same', () => {
    const year = { ...emptyYear(2027), transactions: [tx('A', -1, { kind: 'spending', line: 'l', sortedBy: 'r1' }), tx('B', -1, { kind: 'not-spending', sortedBy: PAIR }), tx('C', -1)] }
    const text = serializeYear(year)
    const back = parseYear(text, 2027)
    expect(back).toEqual({ ok: true, file: year })
    expect(back.ok && serializeYear(back.file)).toBe(text)
  })

  it("refuses one marked as sorted by a rule that isn't sorted, and a pair that isn't Not spending", () => {
    const text = serializeYear({ ...emptyYear(2027), transactions: [tx('A', -1, { sortedBy: 'r1' })] })
    expect(parseYear(text, 2027)).toMatchObject({ ok: false, problem: "transactions-2027.json › transactions[0] › sortedBy should be null for one that isn't sorted" })
    const pair = serializeYear({ ...emptyYear(2027), transactions: [tx('A', -1, { kind: 'spending', line: 'l', sortedBy: PAIR })] })
    expect(parseYear(pair, 2027)).toMatchObject({ ok: false, problem: 'transactions-2027.json › transactions[0] › a fee or rebate paired (sortedBy "pair") should be not-spending' })
  })
})
