# RJPACC design

Written 2026-12-18 at the close of discovery, from D1–D30 (`02-decisions-index.md`). The workbook's logic, which the maths reproduces, is in `06-spreadsheet-map.md`. The build order is `07-build-plan.md`.

## 1. The shape of the app

An installed Windows app (D8) on FJAMNG's stack (D17):

- **Tauri 2**, the shell: the window, reading and writing the data files, file pickers, the installer. Later the phone builds (D4).
- **React with TypeScript**, the screens.
- **Vite** builds the screens; **Vitest** runs the tests.

Inside, three layers, each tested on its own:

1. **The engine** (`src/engine/`): all the maths, as plain functions with no screen and no files. Given the budget's inputs, it returns every figure the workbook would show. This is what's tested against the workbook (§9).
2. **The data** (`src/data/`): the shapes of what's stored, loading and saving the data files, the importers (workbook, ING CSV), the sorting rules.
3. **The screens** (`src/ui/`): show what the engine works out, and edit the data. No maths of their own.

Keeping the maths out of the screens means a number can be wrong in only one place, and the screens can be redesigned without touching it.

## 2. People and owners (D16, D24, D27, D30)

- **People:** Riley, and optionally one more (the partner). The partner can be added at any time in Settings.
- **Every income, budget line and account has an owner:** *Shared*, *Riley* or *the partner*.
- **Views:** a switch at the top of the screens: *Household* (everything) or a person (that person's lines plus Shared). With only Riley, the switch is hidden and everything simply shows.
- How Shared costs divide between two people is not in the first version (D30).

## 3. The budget (D7 part 1)

As the workbook (`06-spreadsheet-map.md` §1), with these changes:

- **Income per person** (D24): each person's regular net pay, with a frequency (weekly, fortnightly, monthly). Take-home pay in the cash flow is their sum. Irregular income is never budgeted (D26).
- **Budget lines** replace the fixed rows: as many as needed, in three groups: *living*, *home* (excluding the loan) and *subscriptions*. Each has a name, owner, frequency (weekly, fortnightly, monthly, quarterly, annual; D21), a Normal amount, and Frugal and Emergency overrides (**blank uses Normal, zero pauses it**). Quarterly and annual lines also have a first due month (for the bills calendar).
- **Settings:** cash buffer, ETF target, extra loan target, tracking plan, reserve months to cover, maximum purchase price (D20), tracking start date (1 January 2027, D28), backup reminder days (30, D25).
- **The cash flow and money order per plan:** exactly the workbook's Summary steps, including the investment check and "the Emergency plan never invests or pays extra".
- **Periods:** any figure as weekly, fortnightly, monthly or annual.

## 4. Tracking (D7 part 2)

**Accounts** (D12): a name, owner, kind (everyday, savings, credit card, loan, ETFs, super) and whether it's imported. The first is ING Orange Everyday. A transaction always records its account.

**Transactions:** date, description, amount (money in positive, out negative, kept in whole cents), account, and what it is:

- *spending* against a budget line;
- *income*: regular pay or *irregular income* (D22, D26);
- *not spending*: transfers between the household's own accounts, international fees and their matching rebates (D29). Shown, never counted in budget vs actual.

**Entering transactions:** typed in (D5), or imported from an ING CSV:

- The format, from Riley's export (log §5): headings `Date,Description,Credit,Debit,Balance`; dates `DD/MM/YYYY`; credits positive, debits negative; descriptions quoted when they contain commas (read with a real CSV reader).
- Rows before the tracking start (1 January 2027) are skipped (D28).
- **Re-importing is safe:** a row already imported (same account, date, description, amount and balance) is recognised and skipped, so overlapping exports never double-count. *(Claude's design: a duplicate check is needed for D5 to work; Riley to confirm with the plan.)*
- The importer shows what it will add before adding it.

**Sorting rules** (D11): for card purchases the merchant is the description's first part (before ` - Visa Purchase`). An unsorted transaction offers a rule ("descriptions starting `COLES` → Groceries"); once Riley confirms it, it sorts that transaction and every later one. Rules can be edited or deleted. A rule can also mark *not spending* or *irregular income*.

**Budget vs actual:** per budget line and month against the tracking plan, as the workbook's Actuals sheet: a month counts in the year-to-date figures once it's marked complete; "ahead" is positive when spending is under plan (or pay over plan). In the household and per-person views (§2). Any past year can be chosen (D15).

**Bills calendar:** quarterly and annual lines spread across the months from their first due month; totals per month; the yearly value still unscheduled; what's due in the next few weeks.

## 5. The money order, the what-ifs, net worth, ETFs (D7 parts 3–6)

As the workbook (`06-spreadsheet-map.md` §1–§4):

- **Emergency reserve:** a ledger of cash in and out with a running balance; target = months × the Emergency plan's total monthly spending, including the mortgage (D19); months covered; months to target per plan.
- **Purchase:** the workbook's inputs and checks, with the maximum price a setting (D20). **"Settlement has happened"** (D6, D18): asks for the actual loan balance and the cash actually kept; from then on the loan, the reserve's opening balance and net worth use those, and the Purchase page is hidden (it can be shown again from Settings).
- **Loan and redraw, interest rates, strata levies:** as the workbook. The Schedule sheet behind Redraw and Investing is mapped cell by cell first (`06-spreadsheet-map.md` §3).
- **Net worth:** the settlement row, then month-end balances (property value, loan, cash, ETFs, super, other debts) → equity and net worth, with a chart over time.
- **ETF projections:** value after 5, 10, 20 and 30 years; ETFs first versus loan first.

## 6. Where the data lives (D9, D13) *(Claude's proposal; Riley to confirm with the plan)*

- **One folder, `Documents\RJPACC`**, chosen because it's easy to find and copy to USB (D9). The app shows the folder's path, with an *Open folder* button, in Settings and in the backup reminder.
- Inside it, **JSON files** (plain text, readable in Notepad): `budget.json` (people, accounts, budget lines, settings, rules, purchase, what-if inputs, net worth, the reserve ledger) and one file per year of transactions (`transactions-2027.json`, …). Small: about 2 000 transactions a year is about 0.5 MB.
- **Saved safely**, as FJAMNG does: write a new copy, then swap it in, so a crash never leaves half a file.
- **Ready for syncing later** (D13): every record has a permanent ID and the time it was last changed, which is what a later phone–PC sync needs to merge changes.
- **The dev copy** uses its own test folder, never the real one.

## 7. Backups (D9, D23, D25)

Riley copies the folder to USB by hand. When 30 days (a setting) have passed since Riley last confirmed a backup, a reminder shows on opening the app, with the folder's path, *Open folder*, and **I've backed it up** (records today's date and restarts the count).

## 8. Importing the workbook (D10)

A one-off import reads Riley's real workbook's inputs (income, budget lines and overrides, subscriptions, settings, purchase figures, bill months, reserve ledger, net worth rows) into the data files. Riley's one net-pay figure becomes Riley's income; every line becomes Shared, except where Riley changes it after. It's read on Riley's PC only; nothing from it goes into the repo.

## 9. Testing (D10) *(the method is Claude's proposal; Riley to confirm with the plan)*

- **The made-up workbook:** a script opens a copy of the workbook in Excel (installed on this laptop) and replaces every input and every name with made-up ones. Excel then recalculates and saves it as `tests\fixtures\made-up-budget.xlsx`. An `.xlsx` stores each formula's last result beside the formula, so that file holds both the made-up inputs and the workbook's own answers. Riley checks it holds none of the real figures before it's committed.
- **Engine tests** (Vitest) read the made-up inputs, run the engine, and compare every figure with Excel's own result, to within half a cent.
- **A made-up ING CSV** in the real format (§4) tests the importer: quoting, dates, signs, skipping before the start date, duplicates.
- **Screens** are checked with `look.mjs` (a screenshot and any page errors) on a spare port with test data, never Riley's data.
- All fast tests run with `npm test` and are listed in `.claude\fja-checks.json`, so the commit check runs them.

## 10. Not in the first version

- The phone version (D4) and phone–PC sync (D13): later; the data is ready for them (§6).
- Splitting Shared costs between two people (D30).
- Bank connections and PDF statements: CSV and typing only.
- Planned irregular income (D26).
- Bill patterns beyond the workbook's (D21).

## 11. The look (D32; the pick to come as D33)

To be chosen by Riley from the mockup boards made in step 0a: the design canvas "RJPACC design directions" on claude.ai (https://claude.ai/artifact/V45fhqAj8XqAAXU4dXVCXP, private to Riley). Three directions:

- **A. Ledger:** an accounts book; white paper, ink-dark text, deep green accent, Source Serif 4 headings over Inter, double rules under totals.
- **B. Clear:** roomy cards on soft grey, one blue accent, large figures in Inter Tight.
- **C. Workbook:** close to the spreadsheet; dark sidebar, stone ground, gridded compact tables, brick-red accent, Schibsted Grotesk.

Whatever is picked, these hold *(Claude's proposal; Riley to confirm with the pick)*:

- **Light and dark**, following Windows unless Settings says otherwise.
- **Every colour named once** (`--bg`, `--ink`, `--accent`…) for each theme, and the screens use only the names (explainers: "Named colours"). A test checks both themes name the same colours.
- **Each plan keeps its own colour** everywhere (Normal, Frugal, Emergency); the tracking plan is marked.
- **Under and over plan** differ in lightness as well as colour, and always say "under" or "over" in words, so colour is never the only sign.
- **Text contrast at least 4.5:1** in both themes; figures in tabular numerals so columns line up.
- **Fonts bundled with the app** (Fontsource), so it works offline.
