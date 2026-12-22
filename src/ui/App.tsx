// The window: the side menu with the pages (design §11), and the page chosen.
// Plain React state, no router: the app has one window and eleven pages, Purchase
// among them only until settlement (D77).
//
// Since step 3 it holds the budget loaded from budget.json (src/data/load.ts)
// and saves each change by itself (src/data/saver.ts, D46); above every page
// it shows the backup reminder when it's due (D25, D44), and says so if the
// data couldn't be read or saved. Since step 4 it imports the budget workbook
// (Settings › Data and backups), and This month says to while the budget is
// empty. Since step 5 it works out the budget's figures (the engine,
// runBudget) after each change, shows This month and Budget, and keeps the
// Household / person view the two pages share. Since step 6 it also holds the
// open years of transactions (transactions-2027.json…), each saved by itself
// when it changes, and shows Tracking. Since step 7 every change to them ends
// with the sorting rules and fee pairs worked out again (rules.ts, sortAll), and
// it makes, changes and deletes the rules (Tracking's card, Settings). Since
// step 8 it marks months complete for budget vs actual (D68). Since step 10 it
// shows Money order, and adds, changes and removes the reserve ledger's entries.
// Since step 11 it shows Purchase (in the menu until settlement, D77), changes
// the estimates, and records, changes and takes away the settlement (D78, D79).
// Since step 12 it shows Loan and what-ifs and changes the loan's what-if.
// Since step 14 it shows Net worth, and adds, changes and removes month-ends.
// Since step 15 it shows Investing; since step 15b, Super, with the Household /
// person view, and adds, changes and removes each person's super balances.
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useMemo, useRef, useState } from 'react'
import { closeMonth, reopenMonth } from '../data/actuals'
import { backupDue, daysSinceBackup } from '../data/backup'
import {
  addPartner,
  addRecord,
  BEFORE_IMPORT_FILE,
  BUDGET_FILE,
  cantRemove,
  changeRecord,
  changeSettings,
  importInto,
  isEmpty,
  removeLine,
  removeRecord,
  rulesFor,
  serialize,
  toInputs,
  type Imported,
} from '../data/budget-file'
import { normalWords, sortAll, sortedByRule, wordsProblem, wouldSort, type RuleDraft } from '../data/rules'
import { loadYears, type Loaded, type YearState } from '../data/load'
import { bringInRedraw, changeLoanWhatIf, declineLoanOffer } from '../data/loan'
import { addOffsetBalance, changeOffsetAdd, changeOffsetBalance, removeOffsetBalance } from '../data/offset'
import { bringInWhatIfs, changeWhatIf, declineWhatIfsOffer } from '../data/whatifs'
import { bringInInvesting, changeInvesting, declineInvestingOffer } from '../data/investing'
import { addMonthEnd, bringInNetWorth, changeMonthEnd, changeSettlementBalances, declineNetWorthOffer, removeMonthEnd } from '../data/networth'
import { changePurchase, changeSettlement, purchasePageShown, settle, showPurchasePage, unsettle } from '../data/purchase'
import { addEntry, changeEntry, removeEntry } from '../data/reserve'
import { addSuperBalance, changeInflation, changeSuperBalance, changeSuperSetting, removeSuperBalance } from '../data/superannuation'
import { createSaver, type Saver, type SaveState } from '../data/saver'
import type { Store } from '../data/store'
import { localDate, pretendDate, setPretendDate } from '../data/today'
import { serializeYear, transactionsFile } from '../data/transactions-file'
import {
  addImported,
  addTransaction,
  changeTransaction,
  changeWhat,
  hiddenBefore,
  inAccount,
  removeTransaction,
  sortedTo,
  undoImport,
  unsortLine,
  yearsToLoad,
  type Years,
} from '../data/transactions'
import type { BudgetFile, TransactionsFile } from '../data/types'
import { runBudget, type BudgetFigures } from '../engine'
import { BackupBanner } from './BackupBanner'
import { ExportBanner } from './ExportBanner'
import type { ExportOutcome, OfferedExport } from './ImportIng'
import { Bills } from './Bills'
import { Budget, type BudgetEdits } from './Budget'
import { Loan, type LoanEdits } from './Loan'
import { MoneyOrder, type MoneyOrderEdits } from './MoneyOrder'
import { NetWorth, type NetWorthEdits } from './NetWorth'
import { Investing, type InvestingEdits } from './Investing'
import { PAGES, type PageId } from './pages'
import { Purchase, type PurchaseEdits } from './Purchase'
import { Settings } from './Settings'
import { Super, type SuperEdits } from './Super'
import { ING_ORANGE } from './SettingsAccounts'
import { HOUSEHOLD, viewOf, ViewSwitch, type ViewId } from './Switch'
import { applyTheme, type Theme } from './theme'
import { ThisMonth } from './ThisMonth'
import { Tracking, type TrackingEdits } from './Tracking'
import { MONTHS } from './words'

type Figures = { ok: true; figures: BudgetFigures } | { ok: false; problem: string }

export function App({
  start = 'month',
  store,
  loaded,
  years: loadedYears = {},
  onDisk: listedYears,
  saveDelay = 500,
}: {
  start?: PageId
  store: Store
  loaded: Loaded
  /** The years of transactions opened at start (main.tsx); any not given are opened here. */
  years?: Record<number, YearState>
  /** The years with a transactions file, as main.tsx found them; listed here if not given. */
  onDisk?: number[]
  saveDelay?: number
}) {
  const [current, setCurrent] = useState<PageId>(start)
  const [budget, setBudget] = useState<BudgetFile | null>(loaded.budget)
  const [save, setSave] = useState<SaveState>(loaded.budget ? loaded.save : { state: 'saved' })
  // The theme when budget.json couldn't be read: works, but isn't kept.
  const [unsavedTheme, setUnsavedTheme] = useState<Theme>('system')
  const [notNow, setNotNow] = useState(false)
  const [pretend, setPretend] = useState(() => (store.dev ? pretendDate() : null))
  const [notice, setNotice] = useState<string | null>(null)
  // Set once closing found a change still unsaved: the next close goes ahead without it.
  const [closeWarned, setCloseWarned] = useState(false)
  const closeWarnedRef = useRef(false)
  // The newest budget, for two changes made before the screen catches up.
  const latest = useRef(budget)
  const saver = useMemo(() => createSaver(store, BUDGET_FILE, setSave, saveDelay), [store, saveDelay])
  const [viewId, setViewId] = useState<ViewId>(HOUSEHOLD)
  // The open years of transactions, and each one's saving (step 6).
  const [years, setYears] = useState(loadedYears)
  const yearsRef = useRef(years)
  const [yearSaves, setYearSaves] = useState<Record<number, SaveState>>({})
  const savers = useRef(new Map<number, Saver>())
  const [onDisk, setOnDisk] = useState<number[] | null>(listedYears ?? null)
  // The words passed over on Tracking's "New rule?" card (Skip), until RJPACC closes.
  const [skipped, setSkipped] = useState<string[]>([])
  // The ING exports folder (step 18, D121–D126): the exports waiting there, those
  // passed over with Not now (until RJPACC closes), and the one being previewed.
  const exportsFolder = useExports(store)
  const [exportsNotNow, setExportsNotNow] = useState<string[]>([])
  const [offered, setOffered] = useState<OfferedExport | null>(null)
  const offers = useRef(0)
  useToday()

  const today = pretend ?? localDate()
  const theme = budget?.settings.theme ?? unsavedTheme
  const page = PAGES.find((p) => p.id === current)!
  const view = viewOf(viewId, budget?.people ?? [])

  // Every figure, worked out again after each change (a few milliseconds).
  // A file that reads back right always works out; the message is a safeguard.
  const figures = useMemo((): Figures | null => {
    if (!budget) return null
    try {
      return { ok: true, figures: runBudget(toInputs(budget)) }
    } catch (e) {
      return { ok: false, problem: String(e instanceof Error ? e.message : e) }
    }
  }, [budget])

  useEffect(() => applyTheme(theme), [theme])

  // The years with a transactions file, if main.tsx didn't say.
  useEffect(() => {
    if (onDisk !== null) return
    let gone = false
    store
      .years()
      .then((ys) => !gone && setOnDisk(ys))
      .catch((e) => !gone && setNotice(`RJPACC couldn't list the transaction files: ${String(e instanceof Error ? e.message : e)}`))
    return () => {
      gone = true
    }
  }, [store, onDisk])

  // Every year with a file, and the years tracking covers (D56), opened as tracking start moves back or a new year comes.
  const trackingStart = budget?.settings.trackingStart ?? null
  useEffect(() => {
    if (!trackingStart) return
    const missing = yearsToLoad(trackingStart, today, onDisk ?? []).filter((y) => !(y in yearsRef.current))
    if (missing.length === 0) return
    let gone = false
    void loadYears(store, missing).then((got) => {
      if (gone) return
      // Any opened meanwhile stay as they are (they may have changed since).
      yearsRef.current = { ...got, ...yearsRef.current }
      setYears(yearsRef.current)
    })
    return () => {
      gone = true
    }
  }, [store, trackingStart, today, onDisk])

  // The years that read back right: the ones that can be shown and changed.
  const openYears = useMemo(() => okYears(years), [years])

  // Once every year is open, the sorting is worked out once (step 7): data from
  // before step 7 gets its fees and rebates paired, and a year a failed save left
  // behind catches up, before anything is shown as Not sorted that shouldn't be.
  const sortedOnOpen = useRef(false)
  useEffect(() => {
    if (sortedOnOpen.current || !latest.current || transactionsProblem()) return
    sortedOnOpen.current = true
    updateYears(same)
  })

  // A first save that failed on opening is tried again (saving needs a change to save).
  useEffect(() => {
    if (loaded.budget && loaded.save.state === 'failed') saver.change(serialize(loaded.budget))
  }, [loaded, saver])

  // Anything still waiting is saved when the window closes. If that save
  // fails, the window stays open once to say so; closing again closes it.
  useEffect(() => {
    const hide = () => void flushAll()
    window.addEventListener('pagehide', hide)
    let gone = false
    let unlisten: (() => void) | undefined
    if (isTauri()) {
      getCurrentWindow()
        .onCloseRequested(async (event) => {
          const saved = await flushAll()
          if (!saved && !closeWarnedRef.current) {
            event.preventDefault()
            closeWarnedRef.current = true
            setCloseWarned(true)
          }
        })
        .then((u) => (gone ? u() : (unlisten = u)))
        .catch(() => {})
    }
    return () => {
      gone = true
      window.removeEventListener('pagehide', hide)
      unlisten?.()
    }
  }, [saver])

  /** Saves everything waiting now: the budget and every year. Resolves to whether all of it is saved. */
  function flushAll(): Promise<boolean> {
    return Promise.all([saver.flush(), ...[...savers.current.values()].map((s) => s.flush())]).then((all) => all.every(Boolean))
  }

  /** A year's saver, made the first time it's needed: one per file, as the budget's (D46). */
  const yearSaver = (y: number): Saver => {
    let s = savers.current.get(y)
    if (!s) {
      s = createSaver(store, transactionsFile(y), (state) => setYearSaves((all) => ({ ...all, [y]: state })), saveDelay)
      savers.current.set(y, s)
    }
    return s
  }

  /**
   * Changes the transactions (step 6): `change` gets the open years and gives
   * back new ones; each year file it changed is saved. A change it refuses
   * (an imported row's bank fields, a year that can't be read) changes
   * nothing, and says why at the top. Returns whether it was made.
   *
   * Every change ends with the sorting worked out again by the rules as they
   * are now (step 7, sortAll): an import's new rows are sorted, a rebate
   * pairs with its fee, an undone import's fee goes back to Not sorted. A
   * rule's own change is passed as no change to the years (`same`), and the
   * sorting does the rest. `rules` are the budget's, unless a change to the
   * budget that's about to be made takes some away (a line removed).
   */
  const updateYears = (change: (ys: Years, now: string) => Years, rules = latest.current?.rules ?? []): boolean => {
    const before = okYears(yearsRef.current)
    let next: Years
    try {
      const now = new Date().toISOString()
      next = sortAll(change(before, now), rules, now)
    } catch (e) {
      setNotice(`That change wasn't made: ${String(e instanceof Error ? e.message : e)}.`)
      return false
    }
    const changed = Object.keys(next)
      .map(Number)
      .filter((y) => next[y] !== before[y])
    if (changed.length === 0) return true
    const all = { ...yearsRef.current }
    for (const y of changed) all[y] = { ok: true, file: next[y] }
    yearsRef.current = all
    setYears(all)
    for (const y of changed) yearSaver(y).change(serializeYear(next[y]))
    return true
  }

  /** Changes the budget; returns whether the change was made. */
  const update = (change: (b: BudgetFile, now: string) => BudgetFile): boolean => {
    if (!latest.current) return false
    let next: BudgetFile
    try {
      next = change(latest.current, new Date().toISOString())
    } catch (e) {
      // A change the data refuses (the screens check first, so this is a safeguard): nothing changes, and it says why.
      setNotice(`That change wasn't made: ${String(e instanceof Error ? e.message : e)}.`)
      return false
    }
    latest.current = next
    setBudget(next)
    saver.change(serialize(next))
    return true
  }

  /**
   * Makes, changes or deletes a sorting rule (step 7, D62–D63): the rule in
   * budget.json, then the transactions sorted again by the rules as they now
   * are. Only once every year is open and readable, so no year is left sorted
   * by a rule that's gone. Returns whether it was made.
   */
  const changeRules = (what: string, change: (b: BudgetFile, now: string) => BudgetFile): boolean => {
    const why = transactionsProblem()
    if (why) {
      setNotice(`That rule wasn't ${what}: ${why}.`)
      return false
    }
    return update(change) && updateYears(same)
  }
  const checkedRule = (b: BudgetFile, draft: RuleDraft): Omit<RuleDraft, 'id'> => {
    const problem = wordsProblem(draft.words, b.rules, draft.id)
    if (problem) throw new Error(problem)
    if (draft.kind === 'spending' && !b.lines.some((l) => l.id === draft.line)) throw new Error('a rule for spending needs one of the budget lines')
    return { words: draft.words.trim().replace(/\s+/g, ' '), kind: draft.kind, line: draft.kind === 'spending' ? draft.line : null }
  }
  const saveRule = (draft: RuleDraft): boolean =>
    changeRules(draft.id ? 'changed' : 'made', (b, now) => {
      const fields = checkedRule(b, draft)
      return draft.id ? changeRecord(b, 'rules', draft.id, fields, now) : addRecord(b, 'rules', fields, now)
    })

  const chooseTheme = (t: Theme) => (budget ? update((b, now) => changeSettings(b, { theme: t }, now)) : setUnsavedTheme(t))
  const backedUp = () => update((b, now) => changeSettings(b, { lastBackup: today }, now))
  const backupDays = (days: number) => update((b, now) => changeSettings(b, { backupDays: days }, now))
  const openFolder = () => {
    setNotice(null)
    store.openFolder().catch((e) => setNotice(`RJPACC couldn't open the folder: ${String(e instanceof Error ? e.message : e)}`))
  }
  // The workbook import (step 4, D50): a budget that isn't empty is kept as
  // budget.before-import.json first (nothing is imported if that fails), then
  // replaced and saved straight away rather than after the usual pause.
  // Resolves to whether that save worked (if not, the banner above says so,
  // and the save is tried again with the next change or on closing).
  //
  // A line the import replaces (one renamed in the workbook) is removed (D50):
  // its transactions go back to Not sorted, as when a line is removed by hand.
  const importBudget = async (imp: Imported): Promise<boolean> => {
    const current = latest.current
    if (!current) throw new Error("budget.json can't be read")
    const now = new Date().toISOString()
    // Today's month, for the levy's due month (the workbook counts months until due, step 13).
    const next = importInto(current, imp, now, today)
    const gone = current.lines.filter((l) => !next.lines.some((n) => n.id === l.id)).map((l) => l.id)
    const why = gone.length > 0 ? transactionsProblem() : null
    if (why) throw new Error(`it replaces lines, and ${why}`)
    if (!isEmpty(current)) {
      try {
        await store.write(BEFORE_IMPORT_FILE, serialize(current))
      } catch (e) {
        throw new Error(`RJPACC couldn't keep the budget as it is now in ${BEFORE_IMPORT_FILE}: ${String(e instanceof Error ? e.message : e)}`)
      }
    }
    if (gone.length > 0 && !updateYears((ys, t) => gone.reduce((y, id) => unsortLine(y, id, t), ys), next.rules)) throw new Error('see the message at the top')
    update(() => next)
    return flushAll()
  }

  /**
   * Why RJPACC can't yet tell which transactions belong to a line or an account
   * (to remove it safely): a year that can't be read, or years still opening.
   * Null once every year with a file is open.
   */
  const transactionsProblem = (): string | null => {
    const refused = Object.keys(yearsRef.current)
      .map(Number)
      .filter((y) => !yearsRef.current[y].ok)
    if (refused.length > 0) return `${transactionsFile(refused[0])} can't be read (see the message at the top), so RJPACC can't tell what belongs to it`
    if (onDisk === null) return 'RJPACC is still finding the transaction files; try again in a moment'
    const start = latest.current?.settings.trackingStart
    if (start && yearsToLoad(start, today, onDisk).some((y) => !(y in yearsRef.current))) return 'RJPACC is still opening the transactions; try again in a moment'
    return null
  }
  const choosePretend = (date: string | null) => {
    setPretendDate(date)
    setPretend(date)
  }

  // Editing the budget (step 5): each change is one record's, with its time (D13).
  const edits: BudgetEdits = {
    onSaveLine: (id, fields) => update((b, now) => (id ? changeRecord(b, 'lines', id, fields, now) : addRecord(b, 'lines', fields, now))),
    // Its transactions go back to Not sorted first, so only once every year is open and readable; otherwise the line stays.
    onRemoveLine: (id) => {
      if (!latest.current?.lines.some((l) => l.id === id)) return
      const why = transactionsProblem()
      if (why) return setNotice(`That line wasn't removed: ${why}.`)
      // The line's rules go with it (D65): the years are sorted again without them, so none sorts back to the line.
      const rules = latest.current.rules.filter((r) => r.line !== id)
      if (updateYears((ys, now) => unsortLine(ys, id, now), rules)) update((b, now) => removeLine(b, id, now))
    },
    sortedTo: (id) => sortedTo(openYears, id),
    rulesTo: (id) => (budget ? rulesFor(budget, [id]).length : 0),
    onSaveIncome: (id, fields) => update((b, now) => (id ? changeRecord(b, 'incomes', id, fields, now) : addRecord(b, 'incomes', fields, now))),
    onRemoveIncome: (id) => update((b, now) => removeRecord(b, 'incomes', id, now)),
  }
  const budgetSettings = budget
    ? {
        people: {
          people: budget.people,
          cantRemove: (id: string) => cantRemove(budget, 'people', id),
          onAdd: (name: string) => update((b, now) => addPartner(b, name, now)),
          onRename: (id: string, name: string) => update((b, now) => changeRecord(b, 'people', id, { name }, now)),
          onRemove: (id: string) => update((b, now) => removeRecord(b, 'people', id, now)),
        },
        settings: budget.settings,
        hidden: hiddenBefore(openYears, budget.settings.trackingStart),
        onPlans: (change: Parameters<typeof changeSettings>[1]) => update((b, now) => changeSettings(b, change, now)),
        accounts: {
          accounts: budget.accounts,
          people: budget.people,
          transactions: (id: string) => inAccount(openYears, id),
          onSave: (id: string | null, fields: Omit<BudgetFile['accounts'][number], 'id' | 'changed'>) =>
            update((b, now) => (id ? changeRecord(b, 'accounts', id, fields, now) : addRecord(b, 'accounts', fields, now))),
          onRemove: (id: string) => {
            // The dialog says so first; this is the safeguard, and it needs every year open and readable.
            const why = transactionsProblem()
            if (why) return setNotice(`That account wasn't removed: ${why}.`)
            if (inAccount(okYears(yearsRef.current), id) > 0) return setNotice("That account wasn't removed: it has transactions.")
            update((b, now) => removeRecord(b, 'accounts', id, now))
          },
        },
        // Settings › Sorting rules (step 7).
        rules: {
          rules: budget.rules,
          lines: budget.lines,
          sorted: (id: string) => sortedByRule(openYears, id),
          wouldSort: (draft: RuleDraft) => wouldSort(openYears, draft, budget.rules),
          onSave: saveRule,
          onRemove: (id: string) => changeRules('deleted', (b, now) => removeRecord(b, 'rules', id, now)),
        },
      }
    : null

  // Tracking (step 6): each change is to the year files, except adding the first account.
  const trackingEdits: TrackingEdits = {
    onAdd: (fields) => void updateYears((ys, now) => addTransaction(ys, fields, now)),
    onChange: (id, fields) => void updateYears((ys, now) => changeTransaction(ys, id, fields, now)),
    onWhat: (id, what) => void updateYears((ys, now) => changeWhat(ys, id, what, now)),
    onRemove: (id) => void updateYears((ys, now) => removeTransaction(ys, id, now)),
    // An account already called that (typed in) becomes the imported one, rather than a second of the same name.
    onAddAccount: () =>
      update((b, now) => {
        const same = b.accounts.find((a) => a.name.trim().toLowerCase() === ING_ORANGE.name.toLowerCase())
        return same ? changeRecord(b, 'accounts', same.id, { imported: true }, now) : addRecord(b, 'accounts', ING_ORANGE, now)
      }),
    // Saved straight away rather than after the usual pause, as the workbook import is: every
    // year it changed, which can be one without new rows (a rebate pairing with last year's fee).
    onImport: async (added) => {
      if (!updateYears((ys) => addImported(ys, added))) throw new Error('see the message at the top')
      const saved = await Promise.all([...savers.current.values()].map((s) => s.flush()))
      return saved.every(Boolean)
    },
    onUndoImport: (at) => void updateYears((ys, now) => undoImport(ys, at, now)),
    onGoToSettings: () => setCurrent('settings'),
    // Sorting rules (step 7): Tracking's "New rule?" card and the transaction's dialog.
    onMakeRule: (draft) => saveRule({ ...draft, id: null }),
    onSkip: (words) => setSkipped((s) => [...s, normalWords(words)]),
    // Budget vs actual (step 8): a month marked complete keeps its plan in budget.json (D68).
    onCloseMonth: (month) => void update((b, now) => closeMonth(b, month, now)),
    onReopenMonth: (month) => void update((b, now) => reopenMonth(b, month, now)),
  }
  // Money order (step 10): the reserve ledger's entries, in budget.json (D75).
  const moneyOrderEdits: MoneyOrderEdits = {
    onSaveEntry: (id, fields) => update((b, now) => (id ? changeEntry(b, id, fields, today, now) : addEntry(b, fields, today, now))),
    onRemoveEntry: (id) => void update((b, now) => removeEntry(b, id, now)),
  }
  // Purchase (step 11): the estimates, and recording the settlement (D18, D78),
  // after which the page leaves the menu (D77) and Money order shows what changed.
  const purchaseEdits: PurchaseEdits = {
    onChange: (change) => void update((b, now) => changePurchase(b, change, now)),
    onSettle: (fields) => {
      if (!update((b, now) => settle(b, fields, today, now))) return false
      setCurrent('money-order')
      return true
    },
    onGoToSettings: () => setCurrent('settings'),
  }
  // Loan and what-ifs (step 12): the what-if's boxes, and the workbook's Redraw figures, offered once (D49);
  // since step 13, the rate and levy what-ifs, and the Rates and Levies sheets' figures, offered the same way.
  const loanEdits: LoanEdits = {
    onChange: (change) => void update((b, now) => changeLoanWhatIf(b, change, today, now)),
    onBringIn: (w) => void update((b, now) => bringInRedraw(b, w, now)),
    onDecline: () => void update((b, now) => declineLoanOffer(b, now)),
    whatIfs: {
      onChange: (box, value) => void update((b, now) => changeWhatIf(b, box, value, today, now)),
      onBringIn: (read) => void update((b, now) => bringInWhatIfs(b, read, today, now)),
      onDecline: () => void update((b, now) => declineWhatIfsOffer(b, now)),
    },
    // Since step 17, the offset account: the what-if's amount added each month, and its balances.
    offset: {
      onAdd: (value) => void update((b, now) => changeOffsetAdd(b, value, now)),
      onSaveBalance: (id, fields) => update((b, now) => (id ? changeOffsetBalance(b, id, fields, today, now) : addOffsetBalance(b, fields, today, now))),
      onRemoveBalance: (id) => void update((b, now) => removeOffsetBalance(b, id, now)),
    },
  }
  // Net worth (step 14): the month-ends and the settlement row's own boxes, and the workbook's NetWorth sheet, offered once (D98).
  const netWorthEdits: NetWorthEdits = {
    onSave: (id, fields) => update((b, now) => (id ? changeMonthEnd(b, id, fields, today, now) : addMonthEnd(b, fields, today, now))),
    onRemove: (id) => void update((b, now) => removeMonthEnd(b, id, now)),
    onSettlement: (s) => update((b, now) => changeSettlementBalances(b, s, now)),
    onBringIn: (n) => void update((b, now) => bringInNetWorth(b, n, now)),
    onDecline: () => void update((b, now) => declineNetWorthOffer(b, now)),
    onGoToPurchase: () => setCurrent('purchase'),
    onGoToSettings: () => setCurrent('settings'),
  }
  // Investing (step 15): the return and monthly amount, and the workbook's Investing sheet, offered once (D49).
  const investingEdits: InvestingEdits = {
    onChange: (box, value) => void update((b, now) => changeInvesting(b, box, value, now)),
    onBringIn: (i) => void update((b, now) => bringInInvesting(b, i, now)),
    onDecline: () => void update((b, now) => declineInvestingOffer(b, now)),
    onGoToMoneyOrder: () => setCurrent('money-order'),
    onGoToNetWorth: () => setCurrent('net-worth'),
  }
  // Super (step 15b): each person's settings and balances, and the household's inflation.
  const superEdits: SuperEdits = {
    onSetting: (person, box, value) => void update((b, now) => changeSuperSetting(b, person, box, value, today, now)),
    onInflation: (value) => void update((b, now) => changeInflation(b, value, now)),
    onSaveBalance: (id, fields) => update((b, now) => (id ? changeSuperBalance(b, id, fields, today, now) : addSuperBalance(b, fields, today, now))),
    onRemoveBalance: (id) => void update((b, now) => removeSuperBalance(b, id, now)),
  }
  // The ING exports folder (step 18): Import reads the oldest waiting and opens its preview on Tracking;
  // once its rows are in, or there's nothing new in it, it's moved into Imported (D124).
  const newExports = exportsFolder.waiting.filter((n) => !exportsNotNow.includes(n))
  // A name passed over is forgotten once it's gone from the folder, so a new file saved under it later is offered.
  useEffect(() => {
    setExportsNotNow((was) => {
      const still = was.filter((n) => exportsFolder.waiting.includes(n))
      return still.length === was.length ? was : still
    })
  }, [exportsFolder.waiting])
  const importExport = async () => {
    const name = newExports[0]
    if (!name) return
    try {
      const text = await store.exports.read(name)
      setOffered({ name, text, n: ++offers.current })
      setCurrent('tracking')
    } catch (e) {
      setNotice(`RJPACC couldn't read ${name} from the ING exports folder: ${String(e instanceof Error ? e.message : e)}.`)
      exportsFolder.refresh()
    }
  }
  const offeredDone = (outcome: ExportOutcome) => {
    const name = offered?.name
    setOffered(null)
    if (!name || outcome === 'closed') return
    if (outcome === 'unreadable') {
      // Set aside, so it doesn't stand in front of the exports after it (D125).
      setExportsNotNow((n) => [...n, name])
      setNotice(`${name} in the ING exports folder isn't an ING export, so RJPACC won't offer it again until it next opens: move or delete it in the folder.`)
      return
    }
    const what = outcome === 'imported' ? `${name}'s rows are in` : `Everything in ${name} was in RJPACC already`
    store.exports
      .fileAway(name)
      .catch((e) => setNotice(`${what}, but it couldn't be moved to the Imported folder: ${String(e instanceof Error ? e.message : e)}. Move or delete it in the folder.`))
      .finally(exportsFolder.refresh)
  }
  const openExportsFolder = () => void store.exports.open().catch((e) => setNotice(String(e instanceof Error ? e.message : e)))
  const refusedYears = Object.entries(years).filter((e): e is [string, { ok: false; problem: string }] => !e[1].ok)
  const failedYears = Object.entries(yearSaves).filter((e): e is [string, { state: 'failed'; problem: string }] => e[1].state === 'failed')

  const showReminder = budget !== null && !notNow && backupDue(budget.settings, today)
  const [year, month] = today.split('-').map(Number)
  const title = page.id === 'month' ? `${MONTHS[month - 1]} ${year}` : page.name
  const shows = (id: PageId) => page.id === id && budget !== null && figures?.ok === true && !isEmpty(budget)

  return (
    <div className="app">
      <nav className="side" aria-label="Pages">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true" />
          <div className="brand-name">RJPACC</div>
        </div>
        {PAGES.filter((p) => p.id !== 'purchase' || purchasePageShown(budget)).map((p) => (
          <button
            key={p.id}
            type="button"
            className="nav"
            aria-current={p.id === current ? 'page' : undefined}
            onClick={() => setCurrent(p.id)}
          >
            {p.name}
          </button>
        ))}
      </nav>
      <main className="page">
        {!loaded.budget && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <h2>RJPACC can't read its data</h2>
              <p>{loaded.problem}.</p>
              <p>
                Nothing is being saved, so the file stays as it is. Close RJPACC, then fix the file or put back the save before it (budget.previous.json, renamed to
                budget.json), and open RJPACC again.
              </p>
              <p className="path">{store.folder}</p>
            </div>
            <div className="banner-buttons">
              <button type="button" className="btn outline" onClick={openFolder}>
                Open folder
              </button>
            </div>
          </section>
        )}
        {save.state === 'failed' && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <h2>Your last change isn't saved</h2>
              <p>
                {save.problem}.{' '}
                {closeWarned
                  ? "It still couldn't be saved on closing. Close RJPACC again to close without it."
                  : 'RJPACC will try again with your next change, and when it closes.'}
              </p>
            </div>
          </section>
        )}
        {refusedYears.map(([y, state]) => (
          <section key={`refused-${y}`} className="banner" role="alert">
            <div className="banner-text">
              <h2>RJPACC can't read {transactionsFile(Number(y))}</h2>
              <p>{state.problem}.</p>
              <p>
                That year's transactions aren't shown, and nothing is saved to the file, so it stays as it is. Close RJPACC, then fix the file or put back the save
                before it ({transactionsFile(Number(y)).replace('.json', '.previous.json')}, renamed), and open RJPACC again.
              </p>
            </div>
            <div className="banner-buttons">
              <button type="button" className="btn outline" onClick={openFolder}>
                Open folder
              </button>
            </div>
          </section>
        ))}
        {failedYears.map(([y, state]) => (
          <section key={`unsaved-${y}`} className="banner" role="alert">
            <div className="banner-text">
              <h2>Your last change to {transactionsFile(Number(y))} isn't saved</h2>
              <p>
                {state.problem}.{' '}
                {closeWarned
                  ? "It still couldn't be saved on closing. Close RJPACC again to close without it."
                  : 'RJPACC will try again with your next change, and when it closes.'}
              </p>
            </div>
          </section>
        ))}
        {notice && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <p>{notice}</p>
            </div>
          </section>
        )}
        {showReminder && (
          <BackupBanner
            days={daysSinceBackup(budget.settings, today)}
            everBackedUp={budget.settings.lastBackup !== null}
            folder={store.folder}
            onOpenFolder={openFolder}
            onBackedUp={backedUp}
            onNotNow={() => setNotNow(true)}
          />
        )}
        {budget && offered === null && newExports.length > 0 && (
          <ExportBanner
            names={newExports}
            folder={store.exports.folder}
            onImport={() => void importExport()}
            onOpenFolder={openExportsFolder}
            onNotNow={() => setExportsNotNow((n) => [...n, ...newExports])}
          />
        )}
        {figures?.ok === false && (
          <section className="banner" role="alert">
            <div className="banner-text">
              <p>RJPACC couldn't work out the budget's figures: {figures.problem}.</p>
            </div>
          </section>
        )}
        <div className="page-head">
          <h1>{title}</h1>
          {budget && (page.id === 'month' || page.id === 'budget' || page.id === 'tracking' || page.id === 'bills' || page.id === 'super') && <ViewSwitch people={budget.people} view={view} onView={setViewId} />}
        </div>
        {(page.id === 'month' || page.id === 'budget' || page.id === 'money-order' || page.id === 'purchase' || page.id === 'loan' || page.id === 'net-worth' || page.id === 'investing') &&
        figures?.ok === false ? (
          <div className="cards">
            <section className="card">
              <p className="sub">
                The figures can't be shown until the problem at the top is fixed. The budget as it was before the last save is in the data folder as
                budget.previous.json.
              </p>
            </section>
          </div>
        ) : shows('month') && figures?.ok ? (
          <ThisMonth figures={figures.figures} tracking={budget!.settings.trackingPlan} months={budget!.settings.reserveMonths} view={view} />
        ) : shows('money-order') && figures?.ok ? (
          <MoneyOrder budget={budget!} figures={figures.figures} today={today} edits={moneyOrderEdits} onGoToPurchase={() => setCurrent('purchase')} />
        ) : shows('loan') && figures?.ok ? (
          <Loan budget={budget!} figures={figures.figures} today={today} edits={loanEdits} />
        ) : shows('net-worth') && figures?.ok ? (
          <NetWorth budget={budget!} figures={figures.figures} today={today} edits={netWorthEdits} />
        ) : shows('investing') && figures?.ok ? (
          <Investing budget={budget!} figures={figures.figures} today={today} edits={investingEdits} />
        ) : page.id === 'super' && budget ? (
          <Super budget={budget} today={today} view={view} edits={superEdits} />
        ) : page.id === 'purchase' && budget && figures?.ok ? (
          <Purchase budget={budget} figures={figures.figures} today={today} edits={purchaseEdits} />
        ) : page.id === 'budget' && budget && figures?.ok ? (
          <Budget budget={budget} figures={figures.figures} view={view} edits={edits} />
        ) : page.id === 'tracking' && budget ? (
          <Tracking
            budget={budget}
            years={openYears}
            today={today}
            view={view}
            skipped={skipped}
            edits={trackingEdits}
            offered={offered}
            onOfferedDone={offeredDone}
            onOpenExportsFolder={openExportsFolder}
          />
        ) : page.id === 'bills' && budget ? (
          <Bills budget={budget} view={view} today={today} edits={edits} onGoToBudget={() => setCurrent('budget')} />
        ) : page.id === 'settings' ? (
          <Settings
            theme={theme}
            onTheme={chooseTheme}
            budget={budgetSettings}
            data={{
              folder: store.folder,
              settings: budget?.settings ?? null,
              today,
              onOpenFolder: openFolder,
              onBackedUp: backedUp,
              onBackupDays: backupDays,
              importing: budget ? { empty: isEmpty(budget), onImport: importBudget } : null,
              exports: { folder: store.exports.folder, problem: exportsFolder.problem, onOpen: openExportsFolder },
              settlement:
                budget && figures?.ok
                  ? {
                      purchase: budget.purchase,
                      estimate: figures.figures.purchase,
                      today,
                      onChange: (fields) => update((b, now) => changeSettlement(b, fields, today, now)),
                      onUndo: () => void update((b, now) => unsettle(b, now)),
                      onShowPage: (show) => void update((b, now) => showPurchasePage(b, show, now)),
                      onGoToPurchase: () => setCurrent('purchase'),
                    }
                  : null,
            }}
            dev={store.dev ? { pretend, onPretend: choosePretend } : null}
          />
        ) : (page.id === 'month' || page.id === 'money-order' || page.id === 'loan' || page.id === 'net-worth' || page.id === 'investing') && budget && isEmpty(budget) ? (
          <div className="cards">
            <section className="card" aria-labelledby="start">
              <h2 id="start">Start by importing your workbook</h2>
              <p className="sub">
                RJPACC's budget is empty. Import your budget workbook in Settings › Data and backups, and your lines, plans, purchase and reserve come across
                as they are in the spreadsheet. Or start from nothing in Budget, adding your pay and lines one by one.
              </p>
              <div className="buttons">
                <button type="button" className="btn main" onClick={() => setCurrent('settings')}>
                  Go to Settings
                </button>
                <button type="button" className="btn outline" onClick={() => setCurrent('budget')}>
                  Go to Budget
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="cards">
            <section className="card">
              <p className="sub">Nothing here yet: built in {page.builtIn}.</p>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}

/**
 * Draws the app again each minute and when the window comes back into view,
 * so "today" (read on each draw) moves on past midnight while RJPACC stays
 * open, and a reminder due today shows.
 */
function useToday(): void {
  const [, redraw] = useState(0)
  useEffect(() => {
    const again = () => redraw((n) => n + 1)
    const timer = setInterval(again, 60_000)
    window.addEventListener('focus', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [])
}

/**
 * The exports waiting in the ING exports folder (step 18, D123): listed when
 * RJPACC opens, whenever its window comes back into view (a file saved from
 * the browser shows when you switch back), and after one is moved. A folder
 * that can't be read or made gives none, with the problem for Settings.
 */
function useExports(store: Store): { waiting: string[]; problem: string | null; refresh: () => void } {
  const [waiting, setWaiting] = useState<string[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const refresh = useMemo(
    () => () =>
      void store.exports.list().then(
        (names) => {
          setWaiting((was) => (was.length === names.length && was.every((n, i) => n === names[i]) ? was : names))
          setProblem(null)
        },
        (e) => {
          setWaiting([])
          setProblem(String(e instanceof Error ? e.message : e))
        },
      ),
    [store],
  )
  useEffect(() => {
    refresh()
    const again = () => document.visibilityState === 'visible' && refresh()
    window.addEventListener('focus', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.removeEventListener('focus', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [refresh])
  return { waiting, problem, refresh }
}

/** No change to the years: a rule's change, after which the sorting is worked out again. */
const same = (ys: Years): Years => ys

/** The years whose files read back right. */
function okYears(years: Record<number, YearState>): Years {
  const out: Record<number, TransactionsFile> = {}
  for (const [y, state] of Object.entries(years)) if (state.ok) out[Number(y)] = state.file
  return out
}
