# RJPACC open questions

Never deleted: a settled question is marked **Resolved (date):** with the decision it became.

## Discovery batch 2 (asked 2026-12-18)

- **Q1. What kind of app on the PC?** An installed desktop app (a window of its own, like FJAMNG), or a page that opens in the browser from a small program on the PC? Either can lead to a phone version (D4); the choice decides how the phone version and data sharing work later.
  **Resolved (2026-12-18):** an installed app, built with web technology (D8). The exact stack is Q12.
- **Q2. Where does the data live, and how is it backed up?** For example one file on the PC, copied to OneDrive. It holds pay, balances and bank transactions, so it never goes into git (workspace rules).
  **Resolved (2026-12-18):** on the PC; Riley backs up to USB by hand (D9). Whether the app helps is Q13.
- **Q3. Should the app reproduce the spreadsheet's numbers exactly?** If yes, the tests prove the app's maths matches the workbook's, using a made-up copy of it. And should the app import the current workbook once (costs, plans, purchase figures), so nothing is retyped?
  **Resolved (2026-12-18):** yes to both (D10).
- **Q4. Categories and the ING import.** Do imported transactions sort into the spreadsheet's cost list (Groceries, Fuel…) by rules Riley confirms (e.g. "WOOLWORTHS" → Groceries, remembered for next time)? Which ING accounts will be imported (Orange Everyday, Savings Maximiser…)?
  **Resolved (2026-12-18):** yes, remembered rules (D11); Orange Everyday first, more accounts possible (D12). The CSV's layout is Q14.
- **Q5. Phone and PC sharing data (D4):** decide now, or once the PC version works?
  **Resolved (2026-12-18):** later, with the data kept sync-friendly (D13).

## Discovery batch 3 (asked 2026-12-18)

- **Q6. What does "done" mean for the first version?** Which of the D7 parts must be in it before Riley relies on it instead of the spreadsheet?
  **Resolved (2026-12-18):** all six (D14).
- **Q8. Across years:** the workbook is one calendar year ("Save a separate copy at each year end"). Should the app simply carry on across years, with each year viewable?
  **Resolved (2026-12-18):** yes (D15).
- **Q9. Who uses it:** Riley alone, or a partner too?
  **Resolved (2026-12-18):** Riley; a partner maybe later (D16). What that means now is Q15.
- **Q12. The stack:** the same as FJAMNG (Tauri 2 for the window and installer, React for the screens, Vite to build, Vitest for tests)? Tauri 2 can also build the phone version from the same project (D8). The alternative is something new to learn, for no clear gain.
  **Resolved (2026-12-18):** yes (D17).
- **Q14. ING's CSV layout:** to build the import and its made-up test file, Claude needs the column headings of an Orange Everyday export. Riley opens an export in Notepad and pastes **only the first (heading) line**, plus one line with the amounts and descriptions changed, so no real transaction is shared.
  Riley has PDF statements only so far; how to export a CSV is in log §3. Still open.
  **Partly answered (2026-12-18):** the headings are `Date,Description,Credit,Debit,Balance` (log §4). Still needed: one made-up line, to see how a debit is written (negative or positive) and the date format.
  **Resolved (2026-12-18):** Claude read the format from Riley's export without its values (log §5): DD/MM/YYYY, newest first, debits negative, descriptions quoted when they contain commas.

## Discovery batch 4 (asked 2026-12-18)

- **Q7. The "settlement has happened" switch (D6):** once set, what do the figures that read from Purchase use: the actual loan balance and the actual cash kept, entered then?
  **Resolved (2026-12-18):** yes, those (D18).
- **Q10. Spreadsheet details to confirm** (from `06-spreadsheet-map.md` § Things to confirm).
  **Resolved (2026-12-18):** reserve target includes the mortgage (D19); maximum price a setting (D20); no other bill patterns (D21); room for irregular income (D22).
- **Q13. Backups (D9):** should the app help with the USB backup, e.g. a "Back up now" button that copies its data to a folder Riley picks, and a reminder after N days without one? Or leave it entirely to Riley?
  **Resolved (2026-12-18):** a reminder (D23); details in Q16.
- **Q15. A partner later (D16):** should the first version already allow more than one income line (two people's pay), or stay with the one net-pay figure the workbook has, and add a partner when it happens?
  **Resolved (2026-12-18):** include an additional person (D24); scope in Q18.

## Discovery batch 5 (asked 2026-12-18)

- **Q16. The backup reminder (D23):** Riley copies the data by hand, so the app can't see a backup happen. Should the reminder have an "I've backed it up" button that restarts the count? After how many days should it remind (30 suggested)?
  **Resolved (2026-12-18):** both as suggested (D25).
- **Q17. Irregular income in the plan (D22):** when it arrives it shows in tracking (an ING credit, or typed in). Should expected irregular income also count in the monthly budget (e.g. a yearly tax refund as an income line with a frequency), or only show in tracking once it's received?
  **Resolved (2026-12-18):** only once received (D26).
- **Q18. The second person (D24):** income only, or also their own spending and accounts kept apart from Riley's?
  **Resolved (2026-12-18):** also spending and accounts (D27).

## Discovery batch 6 (asked 2026-12-18)

- **Q19. How much ING history to import?** The export covers 2021–2026. All of it (past years become viewable, D15, and the sorting rules get plenty to learn from), or only from a start date (e.g. 1 Jan 2027, the workbook's tracking year)?
  **Resolved (2026-12-18):** from 1 Jan 2027 (D28).
- **Q20. Money that isn't spending:** transfers between Riley's own accounts, and international fees with their matching rebates. Should these be left out of budget-vs-actual (shown, but not counted as spending)?
  **Resolved (2026-12-18):** yes (D29).
- **Q21. The second person's spending (D27):** one household budget that both people's spending counts against, with each transaction showing whose it is; or a budget each?
  Riley (2026-12-18): "Would having a and b make sense?" Claude's proposal, awaiting Riley: yes, as "ours, mine, yours". Every budget line, account and income is marked **Shared**, **Riley** or **the partner**. The household view counts everything (a); each person's view shows their own lines plus the shared ones (b). It costs little now: with only Riley, everything is just Riley's or shared. How shared costs are split between two people (half each, or by income) is left until a partner joins.
  **Resolved (2026-12-18):** both views, an owner on everything, the split decided when a partner joins (D30).

## Step 11 (asked 2026-12-21)

- **Q22. The mortgage before settlement in budget vs actual** (from step 11's review, log §22): each month's planned mortgage is the loan's repayment (the estimate's until settlement, the settlement's after), months before settlement too, so a month tracked before settlement shows the repayment planned and nothing paid. Should months before the settlement's month plan 0 for the mortgage? Claude's proposal, awaiting Riley: yes, 0 before the settlement's month, the repayment from that month on (a month already marked complete keeps its plan, D68). Until settlement has happened it doesn't change anything: there's no date to go by yet.
  **Resolved (2026-12-21):** Riley: "Yes to Q22, plan $0 before settlement" (D82, log §23). Months marked complete before settlement get it too (the review's point; their kept plan is unchanged underneath); Riley to confirm.

- **Q24. The reserve top-up and ETFs before settlement** (from the fix round's review, log §23): a month before settlement now plans no mortgage and no extra repayment, but its planned reserve top-up and ETF contribution are still the money order's, worked out as if the repayment went out. Before settlement there's no loan, and the reserve only opens at settlement. Should those months plan no transfers at all (what's left saved toward the purchase), keep the money order's, or something else? Awaiting Riley; nothing changes until answered.
  **Resolved (2026-12-21):** Riley: "no transfers before settlement" (D83, log §24).

## Step 12 (asked 2026-12-22)

- **Q25. The settlement's own month** (from step 12, log §25): budget vs actual plans the full repayment in the settlement's month (D82), while the loan schedule's first repayment is the month after settlement (D84), as a bank's usually is. Should budget vs actual's first planned repayment move to the month after settlement too, so the two agree? Claude's proposal: yes. **Answered 2026-12-22:** yes; and that month plans no extra repayment either, its reserve top-up and ETFs as the money order says (D88, log §26).

## Step 15b (asked 2026-12-22)

- **Q23. Superannuation: tracking and projections (D81).** What's tracked for each person: balances from the fund's statements only, or contributions (employer, salary sacrifice, your own), fees and returns too, and how often? How far ahead do projections go (to a retirement age?), and on what assumptions (return after fees, contributions, the employer rate, tax inside super), each a setting? Does it get its own page, or sit on Net worth or Investing? And does "projections for years going forward" mean super only, or the household's whole position year by year (net worth, the loan, ETFs and super together)? (Since step 14, Net worth has one Super figure for the household, as the workbook: step 15b decides whether it becomes each person's, D97.)
  **Answered 2026-12-22** (log §30): balances only, typed from the fund's statement (D104); a salary-based projection from each person's own settings to their retirement age (D105); its own Super page, super only, the whole position later (D106); today's dollars with the figure then, inflation a setting (D107); Net worth keeps one Super figure, Add a month-end starting it from the people's balances (D108); a chart per person (D109).

## Later

- **Super's finer points** (step 15b, D110): the concessional cap (the yearly limit on employer and salary-sacrifice contributions; amounts over it are taxed at your own rate), Division 293 tax (extra on concessional contributions for high incomes), insurance premiums that change with age, and drawing super down after retirement. None is counted in the first version's projection; the page says the cap and drawing down aren't.
- **A live link to the bank** (Riley, 2026-12-22, log §34): Australia's Consumer Data Right ("open banking") shares a bank's data only with an accredited data recipient, after the customer's consent at the bank; for one household that means a go-between company such as Basiq (a free test sandbox; live connections per connection a month, through its sales team), whose servers fetch and hold the transactions. It would break "the data lives on the PC only" (D9) and need RJPACC to reach the internet. Claude's suggestion meanwhile: make the ING export quicker, e.g. RJPACC noticing a new export in Downloads and opening its preview. Riley to decide whether either is wanted.
  **Partly resolved (2026-12-22):** the quicker import, from a folder of Riley's choosing, `C:\RJP_Documents\ING exports` (step 18, log §36, D121–D126). The live bank link stays on this list.
- **The household's whole position year by year** (D106): the home's value at a growth rate, the loan as scheduled, ETFs as Investing projects them and super together, as one projected net worth. After the first version, with its own discovery.

- **Q11. The empty folder `C:\FJA_Development\DEV_RJPACC`** (where the project was first made): delete it now RJPACC lives in `C:\RJP_Development`? Asked 2026-12-18; once Riley has switched windows.
  **Resolved (2026-12-18):** yes, at wrap-up once the switch is made (log §5; a to-do below).

## To-dos

- [x] Create the empty private GitHub repo RyeJP/RJPACC · done 2026-12-18
- [x] Push RJPACC to GitHub for the first time · done 2026-12-18
    Riley pushed from a VS Code terminal after the repo was switched to Git Credential Manager's browser sign-in (log §8).
- [x] Reopen VS Code on C:\RJP_Development\DEV_RJPACC\RJPACC · done 2026-12-18
- [x] Answer discovery batch 2 (Q1–Q5) · done 2026-12-18
- [x] Answer discovery batch 3 (Q6, Q8, Q9, Q12) · done 2026-12-18
- [x] Give the ING Orange Everyday CSV's format (Q14) · done 2026-12-18
- [x] Answer discovery batch 4 (Q7, Q10, Q13, Q15) · done 2026-12-18
- [x] Answer discovery batch 5 (Q16, Q17, Q18) · done 2026-12-18
- [x] Answer discovery batch 6 (Q19, Q20, Q21) · done 2026-12-18
- [x] Agree the build plan (docs\07-build-plan.md), with design §4 (re-imports skip rows already imported), §6 (where the data lives) and §9 (testing against a made-up workbook) · done 2026-12-18
- [x] Delete the empty C:\FJA_Development\DEV_RJPACC, first thing in the next session · done 2026-12-18
    It held one empty RJPACC folder and no files (log §9).
- [x] Pick a design direction (log §9) · done 2026-12-18
    B, Clear (D33, log §10).
- [ ] Look over B's pages on the canvas (log §10): the "B · Clear" page of "RJPACC design directions" on claude.ai · @waiting
    Right looks like: every page reads clearly in light and dark (the Dark switch under Tweaks), the figures make sense together, nothing you'd expect is missing; anything to change left as a comment on its board. Also confirm the rules at the end of design §11.
- [x] Build step 0b: app skeleton in B's look (07-build-plan.md) · done 2026-12-20
- [ ] Try step 0b by hand (log §11): in a VS Code terminal in the RJPACC folder, run `npm run dev` (the first time takes a few minutes while Rust builds) · @waiting
    Right looks like: a window "RJPACC (dev copy)" with an orange R icon opens; the side menu matches the canvas's B boards; clicking each of the nine pages switches the title; the window can be resized down to about 900 × 600 without anything cut off.
- [ ] Try the theme switch by hand (log §11): Settings › Look, choose Light, then Dark, then Match Windows; with Match Windows on, change Windows' own colour mode (Settings › Personalisation › Colours) · @waiting
    Right looks like: the page and the window's title bar change together each time; with Match Windows, the app follows Windows within a moment and the line under the switch names Windows' mode correctly; close and reopen the app and the last choice is kept (since step 3, in budget.json's settings: "theme").
- [x] Build step 1: the made-up workbook (07-build-plan.md) · done 2026-12-20
    Built, tested and reviewed (log §12); committed once Riley has checked the files (next to-do).
- [x] Check the made-up workbooks by hand (log §12): open C:\RJP_Development\DEV_RJPACC\RJPACC\tests\fixtures\made-up-budget.xlsx and made-up-budget-ready.xlsx in Excel, and skim scripts\made-up-workbook\inputs.json · done 2026-12-20
    Right looks like: no amount, line name or note in them is yours (Purchase's price, limit and maximum-price note, Spending and Subscriptions names, Summary's pay, the Guide notes); it reads as a believable budget; Summary's investment check says Build reserve in the first and Ready in the second. Close them without saving. Then tell Claude, who commits and pushes.
- [x] Commit and push step 1 once Riley has checked the made-up workbooks · done 2026-12-20
- [x] Build step 2: the engine (07-build-plan.md) · done 2026-12-20
    Built, tested against Excel on both made-up workbooks, reviewed (log §13, D40–D42).
- [x] Read step 2's test list (log §13): the report's "Checked by Claude" list, or tests\README.md · done 2026-12-20
    Riley: "Tests look good" (log §14).
    Right looks like: nothing to try by hand; the list covers the figures you rely on in the workbook. Anything you'd expect checked and isn't, tell Claude.
- [x] Build step 3: data files, saving, backup reminder (07-build-plan.md) · done 2026-12-20
    Built, tested, looked at in the real window, reviewed (log §14, D43–D48).
- [ ] Try step 3's data folder by hand (log §14): run `npm run dev`, open Settings › Data and backups, press Open folder, and open budget.json in Notepad · @waiting
    Right looks like: Data folder says C:\Users\RILEY\Documents\RJPACC (dev copy); Open folder opens that folder in Explorer; it holds budget.json (and budget.previous.json once anything has changed), readable as text, with "firstRun" today. No RJPACC folder without "(dev copy)" appears in Documents.
- [ ] Try the backup reminder by hand (log §14): in the dev copy, Settings › Dev copy, set Pretend today is to a date 31 or more days ahead · @waiting
    Right looks like: the warm banner appears above every page ("It's 31 days since RJPACC started, and there's no backup yet."), with Open folder, I've backed it up and Not now. Not now hides it; close and reopen the dev copy and it's back. I've backed it up removes it, and Settings shows that date as the last backup ("today"). Back to today ends the pretending (the last backup then shows "in N days", which is expected after pretending).
- [ ] Try saving by hand (log §14): in the dev copy, choose Dark, close the window straight away, and reopen it; then change Remind me after, days to 14 and press Tab · @waiting
    Right looks like: it reopens Dark; budget.json in Notepad then shows "theme": "dark" and, after the Tab, "backupDays": 14. A 0 or "ten" in the box shows "A whole number of days, from 1 to 3650." and isn't saved.
- [x] Build step 4: importing the workbook (07-build-plan.md) · done 2026-12-20
    Built, tested on the made-up workbooks, looked at in the real window, reviewed (log §15, D49–D51).
- [x] Try importing the workbook by hand (log §15): run `npm run dev`, open Settings › Data and backups › Import workbook…, and choose C:\Users\RILEY\Downloads\Homeowner_Budget_Complete.xlsx · done 2026-12-20
    Right looks like: the preview shows 32 budget lines (15 living, 7 home, 10 subscriptions), 0 bill months, 0 reserve entries and "Matches the workbook"; the table's Normal, Frugal and Emergency figures are the ones on the workbook's Summary, with your tracking plan marked. Nothing changes until you press Import. Then press Import: the row says "Imported Homeowner_Budget_Complete.xlsx: 32 lines.", This month no longer asks you to import, and budget.json in Documents\RJPACC (dev copy) lists your lines in Notepad.
- [x] Try importing again by hand (log §15): in the dev copy, Import workbook… and choose the same file again · done 2026-12-20
    Right looks like: the warm "This replaces the budget RJPACC has now" box shows and the button says Import and replace; after pressing it, budget.before-import.json appears beside budget.json, and each line in budget.json keeps the same "id" as before.
- [x] Build step 5: the budget screens (07-build-plan.md) · done 2026-12-20
    Built, tested, looked at in light and dark, reviewed (log §16, D52–D55).
- [x] Try This month by hand (log §16): run `npm run dev` (restart it if it was already running), open This month, and put the workbook's Summary sheet beside it · done 2026-12-20
    Right looks like: for each plan, Take-home pay, Living costs, Mortgage and Home costs match the workbook's rows 5 to 8, and the big figure is Left before transfers (row 10) in whole dollars; Where the rest goes matches rows 11, 13, 15, 16 and 17; your tracking plan is outlined with the Tracking chip; the reserve card's investment check matches Summary B30.
- [x] Try editing a line by hand (log §16): in the dev copy, Budget, click a line, change Normal, blank out Frugal and put 0 in Emergency, then Save · done 2026-12-20
    Right looks like: the row shows the new Normal, "same" under Frugal and "paused" under Emergency; the Per month row and This month's figures change to match; Cancel or Escape on another line changes nothing. Put the line back as it was afterwards (or keep the change if you meant it).
- [x] Try adding and removing a line by hand (log §16): in the dev copy, Budget › Home costs › Add a line, then open it again and Remove line, Remove · done 2026-12-20
    Right looks like: the new line appears with its amounts and its totals added in; after removing (it asks once more first), it's gone and the totals are back; budget.json in Notepad lists its id under "removed".
- [x] Try the period switch and the Periods card by hand (log §16): in the dev copy, Budget, press Week, Fortnight, Month, Year, then scroll to Periods · done 2026-12-20
    Right looks like: each card's totals row changes its name ("Per week"…) and figure; the Periods card shows your tracking plan's figures as on the workbook's Periods sheet.
- [x] Try the tracking plan and the plan figures by hand (log §16): in the dev copy, Settings › Plans and money order, choose another plan, then change Cash buffer and press Tab · done 2026-12-20
    Right looks like: This month outlines the plan you chose; the cash buffer's change shows in Where the rest goes. Put both back as they were in the workbook afterwards.
- [x] Build step 6: transactions, typing in and the ING import (07-build-plan.md) · done 2026-12-20
    Built, tested on made-up exports, looked at in light and dark and in the real window, reviewed (log §17, D56–D60).
- [x] Try the ING import by hand (log §17): run `npm run dev` (restart it if it was already running), Settings › Plans and money order › Tracking starts, set a date your export covers (e.g. 1 Nov 2026) and press Tab; then Tracking › Import ING CSV and choose C:\Users\RILEY\Downloads\Transactions.csv (or a newer export) · done 2026-12-21
    Right looks like: the preview offers Add ING Orange Everyday; after pressing it, the three counts add up to the file's rows (to add from your date on, 0 already imported, the rest before tracking starts); the latest 5 match online banking. A note about balances not following on may show (your 2021–2026 export has a few such places); worth comparing with online banking. After Add, Tracking shows the newest month, and its rows, amounts and money in and out match online banking for that month.
- [x] Try importing the same export again by hand (log §17): Tracking › Import ING CSV, the same file; then, if you have one, a newer export that overlaps it · done 2026-12-21
    Right looks like: the same file shows 0 to add and every row from your date "already imported", and the button says Nothing new to add; an overlapping newer export adds only the rows after the first one's last.
- [x] Try typing in, sorting and undo by hand (log §17): in the dev copy, Tracking › Add a transaction (a cash purchase, choosing a budget line), then open it, change the amount, Save, and Remove it; open an imported row and set What it is to Pay; then Undo this import, and import the file again · done 2026-12-21
    Right looks like: the typed one shows in its month with the line's name as its chip, changes, and goes after the second ask. The imported row's date, description and amount can't be changed, only What it is. Undo asks first, then takes out exactly that import's rows; importing again brings them back (unsorted).
- [x] Try Tracking starts by hand (log §17): set it back to 1 Jan 2027 in Settings and look at Tracking · done 2026-12-21
    Right looks like: Settings says how many transactions before 1 Jan 2027 are kept but not shown; Tracking shows nothing before January 2027 (until 2027 it says tracking starts then). The rows are still in transactions-2026.json in Documents\RJPACC (dev copy). Leave it at 1 Jan 2027 afterwards, as D28 has it.
- [x] Try adding a partner by hand (log §16): in the dev copy, Settings › People › Add a partner, any name; look at This month and Budget; then Remove them · done 2026-12-20
    Right looks like: a Household / Riley / partner switch appears beside the title on This month and Budget; Riley's view shows your lines (all Shared) and pay, with "pay less spending" and no money order; after Remove (it asks first), the switch goes.
- [x] Build step 7: sorting rules (07-build-plan.md) · done 2026-12-21
    Built, tested on made-up exports, looked at in light and dark, reviewed (log §18, D61–D65).
- [ ] Try the "New rule?" card by hand (log §18): run `npm run dev` (restart it if it was already running), open Tracking on a month of your imported transactions; on the card choose what the words are sorted as and press Make the rule; for a merchant you don't want a rule for, press Skip · @waiting
    Right looks like: the card offers the merchant of the newest Not sorted row (e.g. COLES, not COLES 0742 MARRICKVILLE), with how many more it would sort; after Make the rule, "Made the rule … : N sorted." shows under the card, those rows show the line's chip, and the card moves on to the next merchant. Skip moves on without a rule, and that merchant isn't offered again until RJPACC closes. Where a word offered is too short or too long, changing it in the box changes the count.
- [ ] Try making a rule from a transaction's dialog by hand (log §18): in the dev copy, open a Not sorted row, choose what it is, tick "Also make a rule", and Save; then open the same row again · @waiting
    Right looks like: the tick box only shows once you choose something other than Not sorted; ticked, it shows the words and "It sorts this one and N more not sorted yet."; after Save, that row and the others matching are sorted, and reopening it says "Sorted by the rule …". Unticked, only that row is sorted.
- [ ] Try the rules on the next import by hand (log §18): in the dev copy, Tracking › Undo this import, then Import ING CSV with the same export (or import a newer export that overlaps it) · @waiting
    Right looks like: the preview's "to add" tile says how many your rules will sort and how many fees and rebates are paired; the latest 5 rows show their chips as they'll be; after Add, the rows your rules match arrive sorted, with no Make the rule needed.
- [ ] Try the fees and rebates by hand (log §18): in the dev copy, search Tracking for International Transaction Fee · @waiting
    Right looks like: a fee that ING rebated shows "Fee, rebated" and its rebate "Rebate" (both grey, not counted as spending); a fee with no rebate (your export has about 11 over six years) shows Not sorted. Opening a paired one says "Paired with its rebate".
- [ ] Try changing and deleting a rule by hand (log §18): in the dev copy, Settings › Sorting rules, click a rule, choose another line and Save; then click it again, Delete rule, Delete · @waiting
    Right looks like: each rule shows how many it sorts; after changing the line, those rows on Tracking show the new line's chip; Delete rule says how many go back to Not sorted, and afterwards they do (unless another rule matches them). Rows you sorted by hand stay as you sorted them throughout. Make the rule again afterwards if you meant to keep it.
- [x] Build step 8: budget vs actual (07-build-plan.md) · done 2026-12-21
    Built, tested against the made-up workbook's Actuals sheet, looked at in light and dark, reviewed (log §19, D66–D69).
- [ ] Try budget vs actual by hand (log §19): run `npm run dev` (restart it if it was already running), open Tracking on a month of your real transactions that's sorted, and scroll to Budget vs actual · @waiting
    Right looks like: "Against the" your tracking plan; Pay's plan is your take-home pay; each line's plan is its monthly figure on Budget (or, for a quarterly or annual bill with a first due month, the whole bill in its due months and 0 otherwise); each Actual is the sum of that month's transactions with that line's chip (refunds taken off). Work out two lines by hand from Tracking's rows and compare. Transfers, fees and rebates don't count anywhere; anything Not sorted shows as Not sorted.
- [ ] Try marking a month complete by hand (log §19): in the dev copy, on that month press Mark … complete; then in Budget change one line's amount, come back, and press Year to date · @waiting
    Right looks like: if some of the month is Not sorted, it asks first. Once complete, the card says "Complete · against the … plan as it was then", and that month's plan doesn't change when you change the line (a month not marked complete does). Year to date shows the complete months, their totals and Left before transfers month by month. Mark not complete asks first, then the month follows the budget again. Put the line back afterwards.
- [ ] Try a bill planned when it's due by hand (log §19): in the dev copy, Budget, open a quarterly or annual line, set its first due month, Save; then look at budget vs actual for that month and the next · @waiting
    Right looks like: the whole bill is planned in its due month (and every three months for a quarterly one), and 0 in the months between, where it's left out of the card if nothing was spent.
- [ ] Try Mortgage as what a transaction is by hand (log §19): in the dev copy, open a transaction (or Add a transaction), choose What it is › Mortgage; optionally tick Also make a rule · @waiting
    Right looks like: Mortgage is under "Not a budget line"; the row's chip says Mortgage, and budget vs actual's Mortgage row counts it against the planned repayment. Before settlement there may be nothing real to sort as Mortgage: then just check it's offered, and change the row back.
- [x] Build step 9: the bills calendar (07-build-plan.md) · done 2026-12-21
    Built, tested against the made-up workbooks' Bills sheet, looked at in light and dark, reviewed (log §20, D70–D72).
- [ ] Try the bills calendar by hand (log §20): run `npm run dev` (restart it if it was already running), open Bills, and set the first due month of each of your real quarterly and annual bills (Choose its month, or click a bill's row) · @waiting
    Right looks like: each bill falls in the months you expect (a quarterly one every three months from its first); "When each bill falls" lists them all with their year; the month totals on the chart (click a month to list its bills, or Show as a table) add up to the Scheduled total; anything still without a month is in Not scheduled yet, and nowhere in the months.
- [ ] Compare the bills calendar with the spreadsheet by hand (log §20): set the same first due months on the Bills sheet of your workbook (column C), in Excel · @waiting
    Right looks like: each month's total on RJPACC's chart (or its table) is the sheet's "Due each month" (row 46) for that month, and Not scheduled yet's figure is the sheet's "Annual value still unscheduled" (D47), with the same tracking plan on both.
- [ ] Try "Due this month and next" by hand (log §20): in the dev copy, Settings › Dev copy › Pretend today is, set a date in a month with bills due, then one in December; look at Bills each time · @waiting
    Right looks like: the list shows the bills due in that month, then the next month's, each with its month; in December, December's then January's. "this month" under the chart moves with it. Clear the pretend date afterwards.
- [x] Build step 10: the emergency reserve and money order screens (07-build-plan.md) · done 2026-12-21
    Built, tested against the made-up workbook's Actuals sheet, looked at in light and dark, reviewed (log §21, D73–D76).
- [ ] Try the Money order page by hand (log §21): run `npm run dev` (restart it if it was already running), open Money order, and put the workbook's Summary and Reserve sheets beside it · @waiting
    Right looks like: "Shown for the" your tracking plan; the investment check's chip and marked step are Summary B30's; This month, step by step is that plan's column of Summary (row 10 left before transfers, 11 buffer, 13 reserve, 15 ETFs, 16 extra repayment, 17 cash left), with "waits" before Ready and "never" on the Emergency plan; the reserve card's balance, target and months covered are Reserve B8, B10 and B12, and Full in is row 16; the ledger's balance column is Reserve column D.
- [ ] Check the imported ledger's dates by hand (log §21): in the dev copy, look at Money order's Reserve ledger beside the workbook's Reserve rows 21 to 32 · @waiting
    Right looks like: one row per ledger row with an amount, each dated as its "Date or period" (a month shows as "Jan 2027", a date as "15 Jan 2027"); a row that was neither shows at your tracking start's month with its words under What. Your earlier import said 0 reserve entries; if so the ledger shows only the opening balance, and there's nothing to compare.
- [ ] Try adding a reserve entry by hand (log §21): in the dev copy, Money order › Add an entry, a top-up dated today, then open it and Delete entry · @waiting
    Right looks like: the balance, months covered and Full in move on the page and on This month, and the new row is at the top of the ledger with the balance after it; a date after today is refused with a message; A whole month dates it as a month; after Delete entry (it asks first) everything is as before. If the top-up reaches the target, the investment check turns Ready and ETFs and the extra repayment start in This month, step by step.
- [ ] Try ETF contribution and Extra repayment by hand (log §21): in the dev copy, open the transfer that pays your ETFs (or an extra loan repayment, if any) and choose What it is › ETF contribution; if a rule sorts those transfers as Not spending, change it in Settings › Sorting rules · @waiting
    Right looks like: the row's chip says ETF contribution; Tracking's budget vs actual for that month shows ETF contribution under Left before transfers and Cash left after transfers less it, and it's no longer counted anywhere as spending. A transfer into the emergency reserve stays Not spending: put it in the reserve's ledger instead.
- [ ] Confirm a month's planned transfers by hand (log §21, D76): in budget vs actual, look at a month where you've put the month's top-up in the ledger · @waiting
    Right looks like: Emergency reserve top-up's plan is what the money order said at the start of that month, so a top-up made as planned reads "on plan" (the workbook would drop the plan once the top-up is typed in). If you'd rather have the workbook's way, say so.
- [x] Build step 11: the purchase and the settlement switch (07-build-plan.md) · done 2026-12-21
    Built, tested against the made-up workbook's Purchase sheet, looked at in light and dark, reviewed (log §22, D77–D80).
- [ ] Try the Purchase page by hand (log §22): run `npm run dev` (restart it if it was already running), open Purchase, and put the workbook's Purchase sheet beside it · @waiting
    Right looks like: each box holds the sheet's blue cell (the rate as a percentage, 5.89 for 5.89%); Mortgage required, LVR, Monthly repayment, Limit remaining, Total costs, Total available, Deposit applied, Cash after settlement and Funding gap match B6 to B28 to the cent, and the chip is B29's status. Change the approved limit and press Tab: the check says Shortfall and by how much; blank a box: Check inputs, naming it. Put the figures back as they were afterwards.
- [ ] Try the settlement switch by hand (log §22): in the dev copy, Purchase › Settlement has happened, enter pretend figures (any date up to today, a loan, the cash kept, a rate), and Save · @waiting
    Right looks like: the dialog starts from the estimates, and the repayment changes as you change the loan or rate until you type over it. After Save, Money order opens: the investment check's first step reads "Settled · Done: settled on …", the reserve's opening balance is the cash you typed, and Purchase has left the side menu. This month's Mortgage is the repayment you typed.
- [ ] Try showing the page again and undoing settlement by hand (log §22): in the dev copy, Settings › Data and backups: Show it, then Purchase; back to Settings, Change, alter the repayment and Save; then Settlement hasn't happened, Take it away · @waiting
    Right looks like: Show it brings Purchase back to the menu, with a warm note at the top saying RJPACC counts with the settlement's figures; Hide it takes it away again. Change opens the dialog on what you recorded. Settlement hasn't happened asks first; afterwards the row says "Not yet", Purchase is back in the menu and Money order is as it was before you settled. Leave it not settled until settlement really happens.
- [x] Answer Q22 (04-open-questions.md): plan 0 for the mortgage in months before settlement? · done 2026-12-21
    Yes (D82, log §23); built in step 11's fix round.
- [x] Confirm D82 for months already complete (log §23): months marked complete before settlement also plan no mortgage once settlement is recorded · done 2026-12-21
    Yes (log §24).
- [x] Answer Q24 (04-open-questions.md): the reserve top-up and ETFs in months before settlement · done 2026-12-21
    No transfers before settlement (D83, log §24).
- [x] Build step 12: the loan schedule and redraw (07-build-plan.md) · done 2026-12-22
    Built, tested against the made-up workbooks' Schedule and Redraw sheets, looked at in light and dark, reviewed (log §25, D84–D87).
- [ ] Look over the remade Ready workbook (log §25, D86): open `tests\fixtures\made-up-budget-ready.xlsx` in Excel, Redraw sheet · @waiting
    Right looks like: B5 (current loan override) 448,213.37, B9 (required payment override) 3,015 and B15 (term override) 276, all made up; nothing else of yours anywhere, as when you checked both in step 1. Close it without saving (saving in Excel writes your name into it).
- [ ] Try bringing in the Redraw sheet by hand (log §25): run `npm run dev` (restart it if it was already running), open Loan and what-ifs, and on "Bring in the Redraw sheet's figures?" press Choose the workbook and your real workbook · @waiting
    Right looks like: a preview lists the Redraw sheet's boxes as your workbook has them (blank where they're blank), then Bring them in fills the page's boxes and the card goes. (Your earlier import was before step 12, so it's offered once; No thanks would leave them blank for you to type.)
- [ ] Compare the loan what-if with the spreadsheet by hand (log §25): put the workbook's Redraw sheet beside Loan and what-ifs; type the same extra each month and the same redraw and month in both · @waiting
    Right looks like: Interest as scheduled, Interest with extras, Interest saved, Extra paid and Redraw received are Redraw B17 to B21 to the cent; "N years M months sooner" is B22's months saved; At a month you choose (the same month number as B14) shows B23 and B24. With nothing typed, the repayment card is B10 and the balance B6.
- [ ] Try the chart and the table by hand (log §25): in the dev copy, point at the loan chart, then click it and use the arrow keys; then Show as a table, By year and Every month · @waiting
    Right looks like: a line under the chart gives both balances at the month pointed at (Left and Right move a year, Up and Down a month); the solid line ends at a dot labelled "Paid off …"; the table's last balances reach 0 in the payoff year, and Every month lists each month with its interest, repayment, extra and redraw.
- [ ] Try the loan after settlement by hand, if settlement is recorded in the dev copy (log §25, D84) · @waiting
    Right looks like: the title line says "settled …"; the repayment card says "the bank's" with the repayment you recorded; Loan balance says "after N repayments, as scheduled", counting each from the settlement's day of the month; Redraw in and Look at are months to pick, the first repayment being the month after settlement. Typing A later balance shows "as at" for its month, and Months left's hint then says what's left of the term.
- [x] Answer Q25 (04-open-questions.md): budget vs actual's first planned repayment in the settlement's month or the month after? · done 2026-12-22
    The month after settlement, no extra repayment in the settlement's month either (D88, log §26).
- [ ] Try the settlement's month in budget vs actual by hand (log §26), if settlement is recorded in the dev copy: open Tracking on the settlement's month, then the month after · @waiting
    Right looks like: in the settlement's month, Mortgage and Extra repayment plan 0 (if Extra repayment shows at all), the reserve top-up and ETFs plan what Money order says, and Cash left after transfers plans more by the repayment; the month after plans the repayment. Months before the settlement's plan no mortgage and no transfers, as before.
- [x] Build step 13: interest rates and strata levies (07-build-plan.md) · done 2026-12-22
    Built, tested against the made-up workbooks' Rates and Levies sheets, looked at in light and dark, reviewed (log §27, D89–D93).
- [ ] Try bringing in the Rates and Levies sheets by hand (log §27): run `npm run dev` (restart it if it was already running), open Loan and what-ifs, and on "Bring in the Rates and Levies sheets' figures?" press Choose the workbook and your real workbook · @waiting
    Right looks like: a preview lists the rate changes, cash kept amounts, the levy's boxes and "Saving for levies on" with your workbook's levy fund line; Bring them in fills the three cards below Starting point, and the card goes. First instalment due is the workbook's months until due counted from this month.
- [ ] Compare the rate and levy tables with the spreadsheet by hand (log §27): put the workbook's Rates and Levies sheets beside Loan and what-ifs · @waiting
    Right looks like: before settlement, every New rate, Repayment and Normal, Frugal and Emergency figure in "If the rate changes" and "If we kept different cash at settlement" is the Rates sheet's to the cent; in "A special levy", Saved each month is Levies B7, Saved by then B8 (if the months until due match), and each row's Not covered, Each month and plan figures are B to F. Shaded cells are below your cash buffer, red ones short.
- [ ] Try your own rate rise and levy by hand (log §27): type +1 and +2 into "If the rate changes", and your own levy, due month and instalments into "A special levy" · @waiting
    Right looks like: each change is saved when you leave the box and the row's figures follow; "No change" stays today's budget. If settlement is recorded in the dev copy, the card says it's worked on what's owed today over the months left, and the cash-kept card has gone (Settings › Show it brings it back). Next month, Months of saving before it's due is one fewer.
- [x] Build step 14: net worth (07-build-plan.md) · done 2026-12-22
    Built, tested against the made-up workbooks' NetWorth sheet, looked at in light and dark, reviewed (log §28, D94–D99).
- [ ] Try bringing in the NetWorth sheet by hand (log §28): run `npm run dev` (restart it if it was already running), open Net worth, and on "Bring in the NetWorth sheet?" press Choose the workbook and your real workbook · @waiting
    Right looks like: the preview says how many month-ends (none, if your NetWorth sheet is still empty) and the ETFs, super and other debts at settlement as the workbook has them (ETFs are Investing's Opening ETF value); Bring them in fills the Settlement row, and the card goes. "No thanks" also makes it go for good.
- [ ] Enter a month's balances by hand (log §28): in the dev copy's Net worth, press Add a month-end for last month and type your real balances over the suggested ones · @waiting
    Right looks like: the month is the one after your newest row (last month, with none yet); each box starts from the row before (the Settlement row for the first), and once settlement is recorded the loan starts at the schedule's balance for that month's end, to the cent. Equity and net worth under the boxes follow as you type. After Add, the headline shows that month's net worth and equity, the chart has its point, and the table its row at the top (under the Settlement row, while it's still estimated).
- [ ] Try a blank balance and the chart by hand (log §28): open a month-end, clear Other debts and Save; then point at the chart, or click it and press the arrow keys · @waiting
    Right looks like: the row shows "—" for Other debts and Net worth, says "Other debts blank" under its month, and the chart and headline skip it (0 is a balance and counts; a blank isn't). Pointing at a point shows its month's net worth and equity under the chart and shades its row in the table.
- [x] Build step 15: ETF projections (07-build-plan.md) · done 2026-12-22
    Built, tested against the made-up workbooks' Investing sheet and the Schedule's columns L to P, looked at in light and dark, reviewed (log §29, D100–D103).
- [ ] Try bringing in the Investing sheet by hand (log §29): run `npm run dev` (restart it if it was already running), open Investing, and on "Bring in the Investing sheet?" press Choose the workbook and your real workbook · @waiting
    Right looks like: the preview shows your workbook's Net annual return (as a percentage) and Monthly contribution; Bring them in fills Each month and Return after tax and fees, and the card goes. "No thanks" also makes it go for good, leaving both blank for you to type.
- [ ] Compare Investing with the spreadsheet by hand (log §29), before settlement: put the workbook's Investing sheet beside RJPACC's Investing page · @waiting
    Right looks like: "ETFs to start from" is Investing B5; in "$X a month into ETFs", Paid in, Worth, Growth, Plan now and Once funded are B13 to F16 (Deposits, Portfolio, Growth, At plan now, Once funded) to the dollar; in "ETFs first or loan first?", each ETFs first figure is B less C, each Loan first figure D less E, and the Ahead column's amount is F (positive is ETFs first). Show the detail shows B, C, D and E themselves. The banner says Not yet while Money order's investment check isn't Ready.
- [ ] Try your own return and monthly amount by hand (log §29): type a return a little above, then a little below, your loan's rate, and a monthly amount you'd really put in · @waiting
    Right looks like: each is saved when you leave the box and both tables follow; as the return passes the loan's rate, Ahead swings from Loan first to ETFs first (the 30-year row most clearly). A return over 100% or an amount below 0 is refused with a message. If settlement is recorded in the dev copy, the page says it's counted from today, each row has its month, and ETFs to start from is your newest month-end's ETFs on Net worth.
- [x] Build step 15b: superannuation (07-build-plan.md) · done 2026-12-22
    Built after its own discovery (Q23), tested by hand-worked figures and against Excel's FV, looked at in light and dark, reviewed (log §30, D104–D110).
- [ ] Enter a super statement for each person by hand (log §30): run `npm run dev` (restart it if it was already running), open Super, press Add a balance and type the balance and date from your fund's latest statement or app (and the partner's, if you've added one) · @waiting
    Right looks like: the balance shows in "Riley's balances", newest first with the change since the one before, and as Newest balance at the top; clicking the row opens it to change or delete. A date after today, or a second balance on the same day, is refused with a message by its box.
- [ ] Check a projection against your fund's own calculator by hand (log §30): on Super, fill in your month of birth, salary before tax, employer's rate, any salary sacrifice, fees and insurance, the return after fees and tax, and salary growth; then put the same figures into your fund's online retirement calculator (or Moneysmart's superannuation calculator), with its own return and fees set to match as near as it allows · @waiting
    Right looks like: the headline's balance at your retirement age, in today's dollars, is close to the calculator's. A small gap is expected: calculators differ in when contributions go in, when the salary rises, how fees and insurance are taken, and the inflation they use (RJPACC's is the Today's dollars card, 2.5% to start). Note the two figures and the gap in the chat; a big gap is a fix round. "Show year by year" lists each birthday, if you want to compare a year.
- [ ] Try Net worth's Add a month-end with super by hand (log §30): after entering a super balance dated after your newest month-end, open Net worth and press Add a month-end · @waiting
    Right looks like: Super starts at the people's balances added up (each one's newest by that month's end), and a line under the boxes says whose and from when. With two people, it does this only once both have a balance by then; with a balance older than the row before, Super starts from the row before as the other boxes do. Typing over it makes the line go.
- [x] Build step 16: the installer and release 1.0.0 (07-build-plan.md) · done 2026-12-22
    Built, the installer checked (size, version) and the screens checked in the real window under its content security policy, reviewed (log §31, D111–D113).
- [ ] Install RJPACC 1.0.0 by hand (log §31): run `C:\RJP_Development\DEV_RJPACC\RJPACC\src-tauri\target\release\bundle\nsis\RJPACC_1.0.0_x64-setup.exe`; if Windows says it protected your PC, click More info, then Run anyway · @waiting
    Right looks like: it installs without asking for an administrator, RJPACC (blue icon) is in the Start menu, and it opens empty, with This month saying to start from Settings' Import workbook. Settings › Data and backups shows the folder `C:\Users\RILEY\Documents\RJPACC` (not the dev copy's) and ends with "RJPACC 1.0.0", without "(dev copy)".
- [ ] Bring your real budget into RJPACC 1.0.0 by hand (log §31): in the installed RJPACC, Settings › Import workbook with your workbook; then Tracking › Import ING CSV with each export; then the sorting rules, the settlement (if it's happened), the month-ends and super, as in the dev copy · @waiting
    Right looks like: the import's preview says Matches the workbook; This month shows the same plans as the dev copy did after its import; the exports' rows are in Tracking, with nothing counted twice; the "New rule?" card offers rules as before. `Documents\RJPACC` now has `budget.json` and a `transactions-<year>.json` for each year.
- [ ] Try both RJPACCs at once by hand (log §31): with the installed RJPACC open, run `npm run dev` in a VS Code terminal in the RJPACC folder · @waiting
    Right looks like: two windows, "RJPACC" (blue icon) and "RJPACC (dev copy)" (orange), side by side on the taskbar; a change in one doesn't appear in the other; each Settings shows its own folder.
- [ ] Make the first USB backup of RJPACC 1.0.0 by hand (log §31): in the installed RJPACC, Settings › Open folder, copy the whole `RJPACC` folder to your USB drive, then press I've backed it up · @waiting
    Right looks like: Last backup says today; the warm reminder doesn't show for 30 days (or your Remind me after setting). The copy on the USB has the same files as `Documents\RJPACC`.
- [ ] Run RJPACC beside the spreadsheet by hand (log §31, D14): for a month or so, put each month's figures in both, and compare This month, Tracking and Net worth with the workbook · @waiting
    Right looks like: the same figures as the workbook. Anything different, missing or awkward goes in the chat, and becomes a fix round released as 1.0.1; once you're satisfied, the spreadsheet can stop.
- [ ] Try the boxes from the left by hand (log §32): run `npm run dev` (restart it if it was already running), open Purchase, then Loan and what-ifs, Budget's dialogs and Tracking · @waiting
    Right looks like: every box's figure starts at the left, as the words in the other boxes do; Purchase's button reads "Settlement has happened", Settings' "Import workbook", and the New rule? card's drop-down "Choose", none with "…". In Loan and what-ifs' tables the typed boxes now read from the left beside figures on the right; say if you'd rather those few stay on the right.
- [ ] Check the second scroll bar is gone by hand (log §33): run `npm run dev` (restart it if it was already running), open Budget, then Loan and what-ifs, and scroll each to the bottom; then make the window narrow and tall, and maximise it · @waiting
    Right looks like: one scroll bar only, the page's own, beside the page; the side menu and the window's edges stay put.
- [x] Build step 17: the offset account (07-build-plan.md) · done 2026-12-22
    Built, the maths matched to the schedule with no offset and worked by hand with one, looked at in light and dark, reviewed (log §34, D115–D120).
- [ ] Try the offset switch by hand (log §34): run `npm run dev` (restart it if it was already running), open Settings › Plans and money order, choose Offset account, then open Loan and what-ifs; then choose Redraw again · @waiting
    Right looks like: with Offset, the page has "The offset account" and "What if I add to the offset?", and no "What if I pay extra?" or "Redraw available now"; Money order's reserve card says it's kept in the offset. With Redraw, it's as before, your redraw figures still there.
- [ ] Try the offset before settlement by hand (log §34): with Offset chosen, look at The offset account, then type an amount you might really add each month in "What if I add to the offset?" · @waiting
    Right looks like: Offset at settlement is the cash the purchase keeps, marked planned; Saves in interest is about that amount × the rate ÷ 12. With an amount typed, Paid off comes sooner and the interest saved grows; the chart's blue line falls faster than the dashed one. Note anything that reads oddly.
- [ ] Check the offset against the bank by hand (log §34), once the loan settles: record the settlement, then each month add the offset's balance from Macquarie's app (Loan and what-ifs › Add a balance); after a statement, compare its interest for a month with RJPACC's (Show as a table › Every month, the Interest column) · @waiting
    Right looks like: close to the statement, not exact: the bank works it out daily on each day's balance, RJPACC monthly on the balance at the month's start. A gap of more than a few dollars a month is worth telling Claude.
- [ ] Install RJPACC 1.1.0 by hand (log §35): close RJPACC, then run `C:\RJP_Development\DEV_RJPACC\RJPACC\src-tauri\target\release\bundle\nsis\RJPACC_1.1.0_x64-setup.exe` (More info, then Run anyway, if Windows asks) · @waiting
    Right looks like: it installs over 1.0.0 without asking for an administrator; RJPACC opens with your figures as they were; Settings › Data and backups ends with "RJPACC 1.1.0"; Settings › Plans and money order has "The loan has: Redraw | Offset account"; boxes read from the left and there's no second scroll bar.
- [x] Build step 18: ING exports from a folder (07-build-plan.md) · done 2026-12-22
    Built, tested in Rust and on screen, the whole round tried in the real window with made-up exports, reviewed (log §36, D121–D126).
- [ ] Import an ING export from the folder by hand (log §36), once 1.2.0 is installed: download an export from ING into `C:\RJP_Documents\ING exports` (the explainer "The ING exports folder" shows how to point the browser there), then switch back to RJPACC · @waiting
    Right looks like: a blue card at the top, "New ING export" with the file's name; Import opens the usual preview on Tracking; after Add, the file is in `ING exports\Imported` and the card is gone. RJPACC made `C:\RJP_Documents\ING exports` by itself, and Settings › Data and backups shows it.
- [ ] Try a repeated export by hand (log §36): download the same export again into the folder and switch back to RJPACC · @waiting
    Right looks like: the preview says everything is in RJPACC already, with Move to Imported in place of Add; pressing it clears the file from the folder (the second copy is `<name> (2).csv` in Imported).
- [ ] Install RJPACC 1.2.0 by hand (log §37): close RJPACC, then run `C:\RJP_Development\DEV_RJPACC\RJPACC\src-tauri\target\release\bundle\nsis\RJPACC_1.2.0_x64-setup.exe` (More info, then Run anyway, if Windows asks) · @waiting
    Right looks like: it installs over 1.1.0; RJPACC opens with your figures as they were; Settings › Data and backups ends with "RJPACC 1.2.0" and shows the ING exports folder `C:\RJP_Documents\ING exports`, which now exists in File Explorer with an Imported folder inside.
