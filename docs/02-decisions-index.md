# RJPACC: decisions and log index

*Built from the discovery log by `C:\FJA_Development\FJA_DOCS\tools\decisions-index.mjs`; don't edit by hand. Rebuild with `node C:\FJA_Development\FJA_DOCS\tools\decisions-index.mjs` in the project folder. Each decision's full wording, and Riley's words, are in the log section it points to.*

## Decisions

| Decision | Summary | Where |
|---|---|---|
| D1 | RJPACC lives in its own workspace, `C:\RJP_Development\DEV_RJPACC\RJPACC`, with shared notes in… | [§1](02-discovery-log-part1.md) |
| D2 | Keep the FJA way of working: Riley's preferences and the laptop's traps move to… | [§1](02-discovery-log-part1.md) |
| D3 | The repo is private, `RyeJP/RJPACC`, pushed as RyeJP (the repo address includes the username), never as the… | [§1](02-discovery-log-part1.md) |
| D4 | PC first; a phone version later. The PC version is built so a phone version can follow | [§1](02-discovery-log-part1.md) |
| D5 | Actual spending comes in two ways: typed in purchase by purchase, and imported from ING's CSV exports. Not… | [§1](02-discovery-log-part1.md) |
| D6 | The Purchase tool stays, with a "settlement has happened" switch that hides it once Riley sets it | [§1](02-discovery-log-part1.md) |
| D7 | The first version is built in this order: (1) the monthly budget with its three plans (Normal, Frugal,… | [§1](02-discovery-log-part1.md) |
| D8 | RJPACC is an installed PC app with a window of its own, built with web technology (its screens are web pages… | [§2](02-discovery-log-part1.md) |
| D9 | The data lives on the PC only (no cloud). Riley backs it up to a USB drive by hand, so the app keeps all its… | [§2](02-discovery-log-part1.md) |
| D10 | The app's maths reproduces the workbook's numbers exactly; tests prove it against a made-up copy of the… | [§2](02-discovery-log-part1.md) |
| D11 | Imported transactions are sorted into the budget's cost lines by rules Riley confirms; a confirmed rule is… | [§2](02-discovery-log-part1.md) |
| D12 | The first account imported is ING Orange Everyday. Accounts may change later, so the app doesn't assume a… | [§2](02-discovery-log-part1.md) |
| D13 | How the phone and PC share data is decided once the PC version works. Until then the data is kept in a form… | [§2](02-discovery-log-part1.md) |
| D14 | The first version has all six parts of D7: the budget and plans, tracking, the money order, the loan… | [§3](02-discovery-log-part1.md) |
| D15 | The app carries on from year to year, with any past year viewable; no new copy at each year end | [§3](02-discovery-log-part1.md) |
| D16 | RJPACC is built for one person, Riley. A partner may use it later | [§3](02-discovery-log-part1.md) |
| D17 | The stack is FJAMNG's: Tauri 2 (window and installer), React (screens), Vite (build), Vitest (tests) | [§3](02-discovery-log-part1.md) |
| D18 | Setting "settlement has happened" (D6) asks Riley for the actual loan balance and the actual cash kept at… | [§4](02-discovery-log-part1.md) |
| D19 | The emergency reserve target stays as in the workbook: N months of the Emergency plan's total monthly… | [§4](02-discovery-log-part1.md) |
| D20 | The maximum purchase price is a setting Riley can change, not a fixed number in the check | [§4](02-discovery-log-part1.md) |
| D21 | Bill frequencies stay as in the workbook (weekly, fortnightly, monthly, quarterly, annual; quarterly bills… | [§4](02-discovery-log-part1.md) |
| D22 | Besides regular net pay, the app has room for irregular income (overtime, tax refunds, bonuses) | [§4](02-discovery-log-part1.md) |
| D23 | The app reminds Riley to back up when it's been a while since the last backup; Riley copies the data to USB… | [§4](02-discovery-log-part1.md) |
| D24 | The first version allows a second person: income is entered per person (Riley, and optionally one more), not… | [§4](02-discovery-log-part1.md) |
| D25 | The backup reminder appears when 30 days have passed since Riley last confirmed a backup; it has an "I've… | [§5](02-discovery-log-part1.md) |
| D26 | Irregular income is never planned in the budget; it counts only once received, in tracking (an ING credit, or… | [§5](02-discovery-log-part1.md) |
| D27 | The second person (D24) has their own income, spending and accounts too, not just income | [§5](02-discovery-log-part1.md) |
| D28 | Tracking starts on 1 January 2027. The importer skips transactions dated before then, so an export reaching… | [§6](02-discovery-log-part1.md) |
| D29 | Money that isn't spending (transfers between the household's own accounts, and international transaction fees… | [§6](02-discovery-log-part1.md) |
| D30 | Every budget line, account and income has an owner: Shared, Riley, or the partner. The household view counts… | [§7](02-discovery-log-part1.md) |
| D31 | The build plan (`07-build-plan.md`, steps 0–16) is agreed, with Claude's three design proposals: re-imported… | [§8](02-discovery-log-part1.md) |
| D32 | A design step comes before the skeleton: step 0 becomes 0a (the look, chosen from mockup boards) and 0b (the… | [§9](02-discovery-log.md) |
| D33 | The look is B, Clear: roomy cards on a soft grey ground, one blue accent, Inter Tight for headings and… | [§10](02-discovery-log.md) |
| D34 | Until step 3, the theme choice (Match Windows, Light, Dark) is kept in the window's own storage; step 3 moves… | [§11](02-discovery-log.md) |
| D35 | RJPACC's icon is the blue rounded square from the canvas's side menu with a white R; the dev copy's is the… | [§11](02-discovery-log.md) |
| D36 | There are two made-up workbooks: `made-up-budget.xlsx`, where the investment check says Build reserve, and… | [§12](02-discovery-log.md) |
| D37 | The made-up workbooks fill the tracking sheets with made-up entries (January to April closed, May entered but… | [§12](02-discovery-log.md) |
| D38 | RJPACC reads `.xlsx` files with its own small reader (`src\workbook\xlsx.ts`, on the fflate unzip library),… | [§12](02-discovery-log.md) |
| D39 | The made-up workbooks are made by a script from `scripts\made-up-workbook\inputs.json`, and pass a leak check… | [§12](02-discovery-log.md) |
| D40 | A person's view gets income and spending totals per plan and group (their own lines plus Shared); the cash… | [§13](02-discovery-log.md) |
| D41 | Step 2 does all of the Reserve sheet's maths (balance, target, remaining, months covered, months to target,… | [§13](02-discovery-log.md) |
| D42 | The engine's figures are never rounded: they're worked out in the workbook's own order and the screens round… | [§13](02-discovery-log.md) |
| D43 | The installed RJPACC keeps its data in `Documents\RJPACC`; the dev copy in `Documents\RJPACC (dev copy)`,… | [§14](02-discovery-log.md) |
| D44 | The backup reminder is the warm banner at the top of every page, as the canvas's This month board draws it,… | [§14](02-discovery-log.md) |
| D45 | Until the first backup is confirmed, the reminder counts from the day RJPACC first made its data (the first… | [§14](02-discovery-log.md) |
| D46 | Saving is automatic, half a second after the last change, with no Save button; each save keeps the one before… | [§14](02-discovery-log.md) |
| D47 | Each data file carries a format number. A file that isn't right (damaged, edited wrongly, or from a newer… | [§14](02-discovery-log.md) |
| D48 | The installed RJPACC has a strict content security policy; the dev copy runs without one, because Tauri… | [§14](02-discovery-log.md) |
| D49 | The workbook import brings in the budget now: lines with their overrides, the net pay, the six plan settings,… | [§15](02-discovery-log.md) |
| D50 | Importing over a budget that already holds anything (lines, income, reserve entries, plan settings or… | [§15](02-discovery-log.md) |
| D51 | The workbook is chosen with the window's own file chooser and read in the screens, so the Rust side still… | [§15](02-discovery-log.md) |
| D52 | Removing a line, an income or a person takes it out of `budget.json` and adds it to a `removed` list there… | [§16](02-discovery-log.md) |
| D53 | A budget line or an income is edited in a dialog: click its row, or Tab to its name and press Enter; Add a… | [§16](02-discovery-log.md) |
| D54 | Periods: the Budget page's totals rows are shown a week, fortnight, month or year (a switch beside the page's… | [§16](02-discovery-log.md) |
| D55 | Figures on screen: tables and the plan cards' breakdown to the cent; This month's big headline figures in… | [§16](02-discovery-log.md) |
| D56 | Tracking starts is a setting (Settings › Plans and money order, as the board draws it). Transactions before… | [§17](02-discovery-log.md) |
| D57 | Typing a transaction in chooses what it is in the same dialog: Not sorted, a budget line, Pay, Irregular… | [§17](02-discovery-log.md) |
| D58 | An imported row is the bank's: its date, description, amount and account can't be edited, and it can't be… | [§17](02-discovery-log.md) |
| D59 | Tracking's search looks through every month's descriptions, any case, newest first with the year shown;… | [§17](02-discovery-log.md) |
| D60 | An ING export is brought in whole or not at all: a row that isn't right refuses the file, naming its line and… | [§17](02-discovery-log.md) |
| D61 | A rule is offered in two places: Tracking's "New rule?" card, from the newest Not sorted transaction shown… | [§18](02-discovery-log.md) |
| D62 | A new rule sorts every Not sorted transaction that matches, in any month, and every later import. A… | [§18](02-discovery-log.md) |
| D63 | Changing a rule re-sorts what it sorted; deleting one sends what it sorted back to Not sorted (or to another… | [§18](02-discovery-log.md) |
| D64 | An international transaction fee and a rebate of the same amount in the same account, the rebate on the fee's… | [§18](02-discovery-log.md) |
| D65 | A rule's words match the start of a description as whole words, in any case (COLES doesn't catch COLESWORTH);… | [§18](02-discovery-log.md) |
| D66 | Mortgage is a choice for what a transaction is, beside Pay, Irregular income and Not spending, in its dialog… | [§19](02-discovery-log.md) |
| D67 | In budget vs actual, a quarterly or annual line with a first due month is planned in full in its due months… | [§19](02-discovery-log.md) |
| D68 | A month is marked complete by hand ("Mark March complete"; any month from tracking start to this one, asking… | [§19](02-discovery-log.md) |
| D69 | Step 8 goes as far as the Actuals sheet's Left before transfers (row 37) and the surplus vs plan per complete… | [§19](02-discovery-log.md) |
| D70 | Bills shows the budget as it is now, spread across the year, with no year arrows: RJPACC keeps one budget,… | [§20](02-discovery-log.md) |
| D71 | "Due this month and next" lists every bill due in today's month or the next (December's next is January), as… | [§20](02-discovery-log.md) |
| D72 | Each bill is the tracking plan's amount, as Bills column D (the override if set, else Normal); a bill paused… | [§20](02-discovery-log.md) |
| D73 | ETF contribution and Extra repayment join what a transaction is (and what a rule sorts as), beside Mortgage… | [§21](02-discovery-log.md) |
| D74 | A month's actual reserve top-up is the ledger's cash in dated in that month (Actuals row 38); a withdrawal… | [§21](02-discovery-log.md) |
| D75 | A reserve entry has a date, either a day (2027-03-15) or a whole month (2027-03), what it was (optional, up… | [§21](02-discovery-log.md) |
| D76 | The Money order page is the canvas's board, for the tracking plan only, and the household's (no view switch):… | [§21](02-discovery-log.md) |
| D77 | The Purchase page is its own item in the side menu, between Money order and Loan and what-ifs, until… | [§22](02-discovery-log.md) |
| D78 | "Settlement has happened…" asks for the settlement date, the loan balance, the cash kept, the loan's interest… | [§22](02-discovery-log.md) |
| D79 | Once settled, the Purchase page leaves the menu; Settings › Data and backups shows the settlement (Change,… | [§22](02-discovery-log.md) |
| D80 | Claude's proposals, agreed with the plan: once settled, the investment check's first step is "Settled", done… | [§22](02-discovery-log.md) |
| D81 | Superannuation joins the first version: tracking each person's super (D24, D27) and projecting it for the… | [§22](02-discovery-log.md) |
| D82 | In budget vs actual, a month before the settlement's month plans no mortgage and no extra repayment: there… | [§23](02-discovery-log.md) |
| D83 | In budget vs actual, a month before the settlement's month plans no transfers at all: no reserve top-up, no… | [§24](02-discovery-log.md) |
| D84 | Once settled, the loan's months have dates: month 1 is the first repayment, the month after settlement, and… | [§25](02-discovery-log.md) |
| D85 | The Loan and what-ifs page is the board's, with the rest of the Redraw sheet around it: the four figures (the… | [§25](02-discovery-log.md) |
| D86 | The Ready made-up workbook also sets Redraw's three overrides (a later balance, a lender's minimum and months… | [§25](02-discovery-log.md) |
| D87 | Claude's proposals, agreed with the plan: once settled, the schedule starts from the settlement's loan and… | [§25](02-discovery-log.md) |
| D88 | In budget vs actual, the first planned repayment is the month after settlement, as the loan schedule's month… | [§26](02-discovery-log.md) |
| D89 | Once settled, a rate change is worked out on what's owed as scheduled today (the Loan page's first figure)… | [§27](02-discovery-log.md) |
| D90 | The cash-kept table (the Rates sheet's second) shows before settlement only, and again while the Purchase… | [§27](02-discovery-log.md) |
| D91 | The levy's savings line is chosen on the page ("Saving for levies on"), from the budget's living and home… | [§27](02-discovery-log.md) |
| D92 | The levy's first instalment is due in a month (YYYY-MM), not a count: the months of saving before it are… | [§27](02-discovery-log.md) |
| D93 | Claude's proposals, agreed with the plan: saved so far is typed in (the levy fund's balance is the bank's… | [§27](02-discovery-log.md) |
| D94 | The Net worth page has one row per month-end, any month up to this one (before settlement too), one row a… | [§28](02-discovery-log.md) |
| D95 | Equity and net worth are exactly the sheet's: equity needs property and loan, net worth all six balances (0… | [§28](02-discovery-log.md) |
| D96 | "Add a month-end" suggests the month after the newest row (the settlement's month with none yet, else last… | [§28](02-discovery-log.md) |
| D97 | Super is one figure for the household, as the workbook's; step 15b decides whether it becomes each person's… | [§28](02-discovery-log.md) |
| D98 | The whole workbook import brings NetWorth in (D49): its month-ends replace the ones there (onto the removed… | [§28](02-discovery-log.md) |
| D99 | Claude's proposals, agreed with the plan: the headline is the newest month-end (or settlement) with a net… | [§28](02-discovery-log.md) |
| D100 | Before settlement, Investing is exactly the workbook: from settlement, the purchase's estimated loan, rate… | [§29](02-discovery-log.md) |
| D101 | The Investing page is the canvas's board with the workbook's two plan columns: a "Not yet" banner while the… | [§29](02-discovery-log.md) |
| D102 | Investing's two tables are in whole dollars, as the canvas's board has them, not to the cent (amends D55 for… | [§29](02-discovery-log.md) |
| D103 | Claude's proposals, agreed with the plan: budget.json gains `investing` (the return and monthly amount, each… | [§29](02-discovery-log.md) |
| D104 | Super tracks each person's balance on a date, typed from the fund's statement or app: any day up to today,… | [§30](02-discovery-log.md) |
| D105 | Each person's projection is salary-based, from their own settings: month of birth, retirement age (67 to… | [§30](02-discovery-log.md) |
| D106 | Super has its own page, after Investing. "Projections for years going forward" means super only in this step;… | [§30](02-discovery-log.md) |
| D107 | Projections show today's dollars, with the figure then beside each (the headline, the table and the chart).… | [§30](02-discovery-log.md) |
| D108 | Net worth keeps one Super figure (D97 settled). "Add a month-end" starts its Super box from the Super page:… | [§30](02-discovery-log.md) |
| D109 | The page has a chart for each person: the balances as dots, the projection to retirement as a line in the… | [§30](02-discovery-log.md) |
| D110 | Claude's proposals, agreed with the plan | [§30](02-discovery-log.md) |
| D111 | The first release is 1.0.0. Versions go major.minor.patch: a fix to something already there goes up the last… | [§31](02-discovery-log.md) |
| D112 | The installed RJPACC starts empty, in its own `Documents\RJPACC`: Riley imports the real workbook and the ING… | [§31](02-discovery-log.md) |
| D113 | Claude's proposals, agreed with the plan: Settings › Data and backups ends with which RJPACC this is, "RJPACC… | [§31](02-discovery-log.md) |
| D114 | Every box reads from the left, amounts included (they had read from the right since step 5), also the boxes… | [§32](02-discovery-log.md) |
| D115 | The loan's kind is a setting, Settings › Plans and money order's "The loan has: Redraw \| Offset account":… | [§34](02-discovery-log.md) |
| D116 | The offset's balances are typed, from the lender's app or statement (the offset is at another bank, so no… | [§34](02-discovery-log.md) |
| D117 | The offset on a day: the newest typed balance on or before it. Before the first, once settled, the reserve's… | [§34](02-discovery-log.md) |
| D118 | The maths, month by month from the schedule's start: interest = rate ÷ 12 × max(0, what's owed − the offset… | [§34](02-discovery-log.md) |
| D119 | "What if I add to the offset?": one box, Add each month (from next month; month 2 before settlement), blank… | [§34](02-discovery-log.md) |
| D120 | Elsewhere: Money order's reserve card says it's kept in the offset account. Net worth doesn't change (the… | [§34](02-discovery-log.md) |
| D121 | ING exports can be saved in a drop folder, `C:\RJP_Documents\ING exports`: on Windows' own drive (RJPACC asks… | [§36](02-discovery-log.md) |
| D122 | An export waiting is a `.csv` directly in the folder: not one in Imported or another folder inside it, not an… | [§36](02-discovery-log.md) |
| D123 | RJPACC looks in the folder when it opens and whenever its window comes back into view. Waiting exports show a… | [§36](02-discovery-log.md) |
| D124 | An export moves into `Imported` once its rows are saved, or when there's nothing new in it (the preview's… | [§36](02-discovery-log.md) |
| D125 | A file in the folder that isn't an ING export stays where it is: its preview says so, with Open folder in… | [§36](02-discovery-log.md) |
| D126 | Settings › Data and backups has an "ING exports folder" row: the path, what to save there, and Open folder;… | [§36](02-discovery-log.md) |

## Log sections

| § | Title | Date | File |
|---|---|---|---|
| 1 | Kickoff, where it lives, and the first answers | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 2 | Kind of app, data, matching the spreadsheet, the ING import | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 3 | The first version's scope, years, users, the stack | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 4 | Settlement, the spreadsheet's details, backups, a second person, ING's headings | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 5 | The ING file's format, the backup reminder, irregular income, the second person | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 6 | History, money that isn't spending, budgets for two | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 7 | Both budgets; discovery closes | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 8 | The build plan agreed | 2026-12-18 | [02-discovery-log-part1.md](02-discovery-log-part1.md) |
| 9 | Step 0a, the look | 2026-12-18 | [02-discovery-log.md](02-discovery-log.md) |
| 10 | B picked, and drawn out for every page | 2026-12-18 | [02-discovery-log.md](02-discovery-log.md) |
| 11 | Step 0b, the app skeleton | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 12 | Step 1, the made-up workbook | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 13 | Step 2, the engine | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 14 | Step 3, data files, saving and the backup reminder | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 15 | Step 4, importing the workbook | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 16 | Step 5, the budget screens | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 17 | Step 6, transactions | 2026-12-20 | [02-discovery-log.md](02-discovery-log.md) |
| 18 | Step 7, sorting rules | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 19 | Step 8, budget vs actual | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 20 | Step 9, the bills calendar | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 21 | Step 10, the emergency reserve and money order screens | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 22 | Step 11, the purchase and the settlement switch | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 23 | Step 11 fix round, the mortgage before settlement | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 24 | Step 11 fix round, no transfers before settlement | 2026-12-21 | [02-discovery-log.md](02-discovery-log.md) |
| 25 | Step 12, the loan schedule and redraw | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 26 | Step 12 fix round, the settlement's own month | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 27 | Step 13, interest rates and strata levies | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 28 | Step 14, net worth | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 29 | Step 15, ETF projections | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 30 | Step 15b, superannuation | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 31 | Step 16, the installer and release 1.0.0 | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 32 | Fix round: boxes from the left, no "…" | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 33 | Fix round: the second scroll bar | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 34 | Step 17, the offset account | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 35 | Release 1.1.0 | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 36 | Step 18, ING exports from a folder | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
| 37 | Release 1.2.0 | 2026-12-22 | [02-discovery-log.md](02-discovery-log.md) |
