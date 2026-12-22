# RJPACC build plan

Proposed 2026-12-18 at the close of discovery (log §7); **agreed by Riley the same day (D31, log §8).**

Each step is built with the `fja-step` skill: planned in plan mode and agreed, built, tested on test data, looked at (screens), reviewed with `/code-review`, documented, committed and pushed, reported, then Riley's go-ahead. Each "Riley tries" item also becomes a to-do. The order follows D7; all of it is the first version (D14). Effort: **high** for engine and import steps (maths, tricky logic), **medium** for screens and setup.

The real workbook and ING exports are read only on Riley's PC, and only in steps that say so; tests use made-up data (design §9).

| Step | What | Parts of D7 |
|---|---|---|
| 0a | The look: design directions (D32); B picked (D33) | n/a |
| 0b | App skeleton; built 2026-12-20 (D34, D35) | n/a |
| 1 | The made-up workbook; built 2026-12-20 (D36–D39), checked by Riley | 1 |
| 2 | Engine: budget, cash flow, money order; built 2026-12-20 (D40–D42) | 1, 3 |
| 3 | Data files, saving, backup reminder; built 2026-12-20 (D43–D48) | n/a |
| 4 | Importing the workbook; built 2026-12-20 (D49–D51), tried by Riley | 1 |
| 5 | Budget screens; built 2026-12-20 (D52–D55), tried by Riley | 1 |
| 6 | Transactions: typing in and ING import; built 2026-12-20 (D56–D60), tried by Riley | 2 |
| 7 | Sorting rules; built 2026-12-21 (D61–D65) | 2 |
| 8 | Budget vs actual; built 2026-12-21 (D66–D69) | 2 |
| 9 | Bills calendar; built 2026-12-21 (D70–D72) | 2 |
| 10 | Emergency reserve and money order screens; built 2026-12-21 (D73–D76) | 3 |
| 11 | Purchase and the settlement switch; built 2026-12-21 (D77–D80) | 4 |
| 12 | Loan schedule and redraw; built 2026-12-22 (D84–D87) | 4 |
| 13 | Interest rates and strata levies; built 2026-12-22 (D89–D93) | 4 |
| 14 | Net worth; built 2026-12-22 (D94–D99) | 5 |
| 15 | ETF projections; built 2026-12-22 (D100–D103) | 6 |
| 15b | Superannuation: tracking and projections; added 2026-12-21 (D81), built 2026-12-22 (D104–D110) | 5, 6 |
| 16 | Installer and first release; built 2026-12-22 (D111–D113), release 1.0.0 | n/a |
| 17 | The offset account; added and built 2026-12-22 (D115–D120) | 4 |
| 18 | ING exports from a folder; added and built 2026-12-22 (D121–D126) | 2 |

## Step 0a: The look (high)

Added 2026-12-18 (D32, log §9). Three design directions as mockup boards on a claude.ai design canvas, private to Riley ("RJPACC design directions"): the window and side menu, This month, Tracking, budget vs actual and the backup reminder, in light and dark, with made-up figures. Riley picks one or a mix; the pick is written into `03-design.md` §11 as the colours, fonts and light/dark rules the app follows.
- **Checked:** text contrast in both themes (4.5:1 for every pair); the boards read through for anything cut off or overlapping.
- **Riley tries:** looks at the boards in light and dark, and picks.
- **Done 2026-12-18:** Riley picked B, Clear (D33, log §10). Claude then drew B for every page, the import preview and a parts sheet, on the canvas's "B · Clear" page; its named colours are in `03-design.md` §11.

## Step 0b: App skeleton (medium)

A Tauri 2 + React + TypeScript app (Vite, Vitest), as FJAMNG (D17), in B's look (D33, `03-design.md` §11: the named colours for both themes, Inter and Inter Tight bundled from Fontsource, the side menu and theme switch as on the canvas): a window with the navigation (This month, Budget, Tracking, Bills, Money order, Loan and what-ifs, Net worth, Investing, Settings), each page empty. `npm test` runs, and `.claude\fja-checks.json` lists it. Library versions checked in their docs first.
- **Tested:** one placeholder test; the build runs.
- **Looked at:** the screens on a spare port with `look.mjs`.
- **Riley tries:** `npm run dev`, the window opens, the pages switch.
- **Built 2026-12-20** (log §11): the window, side menu and nine empty pages, Settings › Look, B's named colours checked against §11 by a test, the dev copy (orange icon, port 5180). Riley chose the theme's storage until step 3 (D34) and the icon (D35).

## Step 1: The made-up workbook (high)

The script that makes `tests\fixtures\made-up-budget.xlsx` (design §9): a copy of the workbook with every input and name made up, recalculated and saved by Excel. A test helper reads any cell's input and Excel's cached result. The Schedule sheet is mapped cell by cell into `06-spreadsheet-map.md` while the workbook is open.
- **Tested:** the helper reads known cells; no real figure from the original survives (the script compares and fails if one does).
- **Riley tries:** opens the made-up workbook and confirms none of it is real before it's committed.
- **Built 2026-12-20** (log §12): two made-up workbooks, Build reserve and Ready (D36), with the tracking sheets filled (D37); the reader, ours (D38); `npm run made-up-workbook` with its leak check (D39); the Schedule mapped in `06-spreadsheet-map.md` §5.

## Step 2: Engine: budget, cash flow, money order (high)

Frequencies and periods; plan overrides (blank = Normal, zero = paused); monthly totals per plan and group; the purchase's loan and repayment (`PMT`); the reserve target; Summary's cash flow and money order with the investment check. Income per person and owners from the start (D24, D30).
- **Tested:** every Spending, Subscriptions, Periods, Summary and Purchase figure in the made-up workbook matches, to half a cent; the household and per-person totals add up.
- **Riley tries:** nothing to see yet; reads the test list in the report.
- **Built 2026-12-20** (log §13): `src\engine\` and `src\workbook\budget-inputs.ts`. Every formula on those five sheets and on Reserve (D41) matches Excel in both made-up workbooks, to a millionth of a dollar. A person's view is totals only; the money order is the household's (D40). Figures unrounded; the input reader reads cells as the formulas do and lists odd ones (D42).

## Step 3: Data files, saving, backup reminder (medium)

The data shapes (people, accounts, budget lines, settings…), each record with an ID and a last-changed time (D13). The `Documents\RJPACC` folder, JSON files saved safely (design §6); the dev copy in its own test folder. The backup reminder (D25) and the folder shown in Settings. The theme choice moves from the window's storage into the settings file (D34). A content security policy for the window (`tauri.conf.json`, now `null`), set with the first file commands and checked in the real window (left from step 0b's review, log §11).
- **Tested:** save and load give back the same data; an interrupted save leaves the old file whole; the reminder's 30-day count.
- **Riley tries:** the reminder (with the date moved forward in the dev copy), *Open folder*, *I've backed it up*.
- **Built 2026-12-20** (log §14): `src\data\` and `src-tauri\src\files.rs`. The dev copy's folder is `Documents\RJPACC (dev copy)` (D43); the reminder has *Not now* (D44) and counts from the first run (D45); saving is automatic with the previous save kept (D46); a file that isn't right is refused, never saved over (D47); the policy is the installed app's only (D48).

## Step 4: Importing the workbook (high)

The one-off import (D10, design §8). It reads the workbook with RJPACC's own reader, `src\workbook\xlsx.ts`, built in step 1 (D38), and builds on step 2's `src\workbook\budget-inputs.ts`, which already reads the budget's inputs and lists any odd cells for the preview (D42).
- **Tested:** importing the made-up workbook, then running the engine, gives the made-up workbook's own figures.
- **Riley tries:** imports the **real** workbook into the dev copy (on Riley's PC) and checks the totals against the spreadsheet.
- **Built 2026-12-20** (log §15): `src\workbook\import.ts` and `src\ui\ImportWorkbook.tsx`, in Settings › Data and backups. It brings in the budget, plan settings, purchase, reserve ledger and bill months; the later sheets come in their own steps (D49). Importing again replaces the budget after a warning, keeps the old one as `budget.before-import.json`, and keeps the IDs of lines with the same name (D50). The file comes through the window's own file chooser; the import checks the template's layout and compares RJPACC's Summary figures with the workbook's stored ones (D51).

## Step 5: Budget screens (medium)

*This month* (the three plans side by side, the tracking plan chosen); *Budget* (income per person; lines by group, editable: name, owner, frequency, amounts, overrides, first due month; add and remove lines); *Periods*; the household and per-person switch (hidden until a partner is added); adding the partner in Settings.
- **Tested:** the editing logic; `look.mjs` on each page with test data.
- **Riley tries:** edits lines and plans, and compares the cash flow with the spreadsheet.
- **Built 2026-12-20** (log §16): `src\ui\ThisMonth.tsx`, `Budget.tsx`, `LineDialog.tsx`, `IncomeDialog.tsx`, `Switch.tsx`, `SettingsBudget.tsx`. Removals are kept on a `removed` list for the later sync (D52); lines and income are edited in a dialog (D53); totals by week, fortnight, month or year, with a Periods card (D54); tables to the cent, headline figures in whole dollars (D55). Settings has People and Plans and money order; tracking start waits for step 6.

## Step 6: Transactions: typing in and ING import (high)

Accounts (D12); typing a transaction in; the ING CSV importer (design §4): the real format, skipping before 1 January 2027 (D28), recognising rows already imported, a preview before adding. Transactions listed by month, with a search.
- **Tested:** a made-up CSV in ING's format: quoted descriptions, dates, signs, the start date, duplicates across overlapping files.
- **Riley tries:** imports a real ING export into the dev copy; re-imports it and sees nothing doubled.
- **Built 2026-12-20** (log §17): `src\data\ing-csv.ts`, `src\data\transactions.ts`, `src\ui\Tracking.tsx`, `TransactionDialog.tsx`, `ImportIng.tsx`, `SettingsAccounts.tsx`, and the Rust side's list of year files. Tracking starts is a setting, with what's before it kept but hidden (D56); typing in chooses what it is (D57); imported rows are the bank's, and the latest import can be undone (D58); search looks through every month (D59); an export comes in whole or not at all, rows already imported matched one for one, accounts in Settings (D60).

## Step 7: Sorting rules (high)

Rules offered from the merchant part of a description, confirmed by Riley, applied to that and later transactions (D11); editing and deleting rules; *not spending* (transfers, fees and rebates, D29) and *irregular income* (D26).
- **Tested:** rule matching on made-up descriptions in ING's patterns; later imports sorted; fee and rebate pairs left out of spending.
- **Riley tries:** sorts a month of real transactions in the dev copy and checks the rules carry over to the next import.
- **Built 2026-12-21** (log §18): `src\data\rules.ts`, `src\ui\NewRule.tsx`, `SettingsRules.tsx`, `WhatChip.tsx`, and changes to Tracking, the transaction's dialog and the ING import's preview. Offered on Tracking's "New rule?" card and in a transaction's dialog (D61); a new rule sorts every Not sorted match and later imports, never one sorted by hand (D62); changing a rule re-sorts, deleting sends back to Not sorted (D63); fees and rebates pair by themselves (D64); whole-word matching, the longest winning, the merchant offered (D65).

## Step 8: Budget vs actual (medium)

Per line and month against the tracking plan; months marked complete; year to date and "ahead", as the workbook's Actuals; household and per-person views; any year (D15).
- **Tested:** against the made-up workbook's Actuals figures, with made-up transactions that add up to its monthly entries.
- **Riley tries:** a sorted month of real data, compared with what the spreadsheet would say.
- **Built 2026-12-21** (log §19): `src\engine\actuals.ts`, `src\data\actuals.ts`, `src\ui\BudgetVsActual.tsx`, and changes to Tracking, the transaction's dialog and `budget.json`. Mortgage is a choice for what a transaction is (D66); quarterly and annual bills planned in their due months (D67); months marked complete by hand, keeping their plan (D68); the Actuals sheet up to Left before transfers and the surplus vs plan, matching Excel to half a cent; the money order's rows move to step 10 (D69).

## Step 9: Bills calendar (medium)

Quarterly and annual lines across the months, monthly totals, the unscheduled value, what's due soon.
- **Tested:** against the made-up workbook's Bills sheet.
- **Riley tries:** sets due months for the real bills.
- **Built 2026-12-21** (log §20): `src\engine\bills.ts` and `src\ui\Bills.tsx`, with the due-month rule shared with step 8 (`dueInMonth`). No year arrows: the budget is one, not one per year (D70); due this month and next (D71); the tracking plan's amounts, paused bills kept as "paused", the view switch, each row opening its line, the chart's months as buttons with a table instead on request (D72); every Bills formula matching Excel to half a cent on both made-up workbooks.

## Step 10: Emergency reserve and money order screens (medium)

The reserve ledger (cash in and out, running balance), target, months covered, months to target per plan (D19); the money order shown step by step for the tracking plan. The maths behind them is step 2's, already tested against the Reserve sheet (D41); this step is the screens, and entering ledger movements with dates. Also budget vs actual's money-order rows (the Actuals sheet's rows 38 to 41 and 43: reserve top-up, ETF contribution, extra repayment, cash left after transfers, cash left vs plan), moved here from step 8 (D69), tested against the made-up workbook's Actuals sheet as step 8's rows are.
- **Tested:** the editing logic; `look.mjs` on each screen with test data.
- **Riley tries:** enters a reserve movement; checks the investment check changes as expected.
- **Built 2026-12-21** (log §21): `src\ui\MoneyOrder.tsx`, `ReserveEntryDialog.tsx`, `ReserveCard.tsx`, `src\data\reserve.ts`, and changes to budget vs actual, the workbook reader and `budget.json`. ETF contribution and Extra repayment are choices for what a transaction is (D73); a month's top-up is the ledger's cash in (D74); an entry's date is a day or a whole month, the workbook's labels read as one (D75); the page as the board, for the tracking plan, and a month's planned transfers as the month began (D76). Every Actuals formula, rows 38 to 43 included, matches Excel to half a cent on the made-up workbook.

## Step 11: Purchase and the settlement switch (medium)

The Purchase page (maximum price a setting, D20); "Settlement has happened" asking for the actual loan and cash kept, then hiding the page (D6, D18).
- **Tested:** the funding checks against the made-up workbook; after the switch, the loan, the reserve's opening balance and net worth use the actual figures.
- **Riley tries:** the switch in the dev copy, and showing the page again.
- **Built 2026-12-21** (log §22): `src\ui\Purchase.tsx`, `SettlementDialog.tsx`, `src\data\purchase.ts`, the engine's loan in use (`loanInUse`), and changes to Settings, Money order and `budget.json`. The page is its own menu item until settlement (D77); the settlement dialog asks for the date, loan, cash kept, rate and repayment, starting from the estimates (D78); Settings changes or takes away the settlement and shows the page again, still editable, with a note (D79); once settled the funding step is done, the import keeps the settlement, the format number stays 1 (D80). The page's figures match the made-up workbook's Purchase sheet as Excel stored them.

## Step 12: Loan schedule and redraw (high)

The Schedule sheet's monthly loan table (mapped in step 1) and the Redraw page. Redraw's inputs come in from the workbook through step 4's import, offered once on the page (D49).
- **Tested:** against the made-up workbook's Schedule and Redraw figures.
- **Riley tries:** an extra repayment and a redraw, compared with the spreadsheet.
- **Built 2026-12-22** (log §25): `src\engine\loan.ts`, `src\data\loan.ts`, `src\ui\Loan.tsx`, `LoanChart.tsx`, and changes to the workbook reader, the import, `budget.json` and the made-up Ready workbook. Months are dates once settled, from the month after settlement, and month numbers before (D84); the board's cards and "What if I pay extra?", with the Redraw sheet's other results, the chart or the schedule as a table, a month to look at, and "Starting point" for the rest (D85); the Ready workbook sets Redraw's overrides (D86); the bank's repayment once settled, the purchase's term, the redraw available typed in, the whole import bringing Redraw in and the page offering it once (D87). Every Schedule cell in columns B to K and every Redraw figure matches Excel in both made-up workbooks.

## Step 13: Interest rates and strata levies (medium)

The Rates and Levies what-ifs. Their inputs come in from the workbook through step 4's import, offered once on the page (D49).
- **Tested:** against the made-up workbook's Rates and Levies sheets.
- **Riley tries:** their own rate rise and levy scenarios.
- **Built 2026-12-22** (log §27): `src\engine\whatifs.ts`, `src\data\whatifs.ts`, `src\ui\RatesLevies.tsx`, `LoanBoxes.tsx`, and changes to the workbook reader, the import, `budget.json` and the Loan page. Once settled, a rate change is worked on what's owed today over the months left, from the bank's repayment (D89); the cash-kept table before settlement only (D90); the levy's savings line chosen on the page, the import setting it (D91); the levy due in a month, not a count (D92); boxes per row, points for rate changes, shaded below the cash buffer and red when short, `whatIfs` in `budget.json` with the format number kept, the whole import and the page's offer bringing both sheets in (D93). Every Rates and Levies figure matches Excel in both made-up workbooks.

## Step 14: Net worth (medium)

The settlement row (or the actual figures after the switch), month-end balances, equity and net worth, and a chart over time. Any rows already in the workbook's NetWorth come in through step 4's import, offered once on the page (D49).
- **Tested:** against the made-up workbook's NetWorth sheet.
- **Riley tries:** enters a month's balances.
- **Built 2026-12-22** (log §28): `src\engine\networth.ts`, `src\data\networth.ts`, `src\ui\NetWorth.tsx`, `NetWorthChart.tsx`, `MonthEndDialog.tsx`, and changes to the workbook reader, the import and `budget.json`. A row per month-end, any month up to this one, and the settlement row from the loan in use, with its own ETFs (Investing B5, kept here for step 15), super and other debts (D94); equity and net worth exactly the sheet's, a blank leaving them blank (D95); "Add a month-end" from the row before, the loan as scheduled (D96); one Super figure (D97); the whole import and the page's offer bringing NetWorth in (D98); the headline, the chart by date with its readout marking a row, `netWorth` and `monthEnds` in `budget.json` with the format number kept (D99). Every equity and net worth matches Excel in both made-up workbooks.

## Step 15: ETF projections (high)

Projections at 5, 10, 20 and 30 years; ETFs first versus loan first. Investing's inputs come in from the workbook through step 4's import, offered once on the page (D49).
- **Tested:** against the made-up workbook's Investing sheet.
- **Riley tries:** their own return and contribution assumptions.
- **Built 2026-12-22** (log §29): `src\engine\investing.ts`, `src\data\investing.ts`, `src\ui\Investing.tsx`, and changes to the workbook reader, the import, `budget.json`, the shared boxes and the made-up Ready workbook. Before settlement exactly the workbook; once settled from today, what's owed now, month 1 the next repayment's, the newest month-end's ETFs (D100); the board with the workbook's Plan now and Once funded columns, "Show the detail", the banner, no chart (D101); the tables in whole dollars (D102); `investing` in `budget.json` with the format number kept, the boxes' ranges, the opening ETFs kept on Net worth, the whole import and the page's offer, and the Ready workbook's own Investing inputs (D103). Every Investing figure and Schedule column L to P matches Excel in both made-up workbooks.

## Step 15b: Superannuation: tracking and projections (high)

Added 2026-12-21 at Riley's request (D81, log §22): "We also need to add tracking for superannuation and projections for years going forward." The workbook has no super sheet beyond NetWorth's month-end super balance, so this step starts with a short discovery of its own when it's planned (Q23): what's tracked for each person (D24, D27), whether balances from the fund's statements, contributions (employer, salary sacrifice, your own), fees and returns; how far ahead the projections go and on what assumptions (return, contributions, fees, tax inside super), with Riley's own figures as settings; where it lives (its own page, or on Net worth or Investing); and whether "projections for years going forward" covers super only or the household's whole position year by year (net worth, the loan, ETFs and super together).
- **Tested:** the projection maths on made-up figures, worked by hand (there's no workbook sheet to match), and the tracking's editing logic.
- **Riley tries:** enters a super statement for each person, and checks a projection against the fund's own calculator.
- **Built 2026-12-22** (log §30): `src\engine\superannuation.ts`, `src\data\superannuation.ts`, `src\ui\Super.tsx`, `SuperChart.tsx`, `SuperBalanceDialog.tsx`, and changes to `budget.json`, Net worth's Add a month-end and the people's removal. Discovery (Q23): balances only, typed from the fund's statement (D104); a salary-based projection from each person's own settings (D105); its own page, super only, the household's whole position later (D106); today's dollars with the figure then, inflation a setting (D107); Net worth's Add a month-end starting Super from the people's balances when they say more than the row before (D108); a chart per person (D109); the maths month by month, exactly Excel's FV with no salary growth, year by year to each birthday, `super`, `superPeople` and `superBalances` in `budget.json` with the format number kept (D110).

## Step 16: Installer and first release (medium)

Built with the `fja-release` skill: version, checks, the installer, recorded. Riley installs it, imports the real workbook and an ING export into the real data folder, and runs it alongside the spreadsheet until satisfied (D14).
- **Riley tries:** installing, the first real import, the first USB backup.
- **Built 2026-12-22** (log §31): release 1.0.0 (D111), `src-tauri\target\release\bundle\nsis\RJPACC_1.0.0_x64-setup.exe`, tagged `v1.0.0`. The installed RJPACC starts empty in `Documents\RJPACC`, the dev copy keeping its own figures (D112); Settings shows the version, and `tests\version.test.ts` keeps the three files' versions equal (D113).

## Step 17: The offset account (high)

Added 2026-12-22 after release 1.0.0, at Riley's request (log §34): "The loan being used is an offset account not a redraw account now, can you have options for both in setting or something so that I can keep track of what money is in the offset account?" The loan will be with Macquarie, not yet settled; the everyday money stays at ING.
- **Tested:** with no offset, exactly the Schedule's columns B to D in both made-up workbooks; months with an offset worked by hand; the offset on a day from typed balances, the reserve and the plan; the balances' checks; the screens.
- **Riley tries:** the switch; the offset before settlement and its what-if; after settlement, typed balances and the interest against the lender's statement.
- **Built 2026-12-22** (log §34): `src\engine\offset.ts`, `src\data\offset.ts`, `src\ui\LoanOffset.tsx`, `OffsetChart.tsx`, `OffsetBalanceDialog.tsx`, and changes to the Loan page, its chart, Settings and Money order. The loan's kind a setting (D115); balances typed (D116); the offset on a day (D117); the maths and the page (D118); the what-if (D119); elsewhere (D120). Released as 1.1.0.

## Step 18: ING exports from a folder (medium)

Added 2026-12-22 at Riley's request (log §36): "make the ING import quicker, create a folder "RJP_Documents" In C drive. That way if it's installed on another PC it still works."
- **Tested:** the folder's names, listing and moving in Rust; the banner, Import, Move to Imported, a file that isn't an export, rows not saved, Not now and coming back to the window on screen (happy-dom); the whole round in the real window, a debug build with the folder in Claude's scratchpad.
- **Riley tries:** saving an export in the folder, importing it from the banner, and a repeated export.
- **Built 2026-12-22** (log §36): `src-tauri\src\exports.rs`, `src\ui\ExportBanner.tsx`, and changes to the store, the import dialog, Tracking, App and Settings. The folder (D121); what counts (D122); the banner (D123); filing away (D124); names only, and a file that isn't an export (D125); Settings (D126). Released as 1.2.0.

## After the first version

The phone version and sync (D4, D13), splitting shared costs when a partner joins (D30), and the household's whole position projected year by year (the home's value, the loan, ETFs and super together; D106): each starts with discovery of its own.
