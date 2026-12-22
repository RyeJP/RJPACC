# RJPACC

## What it is

A budgeting and planning app for Riley's household, built from the homeowner budget spreadsheet.

## Status

Discovery complete and the build plan ([docs/07-build-plan.md](docs/07-build-plan.md)) agreed (2026-12-18). The look is B, Clear (D33). Step 0b built (2026-12-20): the app opens in that look with its nine pages, empty for now, and a light/dark switch. Step 1 built the same day: two made-up copies of the workbook, recalculated by Excel, that the maths is tested against. Step 2, the engine, too: the budget, cash flow, money order, purchase and reserve maths, matching Excel on every figure of those sheets. Step 3, the data files: RJPACC keeps its data in `Documents\RJPACC` (the dev copy in `Documents\RJPACC (dev copy)`), saves by itself and safely, and reminds you to back up to USB every 30 days. Step 4, importing the workbook: Settings › Data and backups › Import workbook brings your budget in from the spreadsheet, after a preview that checks its figures against the workbook's own. Step 5, the budget screens: This month shows the three plans, where the rest goes and the reserve; Budget lists and edits your pay and lines; Settings adds a partner and the plan settings. Step 6, transactions: Tracking lists them by month with a search through every month; Add a transaction types one in; Import ING CSV brings in an ING export after a preview, recognising rows already imported, and the latest import can be undone; Settings has Accounts and Tracking starts. Step 7, sorting rules (2026-12-21): Tracking's "New rule?" card and a transaction's dialog make rules from a merchant's name, which sort every Not sorted match and every later import; Settings › Sorting rules changes and deletes them; international fees and their rebates pair by themselves. Step 8, budget vs actual (2026-12-21): Tracking compares each line's plan with what was spent, month by month and for the year to date, with quarterly and annual bills planned when they fall due; months are marked complete and keep their plan; Mortgage is a choice for what a transaction is. Step 9, the bills calendar (2026-12-21): Bills shows the quarterly and annual bills across the year from their first due month, what's due this month and next, what isn't scheduled yet, and each month's total. Step 10, the reserve and the money order (2026-12-21): Money order shows the investment check, this month's money order step by step, the emergency reserve against its target, and the reserve's ledger, where top-ups and withdrawals are entered; budget vs actual adds the reserve top-up, ETF contributions, extra repayments and cash left after transfers. Step 11, the purchase and settlement (2026-12-21): the Purchase page shows and changes the purchase's estimates with the funding check; "Settlement has happened…" records the actual loan, cash kept, rate and repayment, which RJPACC counts with from then on, and the page leaves the menu (Settings shows it again or undoes it). Superannuation tracking and projections are added to the plan as step 15b. Step 12, the loan schedule and redraw (2026-12-22): Loan and what-ifs shows the loan's balance, rate, repayment and payoff date, and what an extra each month or a redraw would change (when it's paid off, the interest saved, a chart of the balance or the schedule as a table), matching the workbook's Redraw sheet; once settled it counts from the settlement, with dates. Step 13, interest rates and strata levies (2026-12-22): Loan and what-ifs adds what each plan would have left each month if the rate changed, if different cash had been kept at settlement (before settlement), and with a special levy paid in instalments, matching the workbook's Rates and Levies sheets. Step 14, net worth (2026-12-22): Net worth shows the newest month-end's net worth and equity, a chart of month-ends and the table of balances from settlement, matching the workbook's NetWorth sheet; "Add a month-end" starts from last month's figures and the loan as scheduled. Step 15, ETF projections (2026-12-22): Investing shows what a monthly amount could grow to after 5, 10, 20 and 30 years, and whether ETFs first or the loan first comes out ahead, matching the workbook's Investing sheet before settlement and counting from today after it. Step 15b, superannuation (2026-12-22): Super keeps each person's balances from the fund's statements and projects them to retirement from their own salary, employer's rate, contributions, fees and return, in today's dollars with the figure then beside it; Net worth's Add a month-end starts Super from those balances. Step 16, the installer (2026-12-22): release 1.0.0, the first version, installs RJPACC for your Windows user with its data in `Documents\RJPACC`, starting empty; Settings shows the version. Step 17, the offset account (2026-12-22): Settings chooses Redraw or Offset account; with Offset, Loan and what-ifs shows the offset (balances typed from the bank's app, the reserve kept in it), the interest it saves, when the loan is paid off with it and what adding to it would change. Step 18, ING exports from a folder (2026-12-22): save an ING export in `C:\RJP_Documents\ING exports` and RJPACC offers it when you switch back, opening the usual preview, then moves it to the Imported folder. Next, using it beside the spreadsheet. See the last **Status** line in [docs/02-discovery-log.md](docs/02-discovery-log.md).

Run the dev copy with `npm run dev`; the commands are in [CLAUDE.md](CLAUDE.md).

## The idea in one paragraph

Riley's budget workbook already holds a good model: three plans (Normal, Frugal, Emergency), a fixed order for spare money (buffer, emergency reserve, ETFs, extra loan repayments), bills by month, and what-ifs for the home loan, rates, strata levies and investing. But it's fifteen tabs, one calendar year per copy, and actual spending is typed in as monthly totals. RJPACC keeps the model and makes it easy to use day to day: purchases entered as they happen or imported from ING, one clear view of the month, and history that carries on across years. PC first, phone later.

## What it is not

- Not a bank feed or a payments app: it never connects to the bank; spending comes in by hand or from exported CSV files.
- Not tax or financial advice: projections are illustrations from the figures entered.
- Not an FJA tool: it lives in Riley's personal workspace, `C:\RJP_Development`.

## Related projects

None yet. It shares the FJA tools and way of working (decision D2).

## Repo layout

```
README.md, CLAUDE.md
package.json              the JavaScript libraries and npm commands (npm test, npm run dev)
.claude\fja-checks.json   checks the commit hook runs (type check, tests)
src\                      the screens (React, TypeScript) in src\ui\, the maths in src\engine\, the data files in src\data\, the .xlsx reader and import in src\workbook\
src-tauri\                the shell (Tauri, Rust): the window, its icons, saving the data files safely
scripts\                  helper scripts (icons.mjs; guide-pdf.mjs, which prints the how-to guide to PDF; made-up-workbook\, which makes the test workbooks with Excel)
docs\                     the project's memory (vision, discovery log, decisions index, design, questions, explainers, spreadsheet map, build plan, how to use: 08-how-to-use.md and its PDF)
tests\                    tests and made-up test data only (fixtures\: the made-up workbooks)
```

## Docs

Start with [docs/02-decisions-index.md](docs/02-decisions-index.md), then [docs/04-open-questions.md](docs/04-open-questions.md).
