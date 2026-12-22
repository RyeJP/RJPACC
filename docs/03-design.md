# RJPACC design

Written 2026-12-18 at the close of discovery, from D1–D30 (`02-decisions-index.md`). The workbook's logic, which the maths reproduces, is in `06-spreadsheet-map.md`. The build order is `07-build-plan.md`.

## 1. The shape of the app

An installed Windows app (D8) on FJAMNG's stack (D17):

- **Tauri 2**, the shell: the window, reading and writing the data files, file pickers, the installer. Later the phone builds (D4).
- **React with TypeScript**, the screens.
- **Vite** builds the screens; **Vitest** runs the tests.

Inside, three layers, each tested on its own:

1. **The engine** (`src/engine/`): all the maths, as plain functions with no screen and no files. Given the budget's inputs, it returns every figure the workbook would show. This is what's tested against the workbook (§9).
2. **The data** (`src/data/`): the shapes of what's stored, loading and saving the data files (step 3), the importers (workbook, ING CSV), the sorting rules.
3. **The screens** (`src/ui/`): show what the engine works out, and edit the data. No maths of their own.

Keeping the maths out of the screens means a number can be wrong in only one place, and the screens can be redesigned without touching it.

## 2. People and owners (D16, D24, D27, D30)

- **People:** Riley, and optionally one more (the partner). The partner can be added at any time in Settings.
- **Every income, budget line and account has an owner:** *Shared*, *Riley* or *the partner*.
- **Views:** a switch at the top of the screens: *Household* (everything) or a person (that person's lines plus Shared). With only Riley, the switch is hidden and everything simply shows. A person's view shows income and spending totals (their own plus Shared); the cash flow and money order are the household's only, until splitting Shared costs is decided (D40).
- How Shared costs divide between two people is not in the first version (D30).
- Built in step 5 (log §16): Settings › People adds, renames and removes the partner; the partner can be removed only once nothing is theirs. Lines and income are edited in a dialog (D53); This month and Budget have the switch.

## 3. The budget (D7 part 1)

As the workbook (`06-spreadsheet-map.md` §1), with these changes:

- **Income per person** (D24): each person's regular net pay, with a frequency (weekly, fortnightly, monthly). Take-home pay in the cash flow is their sum. Irregular income is never budgeted (D26).
- **Budget lines** replace the fixed rows: as many as needed, in three groups: *living*, *home* (excluding the loan) and *subscriptions*. Each has a name, owner, frequency (weekly, fortnightly, monthly, quarterly, annual; D21), a Normal amount, and Frugal and Emergency overrides (**blank uses Normal, zero pauses it**). Quarterly and annual lines also have a first due month (for the bills calendar). In the cash flow, subscriptions count in living expenses, as the workbook's Subscriptions line does: their yearly totals added up, then ÷ 12.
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
- **Re-importing is safe** (D31): a row already imported (same account, date, description, amount and balance) is recognised and skipped, matched one for one, so overlapping exports never double-count and two genuine identical rows both come in (D60).
- The importer shows what it will add before adding it: the counts to add, already imported and before tracking starts, and the latest few rows. A row that isn't right refuses the whole file, naming its line; balances that don't follow on are a note, not a refusal (D60).
- **Imported rows are the bank's** (D58): date, description, amount and account stay as they are; only what it is changes. The latest import can be undone as a whole. Typed-in ones can be edited and removed.
- **The ING exports folder** (step 18, log §36, D121–D126; `src-tauri\src\exports.rs`, `src\ui\ExportBanner.tsx`): an export saved in `C:\RJP_Documents\ING exports` (on Windows' own drive, made by RJPACC the first time it looks; the dev copy's `ING exports (dev copy)`) is offered by a blue card at the top of every page, when RJPACC opens and whenever its window comes back into view: the oldest named, how many more, **Import** (the usual preview on Tracking), Open folder, Not now (until RJPACC next opens, or that file goes). Once its rows are saved, or with nothing new in it (**Move to Imported** in place of Add), it moves into the folder's `Imported` (a clashing name becomes `name (2).csv`); one that isn't an ING export stays put and is set aside until RJPACC next opens, with a message. Only `.csv` files directly in the folder count: not empty, hidden or Excel's `~$` lock files. The Rust side takes plain names only (D51). Settings › Data and backups shows the folder. Tracking's Import ING CSV still takes a file from anywhere.

Built in step 6 (log §17; `src\data\ing-csv.ts`, `src\data\transactions.ts`, `src\ui\Tracking.tsx`, `TransactionDialog.tsx`, `ImportIng.tsx`, `SettingsAccounts.tsx`):

- **Tracking** shows one month at a time (back and forward, from tracking start to today), all accounts or one, newest first, with what each transaction is as a chip; the search looks through every month (D59). The Household / person switch shows a person's own accounts and the Shared ones.
- **Typing in** (D57): date (tracking start to today), description, amount with Out or In, account, and what it is.
- **Tracking starts** is a setting (D56): transactions before it are kept but not shown or counted. RJPACC opens every year that has a file, and the years tracking covers.
- **Accounts** are in Settings; one with transactions can't be removed, and a removed line's transactions go back to Not sorted (D60).

**Sorting rules** (D11; built in step 7, log §18, D61–D65; `src\data\rules.ts`, `src\ui\NewRule.tsx`, `SettingsRules.tsx`):

- **Offered** on Tracking's "New rule?" card, from the newest Not sorted transaction shown, and in a transaction's dialog when a Not sorted one is sorted there ("Also make a rule", unticked) (D61). The words offered are the merchant: the description up to ING's ` - `, cut before a later word with a digit (a store number), so `COLES 0742 MARRICKVILLE - Visa Purchase…` offers `COLES`; they can be changed, as long as they still start that description.
- **Matching** (D65): the start of a description, as whole words, in any case; the longer words win when two rules match; one rule per words. A rule sorts as a budget line, Pay, Irregular income or Not spending.
- **What it sorts** (D62, D63): every Not sorted transaction that matches, in any month, and every later import; never one sorted by hand. Changing a rule re-sorts what it sorted; deleting one sends them back to Not sorted (or to another rule). Removing a line deletes its rules. Each transaction records what sorted it (`sortedBy`: a rule, `pair`, or none).
- **Fees and rebates** (D64): an international transaction fee and a rebate of the same amount in the same account, the rebate within 7 days, are paired as Not spending without a rule ("Fee, rebated", "Rebate"); a fee without a rebate is left for a rule or by hand. Pairs come before rules.
- RJPACC works the sorting out again after every change to the transactions, and once on opening. Settings › Sorting rules lists the rules with how many each sorts; the import preview says how many the rules and pairs will sort.

**Budget vs actual:** per budget line and month against the tracking plan, as the workbook's Actuals sheet: a month counts in the year-to-date figures once it's marked complete; "ahead" is positive when spending is under plan (or pay over plan). In the household and per-person views (§2). Any past year can be chosen (D15). Built in step 8 (log §19, D66–D69; `src\engine\actuals.ts`, `src\data\actuals.ts`, `src\ui\BudgetVsActual.tsx`):

- **Where:** a card under Tracking's transactions, as the board draws it, for the month on screen (so any past month or year, D15), with a switch to the year to date. Each row: plan, actual, a bar and the difference in words ("under", "over"; "more", "less" for money in).
- **Rows** (Actuals rows 5 to 37): Pay; Irregular income (never planned, D26); **Mortgage**, a choice for what a transaction is (D66), the household's only; each living line; the subscriptions together; each home line; Not sorted (plan 0, counted as spending, as "Unplanned costs"); then Left before transfers, or Income less spending in a person's view. Not spending never counts (D29).
- **The money order's rows** (Actuals rows 38 to 43; step 10, log §21), the household's only: Emergency reserve top-up (the ledger's cash in that month, D74), ETF contribution and Extra repayment (transactions sorted as them, two more choices for what a transaction is, D73; shown when there's some), then Cash left after transfers; ahead is actual less plan. Their plan is the tracking plan's money order as the month began, the reserve counted from the ledger's entries before it (D76); a complete month keeps it. The year to date adds cash left against plan month by month.
- **The plan for a month** is the tracking plan's: a quarterly or annual bill with a first due month in full in its due months, any other line its monthly average (D67); pay its monthly average; the mortgage Purchase's repayment.
- **Actual:** spending by line from any account (refunds netted); pay, irregular income and Not sorted by the account's owner in a person's view; the card covers every account, whatever Tracking's account switch shows.
- **Months marked complete** (D68) by hand count in the year to date, and keep the plan they were compared with in `budget.json`'s `months`; marking one not complete lets it go.

**Bills calendar:** quarterly and annual lines spread across the months from their first due month; totals per month; the yearly value still unscheduled; what's due this month and next. Built in step 9 (log §20, D70–D72; `src\engine\bills.ts`, `src\ui\Bills.tsx`), as the workbook's Bills sheet and the canvas's Bills board:

- **The budget as it is now** (D70), spread across the year; no year arrows, since the budget is one, not one per year. In the household and per-person views (§2).
- **Each bill** is a quarterly or annual line, at the tracking plan's amount (Bills D: the override, else Normal). Paused in that plan (an override of 0), it shows as "paused", keeps its months and adds 0 (D72). Its months follow budget vs actual's rule (`dueInMonth`, D67): quarterly every three months from its first due month, whichever month that is; annual in that month.
- **Due this month and next** (D71), from today's month; December's next is January; a bill with nothing to pay isn't due.
- **Not scheduled yet**: the bills with something to pay and no first due month, their year's value (Bills D47) and "Choose its month", which opens the first one's dialog.
- **Bills by month**: a bar per month's total (Bills row 46). Each month is a button: clicked or focused, it lists its bills under the chart (this month's at first); pointed at, it lists them while the pointer is there. "Show as a table" swaps the chart for a table of the months, their bills and totals.
- **When each bill falls**: each bill (by first due month, then name; those without one last) with how often, each time, its months and its year, and the scheduled total; a row opens its line's dialog (D53).

## 5. The money order, the what-ifs, net worth, ETFs (D7 parts 3–6)

As the workbook (`06-spreadsheet-map.md` §1–§4):

- **Emergency reserve:** a ledger of cash in and out with a running balance; target = months × the Emergency plan's total monthly spending, including the mortgage (D19); months covered; months to target per plan.
- **The Money order page** (step 10, log §21, D73–D76; `src\ui\MoneyOrder.tsx`), as the canvas's board, for the tracking plan, the household's: the investment check as its three steps (no funding gap, build reserve, ready), the one it's at marked; this month step by step (left before transfers, cash buffer, emergency reserve, ETFs, extra loan repayment, cash left), as the Summary sheet, saying what the ledger already has going in this month; the reserve card (This month's, with how the target is worked out); and the **reserve ledger**, newest first with the running balance and the opening balance (cash kept at settlement) last. Add an entry, or click one: a day or a whole month (D75), what it was, the amount in or out; no entry after today. The workbook's "Date or period" comes in as a day or a month; anything else at tracking start's month, listed in the preview.
- **Purchase** (step 11, log §22, D77–D80; `src\ui\Purchase.tsx`): its own menu item until settlement (D77). The funding check with what it means (Funded; Shortfall and each part of it; Check inputs naming what's blank or out of range), the maximum price, a setting (D20), with the way to Settings; then the workbook's three parts as cards (Price and loan, Settlement costs, Funding and cash retained), each box saved when left, a blank kept blank, and the worked-out figures under them. **"Settlement has happened"** (D6, D18, D78): the date, loan balance, cash kept, rate and monthly repayment, starting from the estimates, the repayment worked out until typed. From then on the engine's **loan in use** (`loanInUse`) is the settlement's: the mortgage in every plan, Periods and budget vs actual, the reserve's opening balance (the ledger's opening row dated at settlement), and later the schedule, net worth and investing; the investment check's first step is "Settled" (D80). In budget vs actual, a month before the settlement's month plans no mortgage and no transfers, months already complete included (D82, D83, log §23 and §24); the settlement's own month plans no repayment and no extra repayment, since the first is the month after, as the loan schedule's (D88, log §26). The page leaves the menu; Settings › Data and backups shows the settlement (Change; "Settlement hasn't happened", asking first) and the page's row (Show it / Hide it). Shown again, it still changes the estimates as a what-if, under a note (D79). Importing the workbook again keeps the settlement (D80).
- **Super** (step 15b, log §30, D104–D110; `src\ui\Super.tsx`, `SuperChart.tsx`, `SuperBalanceDialog.tsx`, `src\engine\superannuation.ts`, `src\data\superannuation.ts`): its own page after Investing, with the Household / person switch (Household shows each person's cards). No workbook sheet and no canvas board: laid out as Investing and Net worth, in B's look. **Balances** (D104): each person's, typed from the fund's statement or app, on any day up to today, one per person per day, newest first with the change since the one before; Add a balance asks whose once there are two people. **The projection** (D105, D110): from each person's newest balance to the month they turn their retirement age, month by month: the monthly return ((1 + yearly)^(1/12) − 1, as Investing's), the employer's rate on the salary and salary sacrifice less the 15% contributions tax, their own after-tax contributions untaxed, fees and insurance out (never below $0), the salary rising each 12 months; each person's settings (month of birth, retirement age 67 and employer's rate 12% to start, salary, salary sacrifice, own contributions, fees and insurance, return after fees and tax, salary growth), saved when left, a blank counting as 0, with what goes in each month to start. **Today's dollars** (D107): every figure also ÷ (1 + inflation)^(years from today), inflation a household setting (2.5% to start). The headline (at the retirement age and month, today's dollars, the figure then, the newest balance), a chart per person (D109: balances as dots, the projection in dollars then and dashed in today's dollars, from 0, with a pointer and keyboard readout), and "Year by year", a row per birthday in whole dollars (D102). Not counted: the concessional cap, Division 293, insurance by age, drawing down after retirement. `budget.json`: `super`, `superPeople` (one per person, made on the first change) and `superBalances`. **Net worth** keeps one Super figure (D97); Add a month-end starts it from the people's balances added up when they say more than the row before (D108).
- **Loan and what-ifs** (step 12, log §25, D84–D87; `src\ui\Loan.tsx`, `LoanChart.tsx`, `src\engine\loan.ts`): the workbook's Schedule (columns B to K, `06-spreadsheet-map.md` §5) and Redraw sheets, as the canvas's Loan board. Four figures (the balance as scheduled today, the rate, the repayment, when it's paid off); **What if I pay extra?** (extra each month, one redraw and its month; when it's paid off, how much sooner, the interest saved; the Redraw sheet's other results; the balance as scheduled and with the extras as a chart, with a pointer and keyboard readout, or the schedule as a table by year or every month); **At a month you choose** (the debt and redraw left then); **Starting point** (redraw available, a later balance and its month, months left, the lender's minimum; each blank worked out from the loan). It starts from the loan in use: the estimates before settlement, exactly as the workbook; the settlement's loan, rate and the bank's repayment after it. Once settled, months are dates from the month after settlement (D84); picked months stay on their months when month 1 moves. The whole import brings the Redraw sheet in; the page offers it once for a budget imported earlier (D49, D87). After Starting point, the rate and levy what-ifs (step 13, log §27, D89–D93; `src\ui\RatesLevies.tsx`, `src\engine\whatifs.ts`), the workbook's Rates and Levies sheets, each plan's monthly surplus before transfers side by side, shaded below the cash buffer and red when short: **If the rate changes** (seven changes in percentage points and "No change"; before settlement on the purchase's loan over its term, as the workbook; once settled on what's owed as scheduled today over the months left, the change in repayment added to the bank's, D89); **If we kept different cash at settlement** (before settlement, or with the Purchase page shown again, D90: the loan that leaves, its repayment, a row over the approved limit or keeping more than there is said so); **A special levy** (saved so far, the month the first instalment is due, D92, the instalments, the line saving for levies chosen from the living and home lines, D91; saved each month, months of saving, saved by then; six levies, what's not covered and each instalment). The whole import brings both sheets in, and the page offers them once (D49, D93).
- **The offset account** (step 17, log §34, D115–D120; `src\ui\LoanOffset.tsx`, `OffsetChart.tsx`, `OffsetBalanceDialog.tsx`, `src\engine\offset.ts`, `src\data\offset.ts`): Settings › Plans and money order's **The loan has: Redraw | Offset account** (D115; Redraw to start, as the workbook). With Offset, Loan and what-ifs shows the offset's sections in place of **What if I pay extra?**, the Redraw sheet's offer and Starting point's redraw available (their figures kept). **The maths** (D118): the same start as the schedule; each month's interest is rate ÷ 12 × (what's owed − the offset at the month's start, never below 0), the same repayment; with an offset of 0, exactly the Schedule's columns B to D. Past months use the offset as recorded, from next month today's held; an estimate, the lender working it out by the day. **The offset on a day** (D117): the newest typed balance on or before it (from settlement on); before the first, the reserve's balance (the cash kept and the ledger to that day), the reserve being kept in it; before settlement, planned: the cash kept at settlement. **The offset account** card: the offset today and where it comes from, the interest it saves a month now, saved so far (an estimate), when it's paid off with the offset as it is and how much sooner; **balances** (D116), typed from the lender's app or statement, from the settlement's day to today, one a day, newest first with the change, each opening its dialog, and a chart from the cash kept at settlement. **What if I add to the offset?** (D119): Add each month (from next month, or month 2 before settlement), when it's paid off and how much sooner than as it is, the interest each saves, and the loan's chart and table with the offset's line. The four figures at the top: the balance and Paid off with the offset. **At a month you choose**: what's owed then and the offset then, as it is. Money order's reserve card says it's kept in the offset (D120). `budget.json`: `settings.loanKind`, `offset` (the amount added) and `offsetBalances`.
- **Net worth** (step 14, log §28, D94–D99; `src\ui\NetWorth.tsx`, `NetWorthChart.tsx`, `MonthEndDialog.tsx`, `src\engine\networth.ts`, `src\data\networth.ts`): the workbook's NetWorth sheet, as the canvas's Net worth board. A row per month-end, any month up to this one, one a month, with its six balances (property value, loan, cash, ETFs, super, other debts; the loan and debts as owed); equity is property less loan, net worth equity plus cash, ETFs and super less other debts, each blank unless its balances are all there, exactly as the sheet (D95). The settlement row: the purchase price, and the loan and cash kept from the loan in use (estimated before settlement, at the top; the settlement's after, in date order), with its own ETFs (the workbook's Investing B5, kept here for step 15), super and other debts (D94). The headline is the newest month-end with a net worth, the change since the one before and its equity; the chart, net worth by date, its scale fitted to the figures (said under it), with a pointer and keyboard readout that marks its row; the table, newest first, each row opening its dialog. **Add a month-end** starts from the row before, the loan as scheduled once settled, to the cent (D96). One Super figure for the household (D97); Add a month-end starts it from the Super page's balances (D108). The whole import brings NetWorth in, and the page offers it once (D98).
- **Investing** (step 15, log §29, D100–D103; `src\ui\Investing.tsx`, `src\engine\investing.ts`, `src\data\investing.ts`): the workbook's Investing sheet and the Schedule's columns L to P (`06-spreadsheet-map.md` §5), as the canvas's Investing board. A "Not yet" banner while the investment check isn't Ready (or the Emergency plan is tracked), with "See the money order". **Assumptions:** Each month and Return after tax and fees, a year (in percent, −99% to 100%), saved when left, a blank counting as 0; the ETFs it starts from and the loan's rate, with a way to Net worth, where the opening ETFs are kept (the settlement row's, D94). **"$X a month into ETFs":** after 5, 10, 20 and 30 years, Paid in, Worth (Excel's FV), Growth, and Plan now and Once funded (the tracking plan's ETFs now and once the reserve is full). **ETFs first or loan first?:** the same outlay (the repayment plus the amount) either invested or paid off the loan, each side as its ETFs less what's owed, who's ahead and by how much, when loan first clears the loan; "Show the detail" adds the figures behind each. Both tables in whole dollars (D102); no chart for now (D101). Before settlement exactly the workbook (from settlement, the purchase's estimates); once settled from today: what's owed as scheduled now, the schedule's repayment, the newest month-end's ETFs, month 1 the next repayment's, each period dated by its last month (D100). The whole import brings the return and monthly amount in, and the page offers them once (D49, D103).

## 6. Where the data lives (D9, D13, D43, D46, D47)

Built in step 3 (log §14).

- **One folder, `Documents\RJPACC`**, chosen because it's easy to find and copy to USB (D9). The app shows the folder's path, with an *Open folder* button, in Settings and in the backup reminder. The screens ask the Rust side for a file by name only, never a path (`src-tauri\src\files.rs`).
- Inside it, **JSON files** (plain text, readable in Notepad): `budget.json` (people, incomes, accounts, budget lines, settings, purchase, the reserve ledger; rules, the what-ifs, net worth (`netWorth`, `monthEnds`, step 14) and Investing's return and monthly amount (`investing`, step 15) since their steps) and one file per year of transactions (`transactions-2027.json`, …). Small: about 2 000 transactions a year is about 0.5 MB. Shapes in `src\data\types.ts`.
- **Saved safely**, as FJAMNG does, and more: write a new copy and wait until it's on the disk, keep the file as it was as `budget.previous.json`, then swap the new one in, so a crash never leaves half a file (D46).
- **Saved by itself**, half a second after the last change; no Save button (D46). Closing saves anything waiting; if that fails, the window stays open once to say so.
- **A file that isn't right is refused**, saying where, and never saved over; each file carries a format number, so a file from a newer RJPACC is refused rather than misread (D47).
- **Ready for syncing later** (D13): every record has a permanent ID and the time it was last changed, which is what a later phone–PC sync needs to merge changes; a removed record is noted on `budget.json`'s `removed` list (D52). The theme and backup dates are this PC's; they sit in `budget.json`'s settings until a sync needs them apart (D47).
- **The dev copy** uses `Documents\RJPACC (dev copy)`, never the real folder (D43); Claude's checks use a test folder in its scratchpad (`RJPACC_DATA_DIR`, debug builds only).
- **The window's content security policy**: the installed app runs only its own scripts, styles and fonts (D48).

## 7. Backups (D9, D23, D25, D44, D45)

Riley copies the folder to USB by hand. When 30 days (a setting, *Remind me after, days*) have passed since Riley last confirmed a backup, or since the first run before any (D45), the warm banner shows at the top of every page, as the canvas's This month board draws it (D44): the folder's path, *Open folder*, **I've backed it up** (records today's date and restarts the count), and *Not now* (hides it until RJPACC next opens). Settings › Data and backups shows the folder, the last backup with how long ago (warm once due), and the days setting. The dev copy's Settings has *Pretend today is…*, for trying the reminder.

## 8. Importing the workbook (D10)

A one-off import reads Riley's real workbook's inputs into the data files. Riley's one net-pay figure becomes Riley's income; every line becomes Shared, except where Riley changes it after. It's read on Riley's PC only; nothing from it goes into the repo. Built in step 4 (log §15; `src\workbook\import.ts`, `src\ui\ImportWorkbook.tsx`):

- **Settings › Data and backups › Import workbook** opens the window's own file chooser; the file is read in the screens, so the Rust side still never opens a path they name (D51). While the budget is empty, This month says to start there.
- **What comes in now** (D49): budget lines with their overrides (Spending and Subscriptions), the net pay, the six plan settings, the purchase figures, the reserve ledger, and each bill's first due month (Bills column C, matched to its line through column A's formula). Redraw, Rates and Levies, NetWorth and Investing come in their own steps (12 to 15), through the same import: Redraw since step 12 (D87), Rates and Levies since step 13 (the levy's months until due as a month from the import's, D92, and its line from Levies B7's formula, D91), NetWorth since step 14 (its months in Summary B28's year, with Investing B5 as the ETFs at settlement, D98), and Investing's B6 and B7 since step 15 (D103); Actuals never does (tracking starts from transactions, D5, D28).
- **Checks before anything changes** (D51): the template's labels at the cells read (a workbook with rows moved is refused, naming the cell); cells read differently from how they look, listed (D42); RJPACC's 49 Summary figures compared with the ones Excel stored, to half a cent, or a note that the workbook has none.
- **The preview** shows the counts, the three plans' monthly figures, the check, and what isn't brought in. Nothing changes until Import.
- **Importing again** (D50) replaces Shared and Riley's lines and income, the plan settings, the purchase, the reserve ledger and the bill months, after a warning; a partner's own records, the accounts, the transactions and the app's own settings stay. A line with the same group and name keeps its ID (so what's sorted against it stays linked), and so does Riley's income. The budget as it was is saved first as `budget.before-import.json`; if that fails, nothing is imported.

## 9. Testing (D10) *(the method is Claude's proposal; Riley to confirm with the plan)*

- **The made-up workbook:** a script opens a copy of the workbook in Excel (installed on this laptop) and replaces every input and every name with made-up ones. Excel then recalculates and saves it as `tests\fixtures\made-up-budget.xlsx`. An `.xlsx` stores each formula's last result beside the formula, so that file holds both the made-up inputs and the workbook's own answers. Riley checks it holds none of the real figures before it's committed.
- **Engine tests** (Vitest) read the made-up inputs, run the engine, and compare every figure with Excel's own result, to within half a cent.
- **A made-up ING CSV** in the real format (§4) tests the importer: quoting, dates, signs, skipping before the start date, duplicates.
- **Screens** are checked with `look.mjs` (a screenshot and any page errors) on a spare port with test data, never Riley's data.
- All fast tests run with `npm test` and are listed in `.claude\fja-checks.json`, so the commit check runs them.

## 10. Not in the first version

- The phone version (D4) and phone–PC sync (D13): later; the data is ready for them (§6).
- Splitting Shared costs between two people (D30).
- Bank connections and PDF statements: CSV and typing only. A live bank link would go through the Consumer Data Right via an accredited go-between, its servers holding the transactions, which D9 rules out for now (log §34; on the list for later in `04-open-questions.md`).
- Planned irregular income (D26).
- Bill patterns beyond the workbook's (D21).

## 11. The look: B, Clear (D32, D33)

Chosen by Riley from three directions drawn in step 0a (log §9–§10). Every page is drawn on the design canvas "RJPACC design directions" on claude.ai (https://claude.ai/artifact/V45fhqAj8XqAAXU4dXVCXP, private to Riley), page "B · Clear": the boards are the reference for each screen; the "Parts and colours" board shows every part below.

- **Shape:** a white side menu with the nine pages; the page on a soft grey ground; content in white cards with rounded corners (14 px) and a faint shadow in light (none in dark).
- **Type:** Inter Tight for page titles (40 bold), headline figures (36 bold) and card headings (20 semibold); Inter for everything else (15; labels 13–14 in `--muted`). Tabular numerals everywhere.
- **Parts:** main and outline buttons (at least 44 px tall); pill-shaped switches (Household / person, theme, period, tracking plan); chips for what a transaction is; under/over bars with the words "under" or "over"; a warm banner for the backup reminder and other attention; dialogs over a dimmed page.
- **Charts:** the figure in `--series`, what it's compared with in a dashed `--context` line; direct labels, a legend when there are two lines, a pointer tooltip and a table view.

**Named colours** (the screens use only the names; explainers: "Named colours"):

| Name | Light | Dark | For |
|---|---|---|---|
| `--bg` | `#f3f4f6` | `#0f1115` | page ground |
| `--side` | `#ffffff` | `#15181e` | side menu |
| `--panel` | `#ffffff` | `#1b1f27` | cards |
| `--active` | `#e8eefc` | `#1f2a44` | current page in the menu |
| `--ink` | `#111827` | `#f3f4f6` | text |
| `--muted` | `#4b5563` | `#a1a9b6` | second text, labels |
| `--line` | `#e5e7eb` | `#2c323d` | lines, borders |
| `--accent` | `#2457d6` | `#7aa2ff` | main buttons |
| `--accent-ink` | `#1f4fc4` | `#8fb1ff` | links, accent text |
| `--on-accent` | `#ffffff` | `#0b1020` | text on a main button |
| `--tint` | `#eef3fe` | `#1a2337` | highlighted ground |
| `--chip` | `#f1f2f4` | `#252a34` | chip ground |
| `--n` | `#2457d6` | `#8fb1ff` | Normal plan |
| `--f` | `#0f766e` | `#4fd1c5` | Frugal plan |
| `--e` | `#be123c` | `#fb7185` | Emergency plan |
| `--good` | `#2457d6` | `#8fb1ff` | under plan |
| `--bad` | `#c2410c` | `#fb923c` | over plan |
| `--warn-bg` | `#fff3e0` | `#2e2315` | attention ground |
| `--warn-ink` | `#7a3e00` | `#fcd9a8` | attention text |
| `--series` | `#2457d6` | `#6f96f5` | chart line or bar |
| `--context` | `#6b7280` | `#737b89` | chart comparison line |
| `--scrim` | `rgba(17,24,39,.55)` | `rgba(0,0,0,.6)` | behind a dialog |
| `--shadow` | `0 1px 3px rgba(17,24,39,.08)` | `none` | card shadow |

These also hold *(Claude's proposal; Riley to confirm)*:

- **Light and dark**, following Windows unless Settings says otherwise.
- **Every colour named once** (`--bg`, `--ink`, `--accent`…) for each theme, and the screens use only the names (explainers: "Named colours"). A test checks both themes name the same colours.
- **Each plan keeps its own colour** everywhere (Normal, Frugal, Emergency); the tracking plan is marked.
- **Under and over plan** differ in lightness as well as colour, and always say "under" or "over" in words, so colour is never the only sign.
- **Text contrast at least 4.5:1** in both themes; figures in tabular numerals so columns line up.
- **Fonts bundled with the app** (Fontsource), so it works offline.
- **Boxes read from the left**, amounts included, also in the what-if tables (D114).
- **No "…" on buttons or in a drop-down's first choice**: "Import workbook", "Settlement has happened", "Choose" (D114).
