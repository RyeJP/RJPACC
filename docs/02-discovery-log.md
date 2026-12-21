# RJPACC discovery log

Dated sections, newest last. Riley's words are quoted exactly; decisions are numbered **D1.**, **D2.**… Look a decision up in `02-decisions-index.md` first.

## §1: Kickoff, where it lives, and the first answers (2026-12-18)

Riley's request: "I want to develop an accounting app using this budget spreadsheet: "C:\Users\RILEY\Downloads\Homeowner_Budget_Complete.xlsx". I want it to be very user friendly so that I can track and plan my budgeting. Can you come up with a plan on how to create this?"

Claude read all 15 sheets of the workbook (from a copy in its temporary folder; the workbook isn't in the repo) and mapped how they work: `06-spreadsheet-map.md`. Claude then gave a first outline (calculation engine first, then budget screens, tracking, planning tools, import, packaging) and asked the first batch.

### Where it lives

The folder was first made as `C:\FJA_Development\DEV_RJPACC\RJPACC`, but this is a personal project, and the FJA rules keep that folder for FJA tools named `FJA` plus three letters. Claude offered (a) an exception there, or (b) a workspace of its own, as Oathware Studio has. Riley: "Option b makes the most sense, I just don't want to lose any buildup of skills and planning that we've set up in FJA_Development." On the folder `C:\RJP_Development\DEV_RJPACC\RJPACC`: "That sounds good."

**D1. RJPACC lives in its own workspace, `C:\RJP_Development\DEV_RJPACC\RJPACC`, with shared notes in `C:\RJP_Development\RJP_DOCS`, not under `C:\FJA_Development`.**

Claude checked what was tied to the FJA folder: the FJA rules file loads only under `C:\FJA_Development`; the commit check and session-start hooks acted only there; the `fja-*` skills are available everywhere but name FJA paths; the shared tools take a folder argument and work anywhere. Claude proposed: (2) move Riley's everywhere preferences and the laptop's traps to a user-level rules file, (3) a workspace `CLAUDE.md` that reuses the FJA way of working and skills with RJP paths, (4) extend the hooks to the new folder. Riley: "Ok to do steps 2-4."

**D2. Keep the FJA way of working: Riley's preferences and the laptop's traps move to `C:\Users\RILEY\.claude\CLAUDE.md` (read in every folder); `C:\RJP_Development\CLAUDE.md` reuses the FJA process and the `fja-*` skills with RJP paths; the commit-check and session-start hooks cover `C:\RJP_Development` too.**

Done the same day: the user-level file written and the FJA `CLAUDE.md` trimmed to point at it; the hooks extended, with tests, in `FJA_DOCS` (commit `9e1e368`). In this workspace the commit check also asks before any new bank-style file (`.csv`, `.ofx`, `.qif`) outside `tests\`.

On GitHub, a private repo under the personal account: "Yes"

**D3. The repo is private, `RyeJP/RJPACC`, pushed as RyeJP (the repo address includes the username), never as the FJA account.**

### Platform

Riley: "I would like both, but start with PC."

**D4. PC first; a phone version later. The PC version is built so a phone version can follow.** How the phone and PC would share data is an open question (Q5).

### Getting actual spending in

Options were (a) type each purchase, (b) import the bank's CSV export, (c) monthly totals as the Actuals sheet does now. Riley: "a and b options." Bank: "ING."

**D5. Actual spending comes in two ways: typed in purchase by purchase, and imported from ING's CSV exports. Not monthly totals.**

### The home purchase

Settlement hasn't happened. Riley: "Settlement has not happened yet, but keep it as a tool for now. Give an option to say settlement has happened so it can be removed/hidden."

**D6. The Purchase tool stays, with a "settlement has happened" switch that hides it once Riley sets it.** What the switch does to the figures that read from Purchase (the loan, the opening reserve) is an open question (Q7).

### What comes first

Claude offered the parts in this order, top first: the monthly budget with its three plans; tracking actual spending and bills; the reserve → ETF → extra repayment order; the loan, redraw, rates and levy what-ifs; net worth; ETF projections. Riley: "Yes, seems like a good order if you agree."

Claude agrees: everything else reads from the budget, so it comes first; tracking is what Riley will use every week; the reserve → ETF → extra repayment order needs both of those; the what-ifs, net worth and ETF projections each stand alone and can follow in any order.

**D7. The first version is built in this order: (1) the monthly budget with its three plans (Normal, Frugal, Emergency); (2) tracking actual spending and bills; (3) the reserve → ETF → extra repayment order; (4) the loan, redraw, rates and levy what-ifs; (5) net worth; (6) ETF projections.**

**Superseded status (2026-12-18):** Discovery §1 done: D1–D7 logged, workspace and repo skeleton set up. Waiting on Riley to create the empty private GitHub repo `RyeJP/RJPACC` (then Claude pushes), to reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`, and to answer the second batch (`04-open-questions.md` Q1–Q5).

## §2: Kind of app, data, matching the spreadsheet, the ING import (2026-12-18)

Batch 2 (Q1–Q5 in `04-open-questions.md`).

### Kind of app (Q1)

Options were (a) an installed app with a window of its own, like FJAMNG, or (b) a page in the browser run by a small program on the PC. Claude leaned to (a), built with web technology like Riley's other apps, since its screens are web pages inside a window and can later become the phone version. Riley: "a"

**D8. RJPACC is an installed PC app with a window of its own, built with web technology (its screens are web pages inside the window), so the same screens can later make the phone version (D4).**

Claude checked the Tauri docs (Context7): Tauri 2, which FJAMNG uses with React and Vite, also builds Android and iOS apps from the same project (`tauri android init`, `tauri ios init`). Claude proposes the same stack as FJAMNG; Riley to confirm (Q12).

### Where the data lives (Q2)

Riley: "On the PC, I will back up onto a USB myself."

**D9. The data lives on the PC only (no cloud). Riley backs it up to a USB drive by hand, so the app keeps all its data in one place that's easy to find and copy.** Whether the app should help (a "back up now" button, a reminder) is Q13.

### Matching the spreadsheet (Q3)

Claude recommended the app reproduce the workbook's numbers exactly, proven by tests on a made-up copy, and import the current workbook once so nothing is retyped. Riley: "Yes"

**D10. The app's maths reproduces the workbook's numbers exactly; tests prove it against a made-up copy of the workbook (never Riley's real one). The app imports Riley's current workbook once (costs, plans, settings, purchase figures), so nothing is retyped.**

### Sorting imported transactions (Q4)

Riley, on sorting imported ING transactions into the spreadsheet's cost list by rules Riley confirms (e.g. "WOOLWORTHS" → Groceries, remembered for next time): "Yes". On which ING accounts: "Orange everyday, though could change in future"

**D11. Imported transactions are sorted into the budget's cost lines by rules Riley confirms; a confirmed rule is remembered and applied to later imports.**

**D12. The first account imported is ING Orange Everyday. Accounts may change later, so the app doesn't assume a single account: each imported transaction records which account it came from.**

### Phone and PC sharing data (Q5)

Claude suggested deciding later, but keeping the data in a form that makes syncing easy. Riley: "As you said."

**D13. How the phone and PC share data is decided once the PC version works. Until then the data is kept in a form that makes syncing easy later.**

**Superseded status (2026-12-18):** Discovery §2 done: D8–D13 logged (installed app, data on the PC with USB backups, the workbook's numbers matched and imported once, ING Orange Everyday with remembered sorting rules, phone sync later). Waiting on Riley: create the empty private GitHub repo `RyeJP/RJPACC` (then Claude pushes), reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`, and answer batch 3 (`04-open-questions.md` Q6, Q8, Q9, Q12, Q14).

## §3: The first version's scope, years, users, the stack (2026-12-18)

Batch 3 (Q6, Q8, Q9, Q12, Q14 in `04-open-questions.md`).

On what must work before Riley stops using the spreadsheet (Q6), Riley: "Everything would be good for the first version."

**D14. The first version has all six parts of D7: the budget and plans, tracking, the money order, the loan what-ifs, net worth and ETF projections. They're still built in the D7 order, one step at a time; the spreadsheet stays in use until the last is done.**

On carrying on across years, with any past year viewable (Q8), Riley: "Yes."

**D15. The app carries on from year to year, with any past year viewable; no new copy at each year end.**

On who uses it (Q9), Riley: "Just me, potentially a partner in future."

**D16. RJPACC is built for one person, Riley. A partner may use it later.** Whether anything should allow for that now (e.g. more than one income) is Q15.

On the stack (Q12), Riley: "Yes."

**D17. The stack is FJAMNG's: Tauri 2 (window and installer), React (screens), Vite (build), Vitest (tests).** Versions are chosen when the build starts, with their docs checked then (user-level rules § Tools).

On the ING CSV layout (Q14), Riley asked: "How do I get the csv version? I have a PDF". Claude looked it up. ING's online banking page says transaction history can be viewed and exported from an account in online banking; a third-party guide (a file-converter site, so unconfirmed) gives the route: in a desktop browser, open the account's transaction history, set the date range, use the export icon and pick CSV (OFX and QIF also offered), with dates as DD/MM/YYYY. Q14 stays open until Riley has an export. Sources: https://www.ing.com.au/online-banking.html and https://ledgerbridge-2ja.pages.dev/convert/ing-australia (both 2026-12-18).

**Superseded status (2026-12-18):** Discovery §3 done: D14–D17 logged (all six parts in v1, built in order; carries on across years; one user, a partner maybe later; FJAMNG's stack). Waiting on Riley: create the empty private GitHub repo `RyeJP/RJPACC` (then Claude pushes), reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`, export an Orange Everyday CSV and paste its heading line plus one made-up line (Q14), and answer batch 4 (Q7, Q10, Q13, Q15). Then discovery closes: vision, design and build plan.

## §4: Settlement, the spreadsheet's details, backups, a second person, ING's headings (2026-12-18)

Batch 4 (Q7, Q10, Q13, Q15) and Q14.

### ING's CSV (Q14)

Riley exported an Orange Everyday CSV and gave its heading line: "Headings: Date,Description,Credit,Debit,Balance". No sample transaction line yet, so two details are still open (Q14): how a debit is written (a negative number or a positive one) and the date format (a third-party guide says DD/MM/YYYY; log §3).

### Settlement (Q7)

Claude suggested that once the "settlement has happened" switch is set, the app asks for the actual loan balance and the actual cash kept, and uses those from then on instead of the purchase estimates (for the loan, the reserve's opening balance and net worth). Riley: "Correct."

**D18. Setting "settlement has happened" (D6) asks Riley for the actual loan balance and the actual cash kept at settlement; from then on the loan, the emergency reserve's opening balance and net worth use those, not the purchase estimates.**

### The spreadsheet's details (Q10)

On the reserve target including the mortgage repayment (the target is N months of Emergency-plan spending), Riley: "Yes"

**D19. The emergency reserve target stays as in the workbook: N months of the Emergency plan's total monthly spending, including the mortgage repayment.**

On the maximum price written into the purchase check's formula becoming a setting, Riley: "Yes"

**D20. The maximum purchase price is a setting Riley can change, not a fixed number in the check.**

On bills with patterns the workbook can't enter (quarterly starting after March, every two months), Riley: "No"

**D21. Bill frequencies stay as in the workbook (weekly, fortnightly, monthly, quarterly, annual; quarterly bills start in Jan, Feb or Mar); no other patterns are needed.**

On room for irregular income (overtime, a tax refund, a bonus), Riley: "Yes"

**D22. Besides regular net pay, the app has room for irregular income (overtime, tax refunds, bonuses).** How it counts in the plan is Q17.

### Backups (Q13)

Claude offered a "Back up now" button that copies the data to a folder Riley picks, a reminder after (say) 30 days without a backup, or neither. Riley: "A reminder."

**D23. The app reminds Riley to back up when it's been a while since the last backup; Riley copies the data to USB by hand (D9).** How the app knows a backup happened, and after how long it reminds, is Q16.

### A second person (Q15)

Claude asked whether the first version should already allow more than one income, or keep one net-pay figure until a partner joins. Riley: "Include additional person."

**D24. The first version allows a second person: income is entered per person (Riley, and optionally one more), not as one net-pay figure.** Whether a second person touches anything beyond income is Q18.

**Superseded status (2026-12-18):** Discovery §4 done: D18–D24 logged. Waiting on Riley: batch 5, four small follow-ups (`04-open-questions.md` Q14 rest, Q16, Q17, Q18); create the empty private GitHub repo `RyeJP/RJPACC` (then Claude pushes); reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`. Then discovery closes: vision, design and build plan.

## §5: The ING file's format, the backup reminder, irregular income, the second person (2026-12-18)

Batch 5 (Q14 rest, Q16, Q17, Q18).

### The ING CSV's format (Q14)

Riley, on the request for one made-up line: "I'm confused what you're asking. Here is the link to the CSV: "C:\Users\RILEY\Downloads\Transactions.csv"". Claude copied it to its scratchpad and read its **format only**, with a script that reported patterns (digits as 9, letters masked), never transaction values; the copy was then deleted. Nothing from it is in the repo. Findings, for the importer and its made-up test file:

- UTF-8 without a byte-order mark; LF line endings; headings `Date,Description,Credit,Debit,Balance`; always five fields.
- **Date** `DD/MM/YYYY`; rows **newest first**.
- **Credit** positive (`1234.56`), **Debit** negative (`-45.20`): exactly one of the two on every row, the other blank. No thousands separators, no `$`, always two decimals. **Balance** two decimals and can be negative.
- **Description** quoted only when it contains a comma (standard CSV quoting), so a real CSV reader is needed, not a split on commas. Card purchases read *merchant* ` - Visa Purchase - Receipt `*number*` In `*place*` Date `*day month year*` Card `*masked number*: the merchant comes first (what sorting rules match on), and the purchase date inside can differ from the row's date. There are also ING's own lines: international transaction fees and their rebates, internal transfers, salary.
- The export Riley took covers 2021 to 2026 (about 9 300 rows). How much history to import is Q19.

**Resolved, Q14:** the format above.

### The backup reminder (Q16)

Claude suggested an "I've backed it up" button that restarts the count, and a reminder after 30 days. Riley: "As you've suggested for both."

**D25. The backup reminder appears when 30 days have passed since Riley last confirmed a backup; it has an "I've backed it up" button that records the date and restarts the count.**

### Irregular income (Q17)

Riley: "Only once it's received, I cant plan for irregularity."

**D26. Irregular income is never planned in the budget; it counts only once received, in tracking (an ING credit, or typed in).**

### The second person (Q18)

Riley: "Also spending and accounts"

**D27. The second person (D24) has their own income, spending and accounts too, not just income.** How their spending sits against the budget (one household budget, or one each) is Q21.

### Housekeeping

Riley: "Repo has been created." Claude's push failed: its shell can't show the GitHub sign-in prompt, so Riley runs the first push in a VS Code terminal (git then remembers the RyeJP sign-in). Riley: "We can reopen the project in the folder once disco is done." and on the empty `C:\FJA_Development\DEV_RJPACC`: "You can delete once the switch is made at wrap up."

**Superseded status (2026-12-18):** Discovery §5 done: D25–D27 logged, Q14 resolved (ING format). Waiting on Riley: the first push of the repo (one command, in a VS Code terminal) and the last small batch (`04-open-questions.md` Q19–Q21). Then discovery closes: vision, design and build plan; at wrap-up Riley reopens VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC` and Claude deletes the empty `C:\FJA_Development\DEV_RJPACC`.

## §6: History, money that isn't spending, budgets for two (2026-12-18)

Batch 6 (Q19–Q21).

On how much ING history to import (the export covers 2021–2026; Claude suggested all of it), Riley: "Start from Jan 2027."

**D28. Tracking starts on 1 January 2027. The importer skips transactions dated before then, so an export reaching further back can still be imported whole.**

On transfers between Riley's own accounts, and international fees with their matching rebates, being shown but left out of budget vs actual, Riley: "Sure."

**D29. Money that isn't spending (transfers between the household's own accounts, and international transaction fees with their matching rebates) is shown in tracking but left out of budget vs actual.**

On the second person's spending, Claude offered (a) one household budget that both people's spending counts against, each transaction marked as whose it is, or (b) a budget each, suggesting (a). Riley: "Would having a and b make sense?" Claude's answer and proposal are in Q21, awaiting Riley.

**Superseded status (2026-12-18):** Discovery §6: D28–D29 logged. Waiting on Riley: Q21 (Claude's proposal for having both a household budget and one each), and the first push of the repo (one command in a VS Code terminal; Claude's second try also failed for want of the RyeJP sign-in). Then discovery closes: vision, design and build plan; at wrap-up Riley reopens VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC` and Claude deletes the empty `C:\FJA_Development\DEV_RJPACC`.

## §7: Both budgets; discovery closes (2026-12-18)

Claude's proposal for Q21 ("ours, mine, yours"): every budget line, account and income is marked Shared, Riley or the partner; a household view counts everything, and each person's view shows their own lines plus the shared ones; how shared costs are split is left until a partner joins. Riley: "Yes, go with both views and write the plan"

**D30. Every budget line, account and income has an owner: Shared, Riley, or the partner. The household view counts everything; each person's view shows that person's lines plus the shared ones. How shared costs are split between two people (half each, by income…) is decided when a partner joins.**

With Q21 settled, nothing in `04-open-questions.md` is open. Claude wrote `01-vision.md`, `03-design.md` and the proposed build plan, `07-build-plan.md` (steps 0–16), from D1–D30.

Three choices in the design are Claude's proposals, not yet Riley's decisions, and are flagged there for Riley to confirm with the plan: re-imported ING rows are recognised and skipped (design §4); the data lives in `Documents\RJPACC` as a few JSON files (design §6); the workbook's numbers are checked against a made-up copy that Excel itself recalculates (design §9).

**Superseded status (2026-12-18):** Discovery complete (D1–D30). Build plan proposed in `07-build-plan.md`, waiting on Riley to agree it (and the three proposals in design §4, §6 and §9). Also waiting on Riley: the first push of the repo (one command in a VS Code terminal, signing in as RyeJP). Then wrap-up: Riley reopens VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC` and Claude deletes the empty `C:\FJA_Development\DEV_RJPACC`; the next session starts step 0.

## §8: The build plan agreed (2026-12-18)

Riley: "Agreed with the build plan and proposals."

**D31. The build plan (`07-build-plan.md`, steps 0–16) is agreed, with Claude's three design proposals: re-imported ING rows already imported are recognised and skipped (design §4); the data lives in `Documents\RJPACC` as JSON files, saved safely, every record with an ID and last-changed time (design §6); the maths is tested against a made-up copy of the workbook recalculated by Excel, to within half a cent (design §9).**

Riley asked whether the push command runs in the old folder or the new one: either, since `git -C <folder>` acts on that folder whatever the terminal's in. Riley's push then failed: "remote: Invalid username or token. Password authentication is not supported for Git operations." Cause: `gh auth setup-git` (2026-11-30) makes git ask the GitHub CLI for every github.com sign-in, and the CLI is signed in only as rphillisFJA, so git fell back to a password prompt, which GitHub refuses. Fix: this repo's own config sends github.com sign-ins to Git Credential Manager (browser sign-in, remembered per username); FJA repos are unchanged. Recorded in the user-level rules § Tools and `C:\RJP_Development\CLAUDE.md`. The Oathware repos probably have the same problem.

**Superseded status (2026-12-18):** Build plan agreed (D31); nothing built yet. Next: step 0 (app skeleton), in a fresh session opened on `C:\RJP_Development\DEV_RJPACC\RJPACC`, starting with the `fja-step` plan. Waiting on Riley: the first push to GitHub (`git -C C:\RJP_Development\DEV_RJPACC\RJPACC push -u origin main` in a VS Code terminal, signing in as RyeJP). At wrap-up, Claude deletes the empty `C:\FJA_Development\DEV_RJPACC` once Riley has switched windows.

**Superseded status (2026-12-18):** Build plan agreed (D31); nothing built yet. Next: step 0 (app skeleton), in a fresh session opened on `C:\RJP_Development\DEV_RJPACC\RJPACC`, starting with the `fja-step` plan. Waiting on Riley: the first push to GitHub, now that this repo uses Git Credential Manager (run `git -C C:\RJP_Development\DEV_RJPACC\RJPACC push -u origin main` in a VS Code terminal; a browser sign-in opens: sign in as RyeJP). At wrap-up, Claude deletes the empty `C:\FJA_Development\DEV_RJPACC` once Riley has switched windows.

Riley: "It pushed, wrap up". The repo is on GitHub (`RyeJP/RJPACC`, everything pushed). The empty `C:\FJA_Development\DEV_RJPACC` couldn't be deleted at wrap-up, since this session ran inside it; it's the next session's first job (a to-do).

**Superseded status (2026-12-18):** Discovery done and the build plan agreed: D1–D31 in §1–§8; vision, design and plan in `01-vision.md`, `03-design.md`, `07-build-plan.md`; workspace `C:\RJP_Development` set up, hooks extended, repo pushed. Nothing built yet. **Waiting on Riley:** reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`. **Next:** first delete the empty `C:\FJA_Development\DEV_RJPACC` (look first that it's empty); then step 0, the app skeleton (`07-build-plan.md` § Step 0), planned in plan mode with the `fja-step` skill, effort medium.

## §9: Step 0a, the look (2026-12-18)

The session opened in `C:\RJP_Development\DEV_RJPACC\RJPACC`, so Riley's switch of VS Code windows is done. Claude looked inside `C:\FJA_Development\DEV_RJPACC` first: one empty `RJPACC` folder, no files (hidden ones included). It's deleted.

Planning step 0, Claude found discovery had never settled how the app looks (colours, fonts, light and dark), and asked whether to start plain, copy FJAMNG's look, or design one first. Riley: "Full design step with artifacts". Asked where it goes, Riley chose "Design first, then skeleton": the design step comes first, so the skeleton is built once, in the chosen look.

**D32. A design step comes before the skeleton: step 0 becomes 0a (the look, chosen from mockup boards) and 0b (the app skeleton, built in that look).**

Claude made the mockup boards as a design canvas on claude.ai, private to Riley: "RJPACC design directions", https://claude.ai/artifact/V45fhqAj8XqAAXU4dXVCXP. Three directions, each drawn twice with the same made-up content (This month, light; Tracking, dark; each board has a Dark switch under Tweaks to see the other theme):

- **A. Ledger:** an accounts book: white paper, ink-dark text, a deep green accent, serif headings (Source Serif 4) over Inter, double rules under totals.
- **B. Clear:** roomy white cards on soft grey, one blue accent, large figures (Inter Tight), chips for what each transaction is.
- **C. Workbook:** close to the spreadsheet: a dark sidebar, stone ground, gridded compact tables, a brick-red accent (Schibsted Grotesk), a strip of key figures on top.

Every board shows the nine pages in the side menu, the Household / Riley / Partner switch (hidden in the app until a partner is added, D30), the backup reminder (D25), the three plans side by side with their own colours, the cash flow and money order with the investment check, the reserve, an unsorted transaction offering a rule (D11), transfers, fees and rebates marked as not spending (D29), and budget vs actual. Every figure is made up; the This month figures add up as the workbook's Summary would. Text contrast was measured in both themes of all three: every pair passes 4.5:1. All fonts are free and can be bundled with the app, so it works offline.

Riley can mix: e.g. B's cards with C's tables. Comments left on the boards reach Claude.

**Superseded status (2026-12-18):** Step 0a's mockup boards are ready (D32); the old empty folder is deleted. **Waiting on Riley:** pick a direction on the boards, or a mix, in light and dark. **Next:** record the pick (D33) in `03-design.md` §11, then step 0b, the app skeleton in that look (`07-build-plan.md` § Step 0b), planned in plan mode, effort medium.

## §10: B picked, and drawn out for every page (2026-12-18)

Riley: "I like B. Do you wnat to try expanding on that design?"

**D33. The look is B, Clear: roomy cards on a soft grey ground, one blue accent, Inter Tight for headings and figures over Inter, in light and dark. Its named colours are in `03-design.md` §11.**

Claude drew B out on the same canvas, on a new page "B · Clear" (the canvas now opens on it; the first page, "Three directions", keeps A and C, with a note where B was). Besides This month and Tracking, there are boards for the other seven pages and the import:

- **Budget:** income per person; living and home lines with owner, how often, and the Normal, Frugal and Emergency amounts (*same* where an override is blank, *paused* where it's 0); the subscriptions list feeding its line; totals per month (or week, fortnight, year).
- **Bills:** what's due this month and next; the bill not scheduled yet; a bar chart of bills by month; when each bill falls.
- **Money order:** the investment check as three steps (funding gap, build reserve, ready); this month's money order step by step; the reserve and its target; the reserve ledger with its running balance.
- **Loan and what-ifs:** balance, rate, repayment, payoff date; extra repayments and a redraw, with a chart of the balance with and without them; rate changes per plan; a special levy per plan.
- **Net worth:** the headline figure and equity, a chart of month-ends, and the month-end table from settlement.
- **Investing:** a "not yet" banner while the check says Build reserve; what $500 a month could grow to; ETFs first or loan first.
- **Settings:** the theme (Match Windows, Light, Dark), people, the plan settings, accounts, sorting rules, the data folder, backups and the hidden Purchase page.
- **Import ING CSV:** the preview before anything is added: what's new, what's skipped as already imported or before tracking starts, and how each row will be sorted.
- **Parts and colours:** every named colour in both themes, with what it's for; the type sizes; buttons, switches, chips, fields, under and over, chart lines and the banner.

The made-up figures now agree across the pages: the budget lines add up to This month's totals, the reserve ledger ends at This month's balance, and the loan, net worth and investing figures come from the same made-up loan (a script in Claude's scratchpad worked them out). Charts follow the chart rules Claude works to: one blue for the figure and a dashed grey for what it's compared with, direct labels, and in the app a pointer tooltip and a table view. Two colours were added for charts (`--series`, `--context`) and one for behind dialogs (`--scrim`), and the chart colours were checked for colour-blind readers. Text contrast passes 4.5:1 in both themes.

**Superseded status (2026-12-18):** The look is chosen (D33): B, Clear, drawn out for all nine pages, the import and a parts sheet on the canvas's "B · Clear" page. **Waiting on Riley:** look over B's pages in light and dark, and comment on anything to change (comments on the boards reach Claude); confirm the rules in `03-design.md` §11. **Next:** step 0b, the app skeleton in B's look (`07-build-plan.md` § Step 0b), planned in plan mode, effort medium.

## §11: Step 0b, the app skeleton (2026-12-20)

Riley: "Plan step 0b: app skeleton in B's look". No comments had been left on the canvas boards yet, so the skeleton follows them as drawn. Planning it, Claude asked two things the build plan didn't settle:

- Where the theme choice is kept until step 3 brings the settings file. Riley chose "Window's own storage".
- What icon the app has. Riley chose "Canvas mark": the blue rounded square from the side menu, with a white R.

**D34. Until step 3, the theme choice (Match Windows, Light, Dark) is kept in the window's own storage; step 3 moves it into the settings file.**

**D35. RJPACC's icon is the blue rounded square from the canvas's side menu with a white R; the dev copy's is the same in orange, so the two can be told apart.**

Riley agreed the plan, and Claude built it:

- **The app:** Tauri 2.13, React 19.3, TypeScript 7.1, Vite 8.4, Vitest 5.1 (FJAMNG's stack, D17; versions checked on npm and Tauri's docs the same day). Inter and Inter Tight are bundled (Fontsource), so it works offline.
- **The window:** the side menu with the nine pages, as on the canvas; each page empty but for "Nothing here yet: built in step N"; Settings has the Look card (Match Windows, Light, Dark), which also sets the window's title bar.
- **B's 23 named colours** in both themes, in one stylesheet. A test reads the table in `03-design.md` §11 and checks the stylesheet against it, so the two can't drift; it also checks no other colour is written anywhere in the screens, and that every text colour is at least 4.5:1 on its grounds in both themes.
- **The dev copy:** `npm run dev` opens "RJPACC (dev copy)" with the orange icon and its own identifier, so it never shares anything with an installed RJPACC (explainers: "The dev copy"). Its Vite port is 5180, the next free one on this laptop.

Checked: type check; 15 tests (the very first run failed to start, "reading 'config'"; it didn't come back in five runs since, one from a cleared cache); the web build; `cargo check` of the Rust side. Claude looked at This month, Settings and Loan and what-ifs in light and dark on a spare port, against the "B · Clear" boards, and fixed two things seen: the hyphen in "what-ifs" sat wide in the menu (Inter's tabular-figures setting widens hyphens; menu labels hold no figures, so it's off there), and a missing page icon logged an error in a browser.

The review (`/code-review`) found eight small points. Fixed: a saved Light or Dark is now applied before the first paint, so opening the app never flashes the other theme; Vite no longer watches the Rust build folder; the colour test now also checks the screens' code; an unused Rust library removed; D34–D35 and `CLAUDE.md` recorded. Left, with reasons:

- **A content security policy** (which stops a page running scripts it didn't ship with): moved to step 3, which adds the first Rust commands that read and write files; it needs checking in the real window, where Vite's dev server runs a script of its own. Added to step 3 in the build plan.
- **The "Windows is set to…" line in the real window:** Tauri may report the chosen theme instead of Windows' own for a moment after switching back to Match Windows; it corrects itself when the window catches up. On the "try by hand" list.

Riley, on the report: "Looks good wrap up". The try-by-hand items stay open until Riley has run the dev copy.

**Superseded status (2026-12-20):** Step 0b built (D34–D35): the app opens in B's look with the nine pages and the theme switch. **Waiting on Riley:** try it by hand (`npm run dev`; to-dos in `04-open-questions.md`), and look over B's pages on the canvas. **Next:** step 1, the made-up workbook (`07-build-plan.md` § Step 1), planned in plan mode, effort high.

## §12: Step 1, the made-up workbook (2026-12-20)

Riley: "Plan step 1: the made-up workbook". Claude first read the real workbook's structure, with every amount masked, and found:

- It was written by a script (openpyxl), never saved by Excel, so **its formulas carry no stored results**; only Excel can work them out, as design §9 planned.
- 160 blue input cells, plus input ranges that are all empty: **none of the tracking sheets has entries yet** (Actuals, Bills' due months, the reserve ledger, NetWorth).
- Riley's details outside the blue cells: the line names (Riley's hobbies and services), a few notes (the payslip's month, an allowance's amount, a note naming services), and **the maximum price written into Purchase's funding check** (D20), which also turned out to be the price's validation limit.

Claude asked three things, and Riley chose:

- Fill the empty tracking sheets with made-up entries? Riley: "Fill them (Recommended)".
- One made-up workbook or two, since the investment check is only in one state per workbook? Riley: "Two (Recommended)".
- Which reader for the `.xlsx`? Riley: "Small one of our own (Recommended)".

**D36. There are two made-up workbooks: `made-up-budget.xlsx`, where the investment check says Build reserve, and `made-up-budget-ready.xlsx`, where it says Ready. They differ only in the reserve ledger, so every money-order formula has an Excel figure to test against.**

**D37. The made-up workbooks fill the tracking sheets with made-up entries (January to April closed, May entered but open; first due months for the bills, one annual bill left unscheduled; reserve movements; four months of net worth and one missing a balance), so steps 8, 9, 10 and 14 are tested against Excel too.**

**D38. RJPACC reads `.xlsx` files with its own small reader (`src\workbook\xlsx.ts`, on the fflate unzip library), and step 4's import uses it: this settles step 4's "library chosen then".**

**D39. The made-up workbooks are made by a script from `scripts\made-up-workbook\inputs.json`, and pass a leak check against the real workbook before they're written: no input keeps its real value (zero, blank and list choices aside); no real figure of 100 or more, or with more than two decimals, appears anywhere in the file unless the template itself uses it; no real line name or rewritten note appears; nor the Office user's name or a folder path. Cells kept as they are (the calendar year, the template's own wording) are listed in `inputs.json` with the reason.**

Riley agreed the plan, and Claude built it:

- **The reader** (`src\workbook\xlsx.ts`): every cell's stored value and formula, shared and inline text, booleans, Excel's errors, and shared formulas (one formula written once for a block of cells, moved for each). One change from the plan: Node has no built-in XML reader (`DOMParser`), so the reader scans Excel's XML itself; it's simple enough for that, and the same code runs in Node, the tests and the app's window.
- **The script** (`npm run made-up-workbook -- "<the real workbook>"`): copies the workbook into a temporary folder (never the repo), checks `inputs.json` replaces everything of Riley's, then has **its own hidden Excel** fill each copy, recalculate and save it. It takes out the Office user's name and the save folder Excel writes into a file, runs the leak check, and only then writes both files to `tests\fixtures\`. On any problem it writes nothing, deletes the old files and names the cells, never their values.
- **The made-up budget** (`inputs.json`, 477 cells): a single person's flat bought for $545,000 with an 84% loan over 25 years, Funded; take-home pay $7,240.35; Frugal is the tracking plan. Every frequency, blank and zero overrides, spare rows used and unused; the what-ifs' inputs changed too. Notes that held Riley's details are rewritten; 11 cells are kept as they are, each with its reason (the calendar year, the Subscriptions line, template wording such as "Enter 1 to 30 years").
- **The Schedule sheet** mapped cell by cell in `06-spreadsheet-map.md` §5.

Checked: the type check; 47 tests (the reader on small workbooks built in the test; both made-up workbooks hold every input, all 6,844 of the template's formulas have Excel's result and none is an error, and the figures hang together; the leak check's rules); the web build. Excel's run: 6,844 formulas worked out in each file, no errors. The leak check was **proved to fail**: with a real input and a real name put back (copied by a script, never shown), it caught both, including the name carried into Bills by a formula, and wrote nothing. Along the way it also caught four of Claude's made-up values that happened to equal real ones, a made-up name containing a real one ("Local council rates"), and the price's validation limit; all were changed. Riley's own open Excel was never touched; the script's Excel closed each time.

The review (`/code-review`) found nine points, all fixed: the files are now written only after both pass (a leaking file could have been left behind if Excel failed partway); a stopped run could leave a copy of the real workbook in the temporary folder (five such copies from Claude's earlier test runs were found and deleted); "0,612000" in a formula was read as 612; attributes without spaces and files that aren't XML weren't checked (now every attribute is, except the theme's and styles' design figures, and any other kind of file fails the check); whole-row and whole-column ranges in shared formulas weren't moved; the price limit's other settings are now kept; an Excel left by a timed-out run is stopped by its process ID; a rounding wobble in "more than two decimals"; and the explainers below.

Left for later: Redraw's overrides (a later loan balance, a lender's minimum, a term override) are blank in both made-up workbooks, as in Riley's; step 12 can add a variant that sets them.

**Waiting on Riley before the commit:** the build plan says Riley opens the made-up workbooks and confirms none of it is real before they go into git.

**Superseded status (2026-12-20):** Step 1 built (D36–D39): two made-up workbooks recalculated by Excel, the reader, the script with its leak check, the Schedule mapped. **Not committed yet. Waiting on Riley:** open both made-up workbooks and confirm nothing in them is real (to-dos in `04-open-questions.md`); then Claude commits and pushes. Still open from step 0b: try the dev copy by hand, look over B's pages. **Next:** step 2, the engine (`07-build-plan.md` § Step 2), planned in plan mode, effort high.

Riley, having opened both made-up workbooks: "Checked both, nothing real in them, commit and push". Committed and pushed.

**Superseded status (2026-12-20):** Step 1 done (D36–D39): two made-up workbooks recalculated by Excel, checked by Riley and committed; the reader; the script with its leak check; the Schedule mapped. **Waiting on Riley:** still open from step 0b, try the dev copy by hand (`npm run dev`) and look over B's pages on the canvas. **Next:** step 2, the engine (`07-build-plan.md` § Step 2), planned in plan mode, effort high.

## §13: Step 2, the engine (2026-12-20)

Riley: "Plan step 2: the engine". Claude read the formulas of the six sheets the step covers (Spending, Subscriptions, Summary, Purchase, Reserve, Periods) from the made-up workbook, and asked two things:

- In a person's view (D30), what does the engine work out, given the money order is for the household's one loan and one reserve, and splitting Shared costs isn't decided? Riley: "Totals only (Recommended)".
- The money order needs the reserve's balance, target and what's left to save: should step 2 do the rest of the Reserve sheet's maths too, and test it against Excel now? Riley: "All of Reserve now (Recommended)".

**D40. A person's view gets income and spending totals per plan and group (their own lines plus Shared); the cash flow and money order are the household's only, until how Shared costs split is decided (D30).**

**D41. Step 2 does all of the Reserve sheet's maths (balance, target, remaining, months covered, months to target, ETF after target, the ledger's running balance), tested against Excel; step 10 becomes the reserve and money order screens only.**

Riley agreed the plan, and Claude built it:

- **The engine** (`src\engine\`): plain functions, no screens, no files (design §1). Frequencies and periods; each line per plan (a blank override follows Normal, zero pauses); subscriptions added up yearly and ÷ 12, as the workbook does; totals per group, plan and owner; the purchase, its funding check (the maximum price a setting, D20) and Excel's `PMT`; the reserve; the cash flow and money order per plan with the investment check (the Emergency plan never invests); the Periods table for the tracking plan. One call, `runBudget`, gives every figure, and the household's and each person's totals (D40).
- **Reading a workbook's inputs** (`src\workbook\budget-inputs.ts`): the blue cells into the engine's inputs. One person, Riley, whose net pay is the income; every line Shared; the maximum price read from the funding check's formula (D20).

**D42. The engine's figures are never rounded: they're worked out in the workbook's own order and the screens round them for display. Reading a workbook's inputs (`budget-inputs.ts`) reads cells as the workbook's formulas see them (text where a figure belongs counts as blank, a formula typed into an input counts as its result, a line without a known frequency counts as 0, names matched in any case but untrimmed) and lists each such cell by name, never its contents; step 4's import builds on it and shows that list in its preview.**

Checked: the type check; 85 tests (47 before). On both made-up workbooks, **every formula on the six sheets** is compared with the result Excel stored, 390 figures each plus the statuses and names, all within a millionth of a dollar (the plan asked for half a cent); a check fails if any formula there isn't compared, except the Periods "Unplanned costs" row (fixed at 0 in the template; the app has no such row) and four labels. Hand-worked made-up cases cover what the workbooks don't reach: every frequency, pay weekly and fortnightly, a partner's lines and income in the views, the funding check's Check inputs and Shortfall, the half-cent tolerance, Funding gap, a reserve top-up that's Paused, and the Emergency plan never investing. One test run failed in every file at once inside Vitest's own start-up ("reading 'config'") and passed unchanged straight after: a hiccup of the test runner, noted in case it comes back.

The review (`/code-review`) found seven points, all fixed: a date typed into the reserve ledger would have come through as Excel's day number ("46388"), now shown as 2027-01-01; text in a figure's cell, a formula typed into an input, and a line with no frequency stopped the whole read, where the workbook carries on (now read as the workbook does, and listed, D42); frequency and plan names were trimmed, which Excel doesn't do; a frequency cell saying "constructor" slipped past the check; a person with the ID "household" or "shared" would have muddled the views (the household now has its own place, and "shared" is refused); and the decisions and explainers the code mentions (this section, and below).

Nothing to see on screen yet: the screens come in step 5.

**Superseded status (2026-12-20):** Step 2 built (D40–D42): the engine matches Excel on every Spending, Subscriptions, Summary, Purchase, Reserve and Periods figure of both made-up workbooks; 85 tests. **Waiting on Riley:** read the test list in the report (nothing to try by hand); still open from step 0b, try the dev copy (`npm run dev`) and look over B's pages on the canvas. **Next:** step 3, data files, saving and the backup reminder (`07-build-plan.md` § Step 3), effort medium.

## §14: Step 3, data files, saving and the backup reminder (2026-12-20)

Riley: "Plan step 3: data files, saving, backup reminder". Planning it, Claude asked four things the build plan and design §6–§7 didn't settle:

- Where the dev copy keeps its data, given step 4 imports the real workbook into it. Riley: "Documents\RJPACC (dev copy) (Recommended)".
- Whether the reminder can be put off. Riley: ""Not now" until next opening (Recommended)".
- When the 30 days start before any backup is confirmed. Riley: "From the first run (Recommended)".
- Whether to keep the previous save beside each file. Riley: "Keep the previous save (Recommended)".

**D43. The installed RJPACC keeps its data in `Documents\RJPACC`; the dev copy in `Documents\RJPACC (dev copy)`, outside the repo, since step 4 puts real figures in it. Only a debug build (the dev copy, Claude's checks) listens to `RJPACC_DATA_DIR`, which Claude's checks point at a test folder.**

**D44. The backup reminder is the warm banner at the top of every page, as the canvas's This month board draws it, with Open folder, I've backed it up, and Not now, which hides it until RJPACC next opens.**

**D45. Until the first backup is confirmed, the reminder counts from the day RJPACC first made its data (the first run).**

**D46. Saving is automatic, half a second after the last change, with no Save button; each save keeps the one before it beside the file (`budget.previous.json`).**

Riley agreed the plan, and Claude built it:

- **The Rust side** (`src-tauri\src\files.rs`) owns the folder: the screens ask for a file by name, and only RJPACC's own names are allowed (`budget.json`, `transactions-2027.json`…). A save writes a temporary file and waits until it's on the disk, copies the file as it was to the previous copy, then swaps the new one in with one rename, so a crash leaves the old file whole. Open folder opens it in Explorer.
- **The data** (`src\data\`): the stored shapes, every record with a permanent ID and last-changed time (D13); `budget.json` (people, incomes, lines with a first due month, accounts, settings, purchase, the reserve ledger) and a file per year of transactions; reading a file back field by field; the engine's inputs straight from the file; the saver; the backup count.
- **The screens:** the banner; Settings › Data and backups in the canvas's rows (Data folder, Last backup with a chip that turns warm when due, Remind me after, days); the Dev copy card (pretend today is…), only in the dev copy. The theme moved into `budget.json` (D34 done): one chosen before step 3 is carried into the file once.
- **The content security policy** (left from step 0b, log §11): the installed app allows only its own scripts, styles and fonts.

**D47. Each data file carries a format number. A file that isn't right (damaged, edited wrongly, or from a newer RJPACC) is refused with where it's wrong, never guessed at and never saved over, until Riley fixes it or puts back the previous copy. The theme and the backup dates are this PC's, not the budget's; they sit in `budget.json`'s settings until a phone sync needs them apart (D13).**

**D48. The installed RJPACC has a strict content security policy; the dev copy runs without one, because Tauri doesn't apply it when the window loads its screens from Vite (checked: the `devCsp` setting is there, but no policy reached the page).**

Checked: the type check; 137 tests (85 before): saving and reading back both files unchanged, the engine giving the same figures from the file as from the made-up workbook's inputs, IDs and times, a file that isn't right refused with where (and never written over), the saver (one save after a burst, a failed save kept and tried again), the backup count (29 days no, 30 yes, from the first run, over month and year ends, 29 February 2028, daylight saving), and the screens (the banner on every page, Not now until reopening, I've backed it up, the reminder's days, the Dev copy card). `cargo test`: 7 Rust tests, including a save stopped part-way leaving the old file whole and nothing half-made behind. Vitest's "reading 'config'" start-up failure came back twice running, straight after many files changed at once, then passed three times running unchanged; still a hiccup of the test runner, now noted in `CLAUDE.md`.

Looked at: in a browser on a spare port, the banner and Settings in light and dark, compared with the canvas's This month and Settings boards (the banner was first drawn with a heading the board doesn't have; now as drawn). In the real window, a debug build with its data and window storage in Claude's scratchpad (never `Documents\RJPACC` or the dev copy's folder, which were checked not to exist afterwards): the policy reaches the page and blocks an injected script, the fonts load, the first run makes `budget.json`, I've backed it up saves with the previous copy beside it, closing straight after a change still saves it, and closing with a save that fails keeps the window open once to say so.

The review (`/code-review`) found nine points, all fixed: `.gitignore`'s `data/` also hid `src\data\`, which would have left the whole data layer out of the commit (now `/data/`); closing with a failed save lost the change silently (now the window stays open once to say so); a byte-order mark at the start, which some Windows editors add, made a good file unreadable; the pre-step-3 theme was forgotten even if its first save failed; the reminder's days saved on every key (typing 14 saved 1 first and brought the banner up for a moment; now saved on leaving the box or Enter); a failed save could leave the previous copy's temporary file in the folder; two changes before the screen caught up could lose the first; "today" didn't move on past midnight while RJPACC stayed open; and in the dev copy, a backup confirmed while pretending is recorded on the pretend date (kept: it's what makes trying the reminder work; the Dev copy card now says so).

**Superseded status (2026-12-20):** Step 3 built (D43–D48): RJPACC keeps its data in `Documents\RJPACC` (the dev copy in `Documents\RJPACC (dev copy)`), saves by itself and safely, with the previous save kept; the backup reminder; the theme in the file; the content security policy. 137 tests and 7 Rust tests. **Waiting on Riley:** try step 3 by hand in the dev copy (to-dos in `04-open-questions.md`); still open from step 0b, try the dev copy and look over B's pages. **Next:** step 4, importing the workbook (`07-build-plan.md` § Step 4), effort high.

Riley, on the report: "Tests look good. wrap up". The step 2 test-list to-do is ticked; step 3's try-by-hand items stay open until Riley has run the dev copy.

**Superseded status (2026-12-20):** Step 3 built and pushed (log §14, D43–D48): RJPACC keeps its data in `Documents\RJPACC` (the dev copy in `Documents\RJPACC (dev copy)`), saves by itself and safely with the previous save kept, refuses a file that isn't right, shows the backup reminder after 30 days, keeps the theme in `budget.json`, and the installed app has a content security policy; 137 tests and 7 Rust tests. **Waiting on Riley:** try step 3 by hand in the dev copy (`npm run dev`: the data folder, the reminder with a pretend date, saving; to-dos in `04-open-questions.md`); still open from step 0b, try the dev copy and the theme switch, and look over B's pages on the canvas. **Next:** step 4, importing the workbook (`07-build-plan.md` § Step 4), planned in plan mode, effort high; the real workbook is imported only into the dev copy, on Riley's PC.

## §15: Step 4, importing the workbook (2026-12-20)

Riley: "Plan step 4: importing the workbook". Planning it, Claude read the Bills, NetWorth, Actuals, Redraw, Rates, Levies and Investing sheets' layout in the made-up workbook, and asked two things the build plan and design §8 didn't settle:

- What happens to the inputs on sheets whose pages come in later steps (Redraw, Rates and Levies, NetWorth, Investing), which RJPACC has nowhere to keep yet. Riley: "Each later step imports its part (Recommended)".
- What an import does to a budget that already holds something. Riley: "Replace, after a warning (Recommended)".

**D49. The workbook import brings in the budget now: lines with their overrides, the net pay, the six plan settings, the purchase figures, the reserve ledger and each bill's first due month. Redraw, Rates and Levies, NetWorth and Investing come in their own steps (12 to 15), each adding its sheet to the same import, offered once on its page. Actuals is never imported: tracking starts from transactions on 1 January 2027 (D5, D28).**

**D50. Importing over a budget that already holds anything (lines, income, reserve entries, plan settings or purchase figures) shows a warning first, then replaces Shared and Riley's lines and income, the plan settings, the purchase, the reserve ledger and the bill months; the people, a partner's own lines and income, the accounts, the transactions and the app's own settings stay. The budget as it was is saved first as `budget.before-import.json` (in place of any earlier one), and if that fails nothing is imported. A line with the same group and name keeps its ID, and so does Riley's income, so whatever is sorted against them stays linked.**

Riley agreed the plan, and Claude built it:

- **The import** (`src\workbook\import.ts`): reads the file's bytes with RJPACC's reader (D38), checks the layout, reads the inputs with step 2's `readBudget` (D42) and the bill months (Bills column C, each row matched to its line by its column A formula, a month read as the sheet's MATCH reads it), runs the engine, and compares its Summary figures with the workbook's stored ones. It changes nothing; `importInto` (`src\data\budget-file.ts`) puts it into `budget.json` when Riley presses Import.
- **The screens** (`src\ui\ImportWorkbook.tsx`): Settings › Data and backups › Budget workbook › Import workbook…; the preview as a dialog over a dimmed page, laid out as the canvas's ING import board (the file, three counts, the three plans' monthly figures with the tracking plan marked, the check, odd cells, what isn't brought in, the warning when replacing); Import, Cancel, Close and Escape. While the budget is empty, This month says to start by importing, with a button to Settings.
- **The Rust side** allows one more file name, `budget.before-import.json`.

**D51. The workbook is chosen with the window's own file chooser and read in the screens, so the Rust side still never opens a path the screens name. Before anything changes, the import checks 35 of the template's own labels at the cells it reads (a workbook with rows added or moved is refused, naming the cell), lists cells read differently from how they look (D42), and compares RJPACC's 49 Summary figures (rows 5 to 19 and 21 for each plan, and the investment check) with the ones Excel stored in the workbook, to half a cent, saying "matches", naming the cells that differ, or saying the workbook has none.**

Checked: the type check; 220 tests (137 before): both made-up workbooks imported, the engine then giving every Summary figure Excel stored, the lines as the reader reads them, the bill months worked out independently from the Bills sheet, the IDs, the app's settings kept, the file reading back to the same text; replacing a budget (a partner's records and the accounts kept, IDs of same-named lines kept, renamed ones new); what counts as empty; every layout label refused when moved; no stored figures, a figure that differs, a missing one; months in any case, "Sept", a number, a month on a spare row, a formula; and on screen, the preview, Import, replacing with the old budget kept first, nothing imported if that can't be kept, a failed save said, Cancel, Close, Escape, a file that isn't a workbook, and This month's hint. `cargo test`: 7 Rust tests, the new name among the allowed ones. Vitest's "reading 'config'" start-up failure came again, three runs in a row after many files changed and once more later; it passed after a run of one file, then the whole suite passed unchanged.

Looked at: in a browser on a spare port, This month's hint, the Settings row, the preview, the replace warning, a refused file and after importing, in light and dark, compared with the canvas's import board. In the real window, a debug build with its data in Claude's scratchpad: the content security policy in force, the file chooser reading the made-up workbook, "Matches the workbook", `budget.json` with its 35 lines, and a second import keeping the first as `budget.before-import.json` with the same line IDs. Riley's `Documents\RJPACC (dev copy)` was listed before and after: unchanged; `Documents\RJPACC` still doesn't exist.

**The real workbook, layout only:** Claude copied it into a new scratchpad folder, ran the import's checks on it and printed only counts and pass or fail, then deleted the copy: the layout passes; 32 lines (15 living, 7 home, 10 subscriptions); no bill months chosen on Bills and no reserve entries yet; no odd cells; and its stored figures match RJPACC's on all 49 (so it has been saved in Excel since it was made).

While testing, a new `budget.json` turned out to be reordered on its first save after reopening (the person's `changed` was written last, where reading it back puts it second): harmless, and now written in the same order everywhere, so the text stays the same.

The review (`/code-review`) found five points. Fixed: a re-import gave every line a new ID, which would cut sorted transactions off their lines from step 6 (same-named lines now keep theirs, D50); "empty" looked only at lines and income, so a budget with only reserve entries, settings or purchase figures would have been replaced with no warning and no copy kept (now anything an import replaces counts); a save that failed after importing still said "Imported" (now it says it isn't saved yet); and each import writes `budget.before-import.json` again (now said in the warning; later steps import only their own sheet, D49, so replacing the whole budget again should be rare). Left: a partner's lines move after the workbook's on an import; nothing to see until step 5 adds a partner.

**Superseded status (2026-12-20):** Step 4 built (log §15, D49–D51): Settings › Data and backups › Import workbook… brings in the budget, plan settings, purchase, reserve ledger and bill months, with a preview that checks the layout and compares RJPACC's figures with the workbook's own; importing again replaces the budget after a warning and keeps the old one as `budget.before-import.json`. 220 tests and 7 Rust tests; Riley's real workbook passes the layout check, and its stored figures match. **Waiting on Riley:** import the real workbook into the dev copy and check the figures against the spreadsheet (to-dos in `04-open-questions.md`); still open, step 3's and step 0b's tries, and B's pages on the canvas. **Next:** step 5, the budget screens (`07-build-plan.md` § Step 5), effort medium.

Riley, on the report: "Tests all work, wrap up". Step 4's two try-by-hand items (importing the real workbook into the dev copy, and importing it again) are ticked; the step 3 and step 0b tries stay open until Riley says they've been done.

**Superseded status (2026-12-20):** Step 4 built, pushed and tried by Riley (log §15, D49–D51): Settings › Data and backups › Import workbook… brings in the budget, plan settings, purchase, reserve ledger and bill months, with a preview that checks the layout and compares RJPACC's figures with the workbook's own; importing again replaces the budget after a warning and keeps the old one as `budget.before-import.json`. Riley's real workbook is imported into the dev copy. 220 tests and 7 Rust tests. **Waiting on Riley:** still open, step 3's tries in the dev copy (the data folder, the backup reminder, saving) and step 0b's (the dev copy, the theme switch), and B's pages on the canvas (to-dos in `04-open-questions.md`). **Next:** step 5, the budget screens (`07-build-plan.md` § Step 5), planned in plan mode, effort medium.

## §16: Step 5, the budget screens (2026-12-20)

Riley: "Plan step 5: the budget screens". Claude read the canvas's This month, Budget and Settings boards (the "B · Clear" page) and asked four things the build plan and the boards didn't settle:

- How a removed line (or income) is remembered, since a later phone–PC sync (D13) must know it went; step 3's code had left this to step 5. Riley: "Keep a removed list (Recommended)".
- How a line is edited, since the Budget board says "Click a line to edit it" but doesn't draw the editor. Riley: "Dialog per line (Recommended)".
- Where Periods live. Riley: "Switch + Periods card (Recommended)".
- How many decimals on screen, given Riley compares the cash flow with the spreadsheet by hand. Riley: "Cents in tables (Recommended)".

**D52. Removing a line, an income or a person takes it out of `budget.json` and adds it to a `removed` list there (its ID, which list it was in, and when), so a later phone–PC sync knows it went (D13). An import's replaced lines, income and reserve entries that don't keep their ID go on the list too. A file from before step 5 has no list and reads as nothing removed; the format number stays 1.**

**D53. A budget line or an income is edited in a dialog: click its row, or Tab to its name and press Enter; Add a line (or Add income, Add a service) opens the same dialog empty. Nothing changes until Save; Remove asks once more. The dialog keeps the keyboard inside it, and Escape closes it.**

**D54. Periods: the Budget page's totals rows are shown a week, fortnight, month or year (a switch beside the page's note, rather than inside Living costs as the board drew it, since it changes every card's totals), and a Periods card at the bottom shows the tracking plan's figures all four ways, as the workbook's Periods sheet does.**

**D55. Figures on screen: tables and the plan cards' breakdown to the cent; This month's big headline figures in whole dollars, as the boards draw them. Amounts are typed with or without `$` and commas; blank in an override means the same as Normal and 0 pauses it; no minus, and nothing over 999,999,999.**

Riley agreed the plan, and Claude built it:

- **This month** (`src\ui\ThisMonth.tsx`), as the board: the month as the title; the three plans side by side (left before transfers in whole dollars; take-home pay, living costs, mortgage and home costs to the cent), the tracking plan outlined in its colour with a Tracking chip; Where the rest goes (the cash buffer, the reserve, ETFs, the extra repayment, cash left; Emergency says "never" for ETFs and the extra repayment); the emergency reserve (the investment check, the balance against the target, months covered, a bar, and months to full per plan).
- **Budget** (`src\ui\Budget.tsx`), as the board: Income; Subscriptions (with how often each is paid, which the board left out); Living costs (with the Subscriptions line and its count of services) and Home costs, each line's amounts as paid with "same" and "paused"; the period switch; the Periods card. Each row opens its dialog (`LineDialog.tsx`, `IncomeDialog.tsx`); a quarterly or annual line also has its first due month, shown as "Quarterly from Mar".
- **The Household / person switch** (`Switch.tsx`), beside the title on This month and Budget once there are two people. A person's view (D40): on Budget, their own lines and pay and the Shared lines, with their totals; on This month, their pay less their own and Shared spending per plan, with a note that the mortgage, money order and reserve are the household's.
- **Settings**: People (Riley, Add a partner, Rename, and Remove for the partner once nothing is theirs; until then it says what they still own) and Plans and money order (the plan being tracked, in the plans' colours, and the cash buffer, ETF target, extra loan target, reserve months and maximum price, each saved on leaving its box). Tracking start waits for step 6, where it's used.
- **The data** (`src\data\budget-file.ts`): the removed list, removing a record, adding the partner, and the import's removals (D52).

Checked: the type check; 276 tests (220 before): the removed list (written, read back unchanged, a file without it, one that isn't right refused), Riley never removable, a partner only once they own nothing, at most two people, a copied record getting its own ID, the import's removals, amounts as typed; and on screen, This month's figures against the engine's for each plan, Where the rest goes, the reserve, the switch only with two people, each view's lines and totals, a line edited, added, removed (after the second ask) and its first due month, an income edited, a budget built from nothing, Cancel, Close and Escape changing nothing, refused amounts and names, the period switch and the Periods card, the tracking plan and the five figures in Settings, adding, renaming and removing the partner.

Looked at: in a browser on a spare port, with the made-up workbook imported through Settings: This month, Budget (top, Living costs, Periods), a line's dialog with a refused amount and the remove question, Settings with a partner added, and a person's This month, in light and dark, compared with the canvas's boards. Three things fixed from looking: the Subscriptions table was cut off at its side (Income and Subscriptions now sit side by side only when both fit), the plan names in table headings had lost their colours, and "Take-home" had a widened hyphen from the figures' tabular setting. Escape didn't close a dialog after Remove line (the button that had the focus went away); now it closes from anywhere. No Rust changed, so the real window wasn't opened this step. Riley's own dev copy was running throughout (Vite on port 5180); Claude's checks used port 5199 with Vite's one-server lock bypassed, and never touched 5180 or the dev copy's data.

The review (`/code-review`) found seven points, all fixed: with Tab reaching the page behind an open dialog, Enter on another row could put the first line's figures onto the second (each dialog now starts from its own line, and Tab stays inside the dialog); a very long number would have been saved as nothing, leaving `budget.json` unreadable on the next start (amounts now stop at 999,999,999); a refused change failed silently (it now says why at the top); a failed calculation showed This month and Budget as "not built yet" (now a message saying why); a copied record could keep the original's ID; income added in a partner's view went to Riley; and the "still owns" message stayed after it no longer applied.

**Superseded status (2026-12-20):** Step 5 built (log §16, D52–D55): This month shows the three plans, where the rest goes and the reserve; Budget lists income, subscriptions, living and home costs, each edited in a dialog, with totals by week, fortnight, month or year and a Periods card; Settings adds People (the partner, and with them the Household / person switch) and Plans and money order. 276 tests. **Waiting on Riley:** try step 5 by hand in the dev copy with your real figures (to-dos in `04-open-questions.md`); still open, step 3's and step 0b's tries, and B's pages on the canvas. **Next:** step 6, transactions: typing in and the ING import (`07-build-plan.md` § Step 6), planned in plan mode, effort high.

Tried by Riley in the dev copy with the real figures (2026-12-20), the six step 5 tries: "Test all look good."

**Superseded status (2026-12-20):** Step 5 built, pushed and tried by Riley (log §16, D52–D55): This month shows the three plans, where the rest goes and the reserve; Budget lists income, subscriptions, living and home costs, each edited in a dialog, with totals by week, fortnight, month or year and a Periods card; Settings adds People (the partner, and with them the Household / person switch) and Plans and money order. 276 tests. **Waiting on Riley:** still open, step 3's tries in the dev copy (the data folder, the backup reminder, saving) and step 0b's (the dev copy, the theme switch), and B's pages on the canvas (to-dos in `04-open-questions.md`). **Next:** step 6, transactions: typing in and the ING import (`07-build-plan.md` § Step 6), planned in plan mode, effort high.

## §17: Step 6, transactions (2026-12-20)

Riley: "Plan step 6: transactions". Planning it, Claude read the canvas's Tracking, Import ING CSV and Settings boards (the "B · Clear" page) and asked four things the build plan and design §4 didn't settle:

- How to try the import before January, since tracking starts on 1 January 2027 (D28) and an export today would be skipped whole. Riley: "Move the start in Settings (Recommended)".
- Whether typing a transaction in chooses what it is in the same dialog. Riley: "Choose it there (Recommended)".
- What can change on an imported row, the bank's record. Riley: "Fixed, undo last import (Recommended)".
- What the search on Tracking looks through. Riley: "Every month (Recommended)".

**D56. Tracking starts is a setting (Settings › Plans and money order, as the board draws it). Transactions before it are kept in their files, but not shown or counted; moving it back shows them again. RJPACC opens every year that has a transactions file, as well as the years tracking covers, so nothing kept is ever missed.**

**D57. Typing a transaction in chooses what it is in the same dialog: Not sorted, a budget line, Pay, Irregular income or Not spending. Imported rows arrive Not sorted (sorting rules are step 7); what it is is the one thing that can change on an imported row, by hand in its dialog.**

**D58. An imported row is the bank's: its date, description, amount and account can't be edited, and it can't be removed by itself. The latest import can be undone as a whole from Tracking (after asking once more); its rows go on the year file's removed list, and importing the same file again brings them back. A typed-in transaction can be edited and removed freely; a removal goes on the removed list too (D52's pattern).**

**D59. Tracking's search looks through every month's descriptions, any case, newest first with the year shown; clearing it goes back to the month.**

Riley agreed the plan, and Claude built it:

- **The ING reader** (`src\data\ing-csv.ts`): a small CSV reader (quotes, doubled quotes, commas and line breaks inside quotes, CRLF or LF, a byte-order mark), then ING's headings and every row checked; amounts become whole cents from their digits. What an import would add: the rows before tracking starts skipped, the rows already imported recognised, the rest new, oldest first, each with the import's time.
- **The transactions** (`src\data\transactions.ts`): which years to open; adding, changing and removing typed-in ones; changing what an imported one is; adding an import across years; the latest import and undoing it; a month's, and search. The year files (`transactions-2027.json`…) gain each row's import time and a removed list; a file without them reads as before, so the format number stays 1.
- **The screens:** Tracking (`src\ui\Tracking.tsx`): the account and month, Add a transaction and Import ING CSV, months back and forward, the account switch once there are two, the Household / person switch once there's a partner (by account owner), the month's transactions with what each is as a chip, its count and money in and out, the last import with Undo this import. The transaction's dialog (`TransactionDialog.tsx`), the import's preview (`ImportIng.tsx`, as the board: the file, Into account, three counts, the latest 5 to add), and Settings › Accounts (`SettingsAccounts.tsx`, add, edit, remove) beside Tracking starts.
- **The Rust side** lists the years that have a transactions file (`transaction_years`), added after the review (below).

**D60. An ING export is brought in whole or not at all: a row that isn't right refuses the file, naming its line and what's wrong (never what it holds). A row is already imported when its account has one with the same date, description, amount and balance, matched one for one, so two genuine identical rows both come in. Balances that don't follow on from the row before are a note in the preview, not a refusal. The first import offers ING Orange Everyday (Shared, Everyday, imported), or makes an account already called that the imported one. An account with transactions can't be removed; a removed line's transactions go back to Not sorted, also when importing the workbook again replaces the line (D50); and neither is removed while a year's file can't be read or is still opening.**

Checked: the type check; 345 tests (276 before): the CSV reader; every row of two made-up overlapping ING exports (`tests\fixtures\made-up-ing-jan.csv` and `-feb.csv`, made by a script, every name and figure invented) with their dates, signs and cents; each refusal with its line; the start date; the same file again adding nothing, the overlapping one adding only its new rows; a coffee, its refund and a second coffee on one day (the same balance twice) both kept; the balance note; typed-in changes, imported ones refused but sorted, an import across December and January and undoing it; the year files read back unchanged (with an older file and loose import times); and on screen, the empty states, the import, importing again, undoing, a refused file, the months, the account switch, search, adding, editing and removing a typed-in one, an imported one's dialog, Settings › Accounts, Tracking starts moved later and back, a year that can't be read, and removing a line with transactions. `cargo test`: 8 Rust tests, the years' listing among them.

Looked at: in a browser on a spare port with the made-up workbook and exports: Tracking empty and full, the import preview (and with nothing new), an imported transaction, Add a transaction with refused boxes, search, the undo question, Settings' Plans and Accounts, in light and dark, against the canvas's boards. Fixed from looking: hyphens in descriptions widened by the figures' tabular setting, the Accounts card squeezed beside Plans and cutting off its chip (now full width, as the board), the search box's own small cross beside Clear (gone), and the preview's words when a file has nothing new. In the real window, a debug build with its data in Claude's scratchpad: the content security policy in force, both exports imported through the window's file chooser, `transactions-2027.json` and its previous copy written, tracking moved to December opening `transactions-2026.json` for the two December rows, and everything read back after reopening; after the review's fix, a 2026 file before tracking starts still found on reopening (15 hidden, not 13). Riley's `Documents\RJPACC (dev copy)` was listed before and after: unchanged; `Documents\RJPACC` still doesn't exist.

**Riley's real export, layout only:** Claude copied `Downloads\Transactions.csv` into a new scratchpad folder, ran the reader and the import's checks on it printing only counts and pass or fail, then deleted the copy. It reads: 9,328 rows over 6 years, newest first, 11 descriptions with a comma (quoted); all before 2027; importing it twice adds nothing the second time. 15 of its 9,327 neighbouring pairs of rows have balances that don't follow on (12 days, by a day-by-day check), about two a year, so the preview's note will show now and then; worth a look against online banking when it does.

The review (`/code-review`) found seven points, all fixed: removing a line or account looked only at the years open, which after reopening left out years before tracking starts and any file that couldn't be read (RJPACC now opens every year with a file, through the Rust side's new listing, and refuses the removal while a year can't be read or is still opening); importing the workbook again could replace a line without its transactions going back to Not sorted; a line's transactions were unsorted before checking the line could be removed; a transaction whose account or line had gone showed another one in its dialog (now "An account no longer there" or "A removed line", to choose again); an import time written any other way than RJPACC's own was taken, though the latest import is found by comparing them as text; the largest amounts with cents were refused as having more than two decimals; and Add ING Orange Everyday could make a second account of the same name.

Vitest's "reading 'config'" start-up failure came back and stayed, run after run, in Claude's Git Bash shell after its working folder had moved into `src-tauri` and back; the same tests passed straight away from PowerShell. Noted in `CLAUDE.md`.

**Superseded status (2026-12-20):** Step 6 built (log §17, D56–D60): Tracking lists the transactions by month with a search through every month; Add a transaction types one in with what it is; Import ING CSV previews the counts (to add, already imported, before tracking starts) and adds the new rows, and the latest import can be undone; Settings has Accounts and Tracking starts. 345 tests and 8 Rust tests; Riley's real export reads and re-imports cleanly (layout only). **Waiting on Riley:** try step 6 by hand in the dev copy with a real export (to-dos in `04-open-questions.md`); still open, step 3's and step 0b's tries, and B's pages on the canvas. **Next:** step 7, sorting rules (`07-build-plan.md` § Step 7), planned in plan mode, effort high.

Tried by Riley in the dev copy with a real export (2026-12-21), the four step 6 tries: "I tried everything and it all looks good." The four to-dos are ticked.

**Superseded status (2026-12-21):** Step 6 built, pushed and tried by Riley (log §17, D56–D60): Tracking lists the transactions by month with a search through every month; Add a transaction types one in with what it is; Import ING CSV previews the counts (to add, already imported, before tracking starts) and adds the new rows, and the latest import can be undone; Settings has Accounts and Tracking starts. 345 tests and 8 Rust tests. **Waiting on Riley:** still open, step 3's tries in the dev copy (the data folder, the backup reminder, saving) and step 0b's (the dev copy, the theme switch), and B's pages on the canvas (to-dos in `04-open-questions.md`). **Next:** step 7, sorting rules (`07-build-plan.md` § Step 7), planned in plan mode, effort high.

## §18: Step 7, sorting rules (2026-12-21)

Riley: "Plan step 7: sorting rules". Planning it, Claude read the canvas's Tracking board (the "New rule?" card: "Sort descriptions starting COLES as Groceries, this one and every later one") and Settings board (the Sorting rules table), and asked four things D11, D26 and D29 didn't settle:

- Where a rule is offered. Riley: "Card and dialog (Recommended)".
- Which transactions a new rule sorts straight away. Riley: "Every match not sorted (Recommended)".
- What happens to what a rule sorted when the rule is changed or deleted. Riley: "Follow the rule (Recommended)".
- How international fees and their rebates are sorted, since ING rebates a fee only in a month its conditions are met. Riley: "Pair them automatically (Recommended)".

**D61. A rule is offered in two places: Tracking's "New rule?" card, from the newest Not sorted transaction shown (its words and what it sorts as can be changed; Make the rule, or Skip, which passes over those words until RJPACC closes), and a transaction's dialog, where sorting a Not sorted one offers "Also make a rule", unticked.**

**D62. A new rule sorts every Not sorted transaction that matches, in any month, and every later import. A transaction sorted by hand is never changed by a rule.**

**D63. Changing a rule re-sorts what it sorted; deleting one sends what it sorted back to Not sorted (or to another rule that matches), after the dialog says how many.**

**D64. An international transaction fee and a rebate of the same amount in the same account, the rebate on the fee's day or up to 7 days later, are both Not spending, without a rule ("Fee, rebated" and "Rebate"). A fee with no rebate stays Not sorted, for a rule or by hand. Pairing is worked out again after every change, so a rebate in a later export still pairs and an undone import unpairs.**

Riley agreed the plan, with Claude's proposals for how rules match:

**D65. A rule's words match the start of a description as whole words, in any case (COLES doesn't catch COLESWORTH); when two rules match, the longer words win; each rule has its own words. The words offered are the description up to ING's " - " (" - Visa Purchase", " - BPAY"), cut before a later word with a digit in it (a store number): "COLES 0742 MARRICKVILLE - Visa Purchase…" offers COLES. Pairs come before rules, and hand before both. Removing a budget line deletes its rules too.**

The plan had "starts with" without "as whole words". Claude changed it after the layout check below: matching the plain start, 15 of the words offered from Riley's export would also catch 226 rows that aren't theirs (a short name like `BP` catching every `BPAY`). Whole words keep each to its own.

Claude built it:

- **The data** (`src\data\rules.ts`, new): the words offered, matching, the longest rule, the fee pairs, and `sortAll`, which works the sorting out again from scratch after every change (pairs first, then rules, never what's sorted by hand) and gives a new time only to the transactions it changes. `budget.json` gains `rules` (with removals on the removed list, D52), and each transaction `sortedBy` (a rule's ID, `pair`, or null for by hand or Not sorted); a file without them reads as none, so the format number stays 1. A spending rule must name one of the budget's lines; a pair must be Not spending.
- **The screens:** the "New rule?" card (`src\ui\NewRule.tsx`), tinted with an accent border as the board; the dialog's "Also make a rule", and its note when a rule or a pair sorted it (`TransactionDialog.tsx`); Settings › Sorting rules (`SettingsRules.tsx`) with Add a rule, and each rule's dialog (how many it sorts now and would sort, Delete rule); the import preview's count of what the rules and pairs will sort, with the rows shown sorted (`ImportIng.tsx`); the chips in one place (`WhatChip.tsx`); a removed line's dialog says its rules go too.
- **App** sorts after every change to the transactions, and once when every year is open (so step 6's data gets its pairs). Making, changing or deleting a rule waits until every year is open and readable, as removing a line does.

**Riley's real export, layout only** (as log §17): a copy in a new scratchpad folder, counts and pass or fail only, then deleted. ING's fee wording matches: 279 fees and 268 rebates; every rebate pairs with a fee the same day; 11 fees have no rebate. Every word offered is the start of its own description (pass); 995 are cut at a store number; 1,348 different words across 9,328 rows, the 100 commonest covering 69% of them, so a few dozen rules will sort most months. Plain "starts with" would have let 15 words catch 226 extra rows, hence whole words (D65).

Checked: the type check; 395 tests (345 before): the words offered on ING's patterns and on every row of the three made-up exports; whole-word matching, the longest winning; sorting again across years without touching what's sorted by hand or re-stamping what didn't change; a rule changed (its own re-sorted, words that no longer match let go) and deleted (back to Not sorted, or a shorter rule); fees and rebates paired the same day, 7 days later but not 8, one to one, stable when an older fee comes in, a rule for fees getting only the one not rebated, unpaired by undoing the rebate's import; January, then rules, then February and a new made-up March export (`tests\fixtures\made-up-ing-mar.csv`) arriving sorted; budget.json and the year files read back with and without the new fields, and their refusals; a line removed with its rules; importing the workbook again keeping the rules for lines it keeps. On screen: the card's offer, problems, Make the rule, Skip, its starting choice; the dialog's tick box, its count and note, a typed-in one making a rule; the chips; the import preview; Settings' add, change (re-sorted), delete (back to Not sorted); a step 6 year paired on opening.

Looked at: in a browser on a spare port with the made-up workbook and exports, in light and dark, against the canvas's Tracking and Settings boards: the card (and its problem), the dialog with the tick box, the import preview, a month with a paired fee, Settings › Sorting rules and a rule's dialog. Fixed from looking: the words and "Sorted as" boxes now side by side, and "Made the rule…" said just under the card rather than at the bottom of the list. Riley's `Documents\RJPACC (dev copy)` and port 5180 untouched.

The review (`/code-review`) found ten points; nine are fixed: editing a typed-in transaction's amount or date made it "by hand", out of its rule's reach (it now stays with its rule unless what it is changes); the dialog's rule could lose Riley's choice when a longer rule already sorts the transaction (now refused, naming that rule); nothing sorted on opening, so step 6's fees showed Not sorted until an unrelated change (now sorted once every year is open); a removed line's dialog said all its transactions go back to Not sorted, when another rule may take some (now says so); an import saved straight away only the years it added to, not a year a pair changed; an older fee brought in later could take a paired fee's rebate (pairs already made now match first); a rule for a line that isn't there, and a pair that isn't Not spending, were read from a file without complaint; and deleting a rule while a year can't be read closed the dialog as if done. Left: if the dialog's rule is made and the transaction's own save is then refused (a year that can't be read), the rule stays; the message at the top says the save wasn't made, and the rule can be deleted in Settings.

Known behaviour: choosing Not sorted by hand for a transaction a rule matches doesn't stick, since the rule sorts every Not sorted one that matches (D62); choose its line, or change the rule.

**Superseded status (2026-12-21):** Step 7 built (log §18, D61–D65): Tracking's "New rule?" card and the transaction dialog's "Also make a rule" make sorting rules, which sort every Not sorted match and every later import; Settings › Sorting rules lists, changes and deletes them; international fees and their rebates pair by themselves; the import preview says what will be sorted. 395 tests and 8 Rust tests. **Waiting on Riley:** try step 7 by hand in the dev copy with a real export (to-dos in `04-open-questions.md`); still open, step 3's and step 0b's tries, and B's pages on the canvas. **Next:** step 8, budget vs actual (`07-build-plan.md` § Step 8), planned in plan mode, effort medium.

## §19: Step 8, budget vs actual (2026-12-21)

Riley: "Plan step 8: budget vs actual". Planning it, Claude read the workbook's Actuals sheet (in the made-up workbook: rows 5 to 43, plan from Periods, year to date over the months marked Yes) and the canvas's Tracking board (a "Budget vs actual · March" card under the transactions: Line, Plan, Actual, and a bar with "137.90 under" or "51.40 over"), and asked four things the build plan didn't settle:

- How mortgage repayments count, since the mortgage isn't a budget line and a transaction could only be Not sorted, a line, Pay, Irregular income or Not spending. Riley: "Add Mortgage as a choice (Recommended)".
- How a quarterly or annual bill is planned month by month, since the workbook spreads it as an average (expecting money set aside to be typed in) and real transactions come in one lump. Riley: "When it falls due (Recommended)".
- Whether marking a month complete also keeps the plan it was compared with. Riley: "Keep that month's plan (Recommended)".
- When the money order's rows (reserve top-up, ETFs, extra repayment, cash left after transfers) come in. Riley: "With step 10 (Recommended)".

**D66. Mortgage is a choice for what a transaction is, beside Pay, Irregular income and Not spending, in its dialog and in sorting rules; budget vs actual's Mortgage row compares what's sorted there with the planned repayment, as the workbook's Actuals row 6 does. It's the household's (D40): a person's view has no Mortgage row.**

**D67. In budget vs actual, a quarterly or annual line with a first due month is planned in full in its due months and 0 in the others (quarterly every three months from its first due month; annual in that month); a line without one, and every weekly, fortnightly or monthly line, plans its monthly average, as the workbook. Pay plans its monthly average. Over a whole year the plan is the same either way.**

**D68. A month is marked complete by hand ("Mark March complete"; any month from tracking start to this one, asking once if any of it is still Not sorted); it then counts in the year to date, and keeps the plan it was compared with (the tracking plan's name, each line's name, group, owner and amount, each income's, the mortgage) in `budget.json`'s `months` list, so a later change to the budget, the tracking plan or next year's budget doesn't rewrite it. Its actual figures still follow its transactions. "Mark not complete" (asking once) lets the plan go, onto the removed list (D52). The format number stays 1: a file without `months` reads as none complete, and no released RJPACC (step 16) exists that could misread the new list or the new kind.**

**D69. Step 8 goes as far as the Actuals sheet's Left before transfers (row 37) and the surplus vs plan per complete month (row 42); the money order's rows (38 to 41, 43) come in step 10, when the reserve ledger has dated entries to read from.**

Riley agreed the plan, with Claude's proposals for the rows: Pay; Irregular income (never planned, D26); Mortgage; each living line; the subscriptions together (as the workbook's one Subscriptions row); each home line; Not sorted (plan 0, counted as spending, as the workbook's "Unplanned costs", so the totals are real money); then Left before transfers (money in less money out), or "Income less spending" in a person's view. Not spending never counts (D29). Ahead is positive when good, as Actuals D. Claude built it:

- **The engine** (`src\engine\actuals.ts`, new): a line's plan in a month (D67), a month's plan from the budget (`monthPlan`), a month's plan against plain actual figures in a view (`compareMonth`), and the year to date (`yearToDate`), each complete month against its own plan.
- **The data** (`src\data\actuals.ts`, new): a month's actuals from the transactions shown, in whole cents until the end (spending by line from any account; pay, irregular income and Not sorted by the account's owner, as Tracking's switch; Mortgage the household's); the plan a month is compared with (the one it kept, or the budget as it is); marking complete and not. `budget.json` gains `months` (D68); `mortgage` joins the transaction and rule kinds.
- **The screens:** the card (`src\ui\BudgetVsActual.tsx`, new) under Tracking's transactions, for the month on screen, with a switch to the year to date ("January to April complete (4 months) · against the Frugal plan", and Left before transfers month by month); Mortgage in the "What it is" and "Sorted as" choices. Pay and Mortgage always show; irregular income and Not sorted when there's some; a line with nothing planned or spent is left out and counted in a note.

Checked: the type check; 429 tests (395 before). **Against Excel:** the made-up workbook's budget with made-up transactions adding up to every monthly figure typed into its Actuals sheet (each as two transactions, plus a Not spending one each month that must not count), January to April marked complete as the sheet has them: every Actuals formula up to Left before transfers (plan a month, actual and ahead year to date, each month's Left before transfers, surplus vs plan) matches Excel's to half a cent, and a check fails if any other formula there isn't compared (the money order's rows, step 10; the labels). By hand: a line's plan in each month (quarterly from February and from November, annual, no due month, weekly, a paused bill); what counts as actual (refunds, Not spending, Not sorted, a person's accounts); the rows' order and ahead; a person's view without the mortgage; a complete month keeping its plan when a line changes, goes, or the tracking plan changes; a line added since; marking not complete; year to date by year and from tracking start; `budget.json` read back with and without `months`, and its refusals; Mortgage in a year file and a rule. On screen: the card's rows and words, marking complete (with and without the Not sorted question) and not, the year to date, a person's view, the account switch note, the months' names with gaps, Mortgage in the dialog, the card hidden while searching.

Looked at: in a browser on a spare port with the made-up workbook, the three made-up exports and eight made-up rules, in light and dark, against the canvas's Tracking board: February's card, January marked complete, the year to date with its month-by-month line, March with Not sorted and the question. Fixed from looking: the bars now line up (the words beside them take the same width on every row). Riley's dev copy wasn't running; port 5180 and its data untouched.

The review (`/code-review`) found six points. Fixed: in a person's view, the note counted Not sorted transactions in the other person's accounts, which the figures don't (marking complete still asks about every account's, as it's the household's month); the card now says it covers every account when Tracking's switch shows one ("a budget line isn't one account's"); complete months with gaps read as a run ("January to April" for January and April; now "January and April"); the note's count of rows left out missed Subscriptions (now Pay and Mortgage always show, and the note counts the budget lines left out). Kept, with the reason: removing a line sends its transactions back to Not sorted in every month (D60), complete months too, so a complete month then shows the line's kept plan against 0 and the spending as Not sorted. Its total doesn't change, and D68 keeps the plan, not the sorting; the line's Remove question now says so. And the format number stays 1, as D68 says.

**Superseded status (2026-12-21):** Step 8 built (log §19, D66–D69): Tracking's "Budget vs actual" card compares each line's plan with what was spent, month by month and for the year to date, with quarterly and annual bills planned in their due months; months are marked complete by hand and keep their plan; Mortgage is a choice for what a transaction is. Matches Excel's Actuals sheet to half a cent on the made-up workbook. 429 tests and 8 Rust tests. **Waiting on Riley:** try step 8 by hand in the dev copy with a sorted month of real transactions (to-dos in `04-open-questions.md`); still open, step 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 9, the bills calendar (`07-build-plan.md` § Step 9), planned in plan mode, effort medium.

## §20: Step 9, the bills calendar (2026-12-21)

Riley: "Plan step 9: bills calendar". Planning it, Claude read the made-up workbook's Bills sheet (rows 5 to 45 copy each Spending and Subscriptions line; D is the tracking plan's amount for a quarterly or annual line, else 0; E to P put it in the months where MOD(month − first due, 3 or 12) is 0; row 46 is each month's total; D47 the year's value still unscheduled) and the canvas's Bills board (a year switch, "Due this month and next", "Not scheduled yet" with "Choose its month", "Bills by month" as bars with "Show as a table", and "When each bill falls"). Claude asked two things the plan and the board didn't settle:

- The board's year arrows, when RJPACC keeps one budget, not one per year, so every year would show the same bills. Riley: "Drop them (Recommended)".
- What's due soon: the board says "Due this month and next", the design notes "what's due in the next few weeks", and a bill has a due month, not a day. Riley: "This month and next (Recommended)".

**D70. Bills shows the budget as it is now, spread across the year, with no year arrows: RJPACC keeps one budget, not one per year, so every year would show the same bills.**

**D71. "Due this month and next" lists every bill due in today's month or the next (December's next is January), as the board draws it; a bill has a due month, not a day. A bill with nothing to pay in the tracking plan isn't due.**

**D72. Each bill is the tracking plan's amount, as Bills column D (the override if set, else Normal); a bill paused in that plan (its override 0) stays in the table as "paused", keeps its months and adds 0 to each, as the sheet's formulas do. Its months follow step 8's rule (one `dueInMonth` for both, D67): quarterly every three months from its first due month, whichever month that is; annual in that month. The view switch shows on Bills as on Budget (a person's own bills and Shared ones, D40); a bill's row opens its line's dialog (D53), and "Choose its month" the first unscheduled one's; each month of the chart is a button, clicked, focused or pointed at, that lists its bills under the chart, with "Show as a table" beside it; the table runs by first due month, then name, with bills without a month last.**

Riley agreed the plan. Claude built it:

- **The engine** (`src\engine\bills.ts`, new): `billsCalendar` (each quarterly or annual line in the view, with its amount each time, whether it's paused, its months and its year; each month's total; the year's scheduled total; and what's unscheduled, the bills with something to pay and no month) and `dueSoon`. Step 8's due-month test moved into `dueInMonth` (`src\engine\actuals.ts`), which both use.
- **The screen** (`src\ui\Bills.tsx`, new), as the board without the year arrows: Due this month and next; Not scheduled yet with Choose its month (Choose their months for several); Bills by month, its bars drawn as HTML buttons so each month can be clicked, reached by Tab and named to a screen reader, its lines at whole-dollar steps, with the chosen month's bills listed under it and a table instead on request; When each bill falls, each row opening the line's own dialog. With no quarterly or annual lines, a card says where bills come from and goes to Budget. App shows it with the view switch.

Checked: the type check; 467 tests (429 before). **Against Excel:** both made-up workbooks, imported as the app imports them: every Bills formula (each row's amount and its twelve months, each month's total, the unscheduled value) matches Excel's to half a cent, and a check fails if any other formula there isn't compared (only the copied names, frequencies and year aren't). By hand: quarterly from January, February, March and November; annual; no due month; the tracking plan's override; a paused bill, and a Normal amount of 0 that isn't one; weekly, fortnightly and monthly lines left out; a person's view; the order; due soon across December into January, without a bill that pays nothing; the same months as budget vs actual for every first due month. On screen: the due list from the pretend date, and December into January; nothing due; Not scheduled yet with one bill and with several, and Choose its month setting it, so the calendar moves; the chart's months by click, focus and pointing (pointing leaves the clicked month chosen); its lines with small bills; the table and back; When each bill falls, its footer, a row opening its line, a paused bill; a person's view; the page with no bills.

Looked at: in a browser on a spare port with the made-up workbook (files kept in memory), in light and dark, against the canvas's Bills board: the page with March as this month, December chosen, the table, Choose its month's dialog, a person's view, and a narrow window. Fixed from looking: the footer's "plus … not scheduled" note was bold. Riley's dev copy wasn't running; port 5180 and its data untouched.

The review (`/code-review`) found six points, all fixed: the chart's chosen month now follows the month when it turns while RJPACC is open, or when the pretend date changes; pointing at a bar shows that month only while the pointer is there, so a clicked month isn't lost on the way to Show as a table; the chart's lines step in whole dollars, so small totals aren't rounded wrongly (a $7 bill gave 0, 3, 5, 8); "paused" means an override of 0 in the tracking plan, not any $0 amount; a bill with nothing to pay isn't counted as unscheduled, so the card can't say "2 bills" over $0; and this section records D70–D72, which the code names.

**Superseded status (2026-12-21):** Step 9 built (log §20, D70–D72): Bills shows the quarterly and annual lines across the year from their first due month, in the tracking plan's amounts: what's due this month and next, what isn't scheduled yet (with Choose its month), a bar for each month's total with its bills listed under it (or as a table), and when each bill falls, each row opening its line. Matches Excel's Bills sheet to half a cent on both made-up workbooks. 467 tests and 8 Rust tests. **Waiting on Riley:** try step 9 by hand in the dev copy, setting your real bills' first due months (to-dos in `04-open-questions.md`); still open, step 8's and step 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 10, the emergency reserve and money order screens (`07-build-plan.md` § Step 10), planned in plan mode, effort medium.

## §21: Step 10, the emergency reserve and money order screens (2026-12-21)

Riley: "Plan step 10: emergency reserve and money order screens". Planning it, Claude read the made-up workbook's Actuals rows 38 to 43 (the reserve top-up, ETF contribution and extra repayment typed in each month, their plan from Periods D38:D40, cash left after transfers as row 37 less the three, and cash left vs plan for each closed month), the Reserve sheet's ledger ("Date or period", cash in, cash out, running balance) and the canvas's Money order board (the investment check as three steps, "This month, step by step", the reserve card, and a ledger with Date, What, In or out and Balance, newest first, the opening balance last). Claude asked three things the build plan didn't settle:

- Where budget vs actual's ETF and extra repayment actuals come from, since RJPACC has no record of them and the workbook has them typed in. Riley: "Sort transactions (Recommended)".
- What counts as a month's reserve top-up when the ledger has a withdrawal that month too. Riley: "Cash in only (Recommended)".
- How an entry is dated, since the workbook's "Date or period" may hold a date or a period like "Jan 2027". Riley: "A day or a month (Recommended)".

**D73. ETF contribution and Extra repayment join what a transaction is (and what a rule sorts as), beside Mortgage (D66): the money order's transfers out of the everyday account. They're the household's (D40), never spending, and not in Left before transfers; budget vs actual's ETF contribution and Extra repayment rows add up what's sorted there (Actuals rows 39 and 40). A transfer into the emergency reserve stays Not spending: the reserve has its own ledger (D74).**

**D74. A month's actual reserve top-up is the ledger's cash in dated in that month (Actuals row 38); a withdrawal lowers the reserve's balance, not the month's top-up, and what it paid for counts in its own budget line. The ledger is typed in on the Money order page, as the workbook's is on its Reserve sheet.**

**D75. A reserve entry has a date, either a day (2027-03-15) or a whole month (2027-03), what it was (optional, up to 80 letters), and cash in or out. From the workbook, an Excel date stays a day and "Jan 2027", "January 2027" or "Sept 2027" a month; anything else is listed in the import preview by its cell and comes in at tracking start's month, its words kept as what it was; a row with no cash in or out isn't an entry. A budget.json from before step 10 (with the workbook's label) is read the same way, so the format number stays 1, as no released RJPACC exists yet (D68's reasoning). The ledger is shown and counted in date order (a whole month before that month's days, the same date in the order made). No entry after today: the ledger holds money that has already moved, as the workbook says. A workbook row with both cash in and out keeps both unless its amount is changed.**

**D76. The Money order page is the canvas's board, for the tracking plan only, and the household's (no view switch): the investment check's three steps with the one it's at marked; this month step by step from the reserve as it is now (the Summary sheet's figures), saying what the ledger already has going in this month; the reserve card with how its target is worked out; and the ledger, with Add an entry and each row opening its entry. In budget vs actual, a month's planned transfers are the money order as it stood when the month began: the reserve counted from the ledger's entries before the month, so typing in a month's own top-up doesn't move that month's plan (the workbook reads the whole ledger, so its plan for every month drops once a top-up is typed in). A month marked complete keeps its planned transfers with the rest of its plan (D68); one marked before step 10 takes them as they stood when it began.**

D76's second half came from the review (below), as a fix; Riley to confirm.

Claude built it:

- **The engine:** a reserve entry has `date` and `what` in place of `label` (`src\engine\types.ts`); `ledgerOrder` (`src\engine\reserve.ts`); budget vs actual's transfer rows and Cash left after transfers, the household's only, with ahead as actual less plan ("larger transfers or more cash left", as Actuals row 44 says), month by month and for the year to date (`src\engine\actuals.ts`). A month's plan carries its planned transfers.
- **The data:** `src\data\reserve.ts` (new): an entry's checks, adding, changing and removing it (removals on the removed list, D52), a month's top-up, and the ledger with its running balance. `budget.json` reads the old label (D75), writes the new shape, and keeps a complete month's transfers; the engine gets the ledger in date order. Budget vs actual's actuals add ETF contributions and extra repayments from the transactions and the top-up from the ledger, and its plans take the transfers as each month began (`src\data\actuals.ts`). The workbook reader dates each ledger row (`src\workbook\budget-inputs.ts`).
- **The screens:** the Money order page (`src\ui\MoneyOrder.tsx`), as the board: no account name in "Emergency reserve", since RJPACC doesn't know which account holds it; the entry's dialog (`src\ui\ReserveEntryDialog.tsx`: A day or A whole month, the date or month, what it was, the amount, In or Out, Delete entry asking first); the reserve card shared with This month (`src\ui\ReserveCard.tsx`); budget vs actual's rows after Left before transfers (Emergency reserve top-up always, ETF contribution and Extra repayment when there's some, then Cash left after transfers) and, in the year to date, cash left against plan month by month; ETF contribution and Extra repayment in What it is.

Checked: the type check; 496 tests (467 before). **Against Excel:** every Actuals formula now, rows 38 to 43 included: with the made-up workbook's own ledger (its January to April cash in is what's typed into row 38), May's typed top-up added as a made-up entry once January to April are complete, and made-up transactions for rows 39 and 40, the plan (B38 to B41), year to date and ahead (C and D), each month's cash left (row 41) and cash left vs plan (row 43) match Excel's to half a cent, and no Actuals formula is left unchecked but the labels. By hand: dates read from the workbook and from an old budget.json (a day, months in words, anything else); the ledger's order and running balance against the engine's; an entry's checks (a real day or month, not after today, an amount, whole cents, what's length); adding, changing and removing; the investment check turning Ready on a top-up that fills the reserve; a month's top-up as cash in only; the transfers against plan, in a person's view (none) and for the year to date; a month's plan unmoved by its own top-up, and the next month Ready; a complete month keeping its transfers, and one from before step 10; the new kinds in a year file and a rule; import dating an undated entry at tracking start's month and leaving out a row with no amounts. On screen: the page at Build reserve, Ready and Funding gap, the Emergency plan's "never", a plan that leaves nothing for the reserve ("paused"), the ledger's rows, adding a top-up and a whole month's withdrawal, changing and deleting an entry, a workbook row with cash in and out, the page with an empty budget, budget vs actual's new rows and their place.

Looked at: in a browser on a spare port with the made-up workbooks and the made-up January export (files kept in memory), in light and dark, against the canvas's Money order board: the page at Build reserve and at Ready, the entry dialog, a withdrawal, a workbook row with cash in and out, a narrow window, and Tracking's budget vs actual (one row sorted as ETF contribution) for January and the year to date. Nothing needed changing from looking. Riley's dev copy wasn't running; port 5180 and its data untouched.

The review (`/code-review`) found eight points, all fixed: typing in a month's top-up changed that month's plan (the workbook's way; now the plan is the money order as the month began, D76); a workbook entry with cash in and out in cents showed its difference as 570.0499999 and couldn't be saved (now worked out in whole cents); a problem the amount box didn't name left Save doing nothing silently (now said by the amount); ledger rows with a month written in ahead but no amounts came in as 0.00 entries (now left out, D75); on the Emergency plan the Ready step said ETFs would start (now says it never invests); "1 months" (now "1 month"); and switching an entry between a day and a whole month lost the month chosen (now kept). One more was left as D68 and D75 have it: the format number stays 1, since no released RJPACC could misread the new shape.

**Superseded status (2026-12-21):** Step 10 built (log §21, D73–D76): the Money order page shows the investment check as three steps, this month's money order step by step for the tracking plan, the emergency reserve against its target, and the reserve ledger with its running balance, where entries are added (a day or a whole month), changed and deleted. Budget vs actual adds the reserve top-up (the ledger's cash in), ETF contributions and extra repayments (transactions sorted as them, two new choices for what a transaction is) and cash left after transfers, matching Excel's Actuals sheet in full on the made-up workbook. 496 tests and 8 Rust tests. **Waiting on Riley:** try step 10 by hand in the dev copy (to-dos in `04-open-questions.md`), and confirm D76's plan as each month began; still open, step 9's, step 8's and step 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 11, the purchase and the settlement switch (`07-build-plan.md` § Step 11), planned in plan mode, effort medium.

## §22: Step 11, the purchase and the settlement switch (2026-12-21)

Riley: "Plan step 11: purchase and the settlement switch". Planning it, Claude read the engine's purchase (every Purchase sheet figure already matched Excel in step 2), the made-up workbook's Purchase sheet and its notes, and the canvas's B boards. The canvas has no Purchase board: its mockups show the app after settlement, with Settings › Data and backups saying "Purchase page · Hidden since settlement · Show it", the reserve ledger's opening row dated at settlement, and the Loan board's "settled 14 Nov 2026". Claude asked three things D6 and D18 didn't settle:

- Where the Purchase page lives until settlement. Riley: "Own menu item (Recommended)".
- What the settlement dialog asks for, since the canvas dates the settlement and the bank's repayment can differ from the workbook's worked-out one. Riley: "Date, loan, cash, rate, repayment (Recommended)".
- What the page is once shown again after settlement. Riley: "Editable, with a note (Recommended)".

**D77. The Purchase page is its own item in the side menu, between Money order and Loan and what-ifs, until settlement; after it, only when shown again from Settings.**

**D78. "Settlement has happened…" asks for the settlement date, the loan balance, the cash kept, the loan's interest rate and its monthly repayment. It starts from the estimates (today, the estimate's loan and cash after settlement, the purchase's rate) and the repayment worked out from the loan and rate over the purchase's term, as Purchase B11 is; until the repayment is typed in, it follows the loan and rate, so only the bank's figure needs typing if it differs. A date after today, an amount below 0 or finer than cents, a rate outside 0 to 100%, or a loan with no repayment is refused by its box. From then on the loan, its repayment (the mortgage in every plan, Periods and budget vs actual's plan) and the emergency reserve's opening balance are the settlement's (D18); net worth (step 14), the schedule (step 12) and the rest read the same "loan in use".**

**D79. Once settled, the Purchase page leaves the menu; Settings › Data and backups shows the settlement (Change, and "Settlement hasn't happened", which asks first and gives back the estimates and the page) and the page's row, "Hidden since settlement · Show it" or "Shown in the menu, with the estimates · Hide it". Shown again, the page still changes the estimates, as a what-if, under a note that RJPACC counts with the settlement's figures.**

**D80. Claude's proposals, agreed with the plan: once settled, the investment check's first step is "Settled", done whatever the estimates say (otherwise a stale estimate could hold the money order at Funding gap for ever); importing the workbook again replaces the estimates and keeps the settlement, which is Riley's, not the workbook's; a budget.json from before step 11 has no settlement and is read as "not yet", so the format number stays 1 (D68's reasoning).**

Claude built it:

- **The engine:** a `Settlement` in the inputs; `loanInUse` (`src\engine\purchase.ts`) gives the loan counted with, the settlement's or the estimates', with whether the money order may go on; `runBudget` keeps `purchase` as the estimates (the Purchase page's) and adds `loan`, which the expenses, Periods and the reserve read; `investmentCheck` takes "funded" as a yes or no; budget vs actual's planned mortgage is the loan in use's (a complete month keeps its own, D68).
- **The data:** `purchase.settlement` in `budget.json` (with whether the page is shown), read and checked; `src\data\purchase.ts` (new): changing the estimates, the settlement's checks, settling, changing, taking it away, showing the page, and the rate as a percentage and back; the import keeps the settlement; a settlement makes the budget not empty.
- **The screens:** the Purchase page (`src\ui\Purchase.tsx`): the funding check with what it means (Funded; Shortfall with each part; Check inputs naming what's blank or out of range), the maximum price with the way to Settings, and the sheet's three parts as cards with their boxes (saved when left, as Settings' figures) and worked-out figures; the settlement dialog (`src\ui\SettlementDialog.tsx`); Settings' rows; Money order's "Settled" step, the opening row dated at settlement, and "Open the Purchase page" from a funding gap; the words on This month, Budget and the import's warning.

Checked: the type check; 542 tests (496 before). The page shows the made-up workbook's Purchase figures (B6 to B29) as Excel stored them, to the cent. By hand: the loan in use before and after settlement in every plan, Periods, the reserve's opening, balance, running balance and target (the new repayment in the Emergency total, D19), the investment check, a Shortfall and blank estimates settled; budget vs actual's mortgage and a complete month's; `budget.json` with and without a settlement and from before step 11, and its six refusals; each of the dialog's refusals; settling, changing, taking away, showing and hiding; the import keeping it; the rate's percentage both ways. On screen: the page's figures and boxes, a change saved only when the box is left, blank and out-of-range boxes, words in a box; the dialog's starting figures and the repayment following until typed; Save, the menu and Money order after it; Settings' rows, Show it, Hide it, Change and taking it away.

Looked at: in a browser on a spare port with the made-up workbook (files kept in memory), in light and dark: the page at Funded, Shortfall and Check inputs, the dialog, Money order after settlement, Settings' rows, the page shown again with its note, and a narrow window. Fixed from looking: the settlement's figures in Settings and the note were rounded to whole dollars ($12,501 for $12,500.50 typed); now to the cent. Riley's dev copy was running on port 5180; it and its data were left untouched (the check used port 5199).

The review (`/code-review`) found four points. Fixed: leaving a rate box without typing could rewrite a rate that doesn't come back exactly from its percentage (now nothing changes unless it's typed over, in the page and the dialog); with a reserve entry dated before settlement, the dated opening row (always last) put the dates out of order (now it says "At settlement" then); a Shortfall made of parts under half a cent each read "Short by $0: ." (now each part above 0 is named, to the cent). Left for Riley (Q22): budget vs actual plans the repayment in every month, months before settlement too, as it did before this step.

While step 11 was being built, Riley added to the plan: "We also need to add tracking for superannuation and projections for years going forward. Please add that to the build plan."

**D81. Superannuation joins the first version: tracking each person's super (D24, D27) and projecting it for the years ahead, as step 15b, after the ETF projections (step 15) and before the installer (step 16). What's tracked, how far ahead, on what assumptions, and whether "projections for years going forward" covers super only or the household's whole position, are settled when the step is planned (Q23).**

**Superseded status (2026-12-21):** Step 11 built (log §22, D77–D80): the Purchase page shows and changes the purchase's estimates, with the funding check saying what it means; "Settlement has happened…" records the date, loan, cash kept, rate and repayment, after which RJPACC counts with them (the mortgage, the reserve's opening balance, the investment check) and the page leaves the menu; Settings shows the settlement, changes or takes it away, and shows the page again. 542 tests and 8 Rust tests. Superannuation tracking and projections added to the plan as step 15b (D81). **Waiting on Riley:** try step 11 by hand in the dev copy (to-dos in `04-open-questions.md`); answer Q22 (the mortgage before settlement in budget vs actual); still open, step 10's, 9's, 8's and 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 12, the loan schedule and redraw (`07-build-plan.md` § Step 12), planned in plan mode, effort high.

## §23: Step 11 fix round, the mortgage before settlement (2026-12-21)

Riley, on Q22: "Yes to Q22, plan $0 before settlement".

**D82. In budget vs actual, a month before the settlement's month plans no mortgage and no extra repayment: there was no loan yet. From the settlement's month on, the month plans the loan's repayment. Until settlement is recorded there's no date to go by, so every month plans the loan's repayment, as before. The rule is applied as a month's plan is read (`planFor`), so it also reaches months marked complete before settlement could be recorded; what they kept stays unchanged underneath (D68), and comes back if the settlement is taken away.**

That last part differs from Q22's proposal, which said a month already marked complete keeps its plan. The review (`/code-review`) pointed out that the months before settlement are exactly the ones marked complete before settlement can be recorded (it can't be dated after today): keeping their plan would have left every one of them showing a repayment planned and nothing paid. Riley to confirm.

Built: `planFor` (`src\data\actuals.ts`) with `beforeSettlement`; the comments on the planned mortgage. Checked: the type check; 544 tests (542 before): no settlement (every month plans the estimate), settled mid-February (December and January 0, February and March the settlement's repayment, the rest of January's plan unchanged), January marked complete before settling (0, its extra repayment 0, what it kept unchanged, the estimate back once the settlement is taken away), and marked complete after settling. No screen changed, so nothing new to look at: budget vs actual shows the plan it's given.

The review's other points: the settlement's own month plans the full repayment, though a bank's first repayment usually comes about a month after settlement (Q22's proposal said "from that month on", kept; Riley to say if the first repayment's month should be the one); and the reserve top-up and ETFs in months before settlement still plan what the money order says (Q24).

**Superseded status (2026-12-21):** Step 11 built (log §22, D77–D80) and its fix round (log §23, D82): the Purchase page shows and changes the purchase's estimates; "Settlement has happened…" records the date, loan, cash kept, rate and repayment, which RJPACC counts with from then on, and the page leaves the menu; Settings shows the settlement, changes or takes it away, and shows the page again; budget vs actual plans no mortgage or extra repayment before the settlement's month. 544 tests and 8 Rust tests. Superannuation tracking and projections added to the plan as step 15b (D81). **Waiting on Riley:** try step 11 by hand in the dev copy (to-dos in `04-open-questions.md`); confirm D82's reach to months already complete; Q24; still open, step 10's, 9's, 8's and 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 12, the loan schedule and redraw (`07-build-plan.md` § Step 12), planned in plan mode, effort high.

## §24: Step 11 fix round, no transfers before settlement (2026-12-21)

Riley, on §23's two questions (D82 reaching months already complete, and Q24): "Yes to complete months showing $0; no transfers before settlement".

D82 stands as built, months already complete included.

**D83. In budget vs actual, a month before the settlement's month plans no transfers at all: no reserve top-up, no ETF contribution, no extra repayment (with no mortgage, D82). Before settlement there's no loan, the reserve only opens at settlement, and what's left goes toward the purchase. Like D82, it's applied as a month's plan is read, months already complete included, and lifts if the settlement is taken away. The Money order page and This month, which show the money order as it is now, are unchanged.**

Built: `planFor` (`src\data\actuals.ts`). Checked: the type check; 544 tests: a month before settlement plans 0 for each transfer (a complete one too, what it kept unchanged underneath), the settlement's month and later the money order's transfers worked out with the settlement's repayment, the month's pay and lines unchanged. The review (`/code-review`) found only this section and stale wording missing, both done here.

**Superseded status (2026-12-21):** Step 11 built (log §22, D77–D80) and its two fix rounds (log §23 and §24, D82, D83): the Purchase page shows and changes the purchase's estimates; "Settlement has happened…" records the date, loan, cash kept, rate and repayment, which RJPACC counts with from then on, and the page leaves the menu; Settings shows the settlement, changes or takes it away, and shows the page again; budget vs actual plans no mortgage and no transfers before the settlement's month, months already complete included. 544 tests and 8 Rust tests. Superannuation tracking and projections added to the plan as step 15b (D81). **Waiting on Riley:** try step 11 by hand in the dev copy (to-dos in `04-open-questions.md`); still open, step 10's, 9's, 8's and 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 12, the loan schedule and redraw (`07-build-plan.md` § Step 12), planned in plan mode, effort high.

## §25: Step 12, the loan schedule and redraw (2026-12-22)

Riley: "Plan step 12: loan schedule and redraw". Planning it, Claude read the made-up workbook's Redraw and Schedule sheets (the Schedule mapped in step 1, `06-spreadsheet-map.md` §5) and the canvas's Loan board ("Loan and what-ifs": the balance, rate, repayment and payoff date; "What if I pay extra?" with three boxes, the payoff date and interest saved, and a chart of the balance with and without the extras). Claude asked three things the build plan and the board didn't settle:

- How the loan's months are dated, since the workbook counts month numbers ("redraw in month 18") and the board shows dates ("Paid off Sep 2047"). Riley: "Dates once settled (Recommended)".
- How the page lays out the Redraw sheet's nine boxes, since the board shows three. Riley: "Board + Starting point (Recommended)".
- How Redraw's three overrides are tested, since both made-up workbooks leave them blank, as Riley's does. Riley: "Set them in the Ready workbook (Recommended)".

**D84. Once settled, the loan's months have dates: month 1 is the first repayment, the month after settlement, and each repayment falls on the settlement's day of the month (a shorter month's last day). Before settlement there's no date, so months are the workbook's numbers ("month 18", "after 20 years"). A later balance typed in carries the month it's as at (not before the settlement's, not after this month); the schedule then starts the month after it, and the months left default to what's left of the purchase's term. "Redraw in" and "Look at" are picked as months once settled and kept as their numbers from month 1; when month 1 moves (a later balance or its month, or the settlement's date corrected), the numbers move with it so each stays on the month picked, and one that would fall before month 1 is cleared.**

**D85. The Loan and what-ifs page is the board's, with the rest of the Redraw sheet around it: the four figures (the balance as scheduled today, the rate, the repayment, when it's paid off as scheduled); "What if I pay extra?" with Extra each month, One redraw and Redraw in, the tinted line (paid off, how much sooner, interest saved), the Redraw sheet's other results and the chart of the balance as scheduled and with the extras, which "Show as a table" swaps for the schedule by year or every month; "At a month you choose" (the debt and redraw left then); and "Starting point" with Redraw available now, A later balance (and its month, once settled), Months left and the Lender's minimum repayment, each blank saying what it's worked out from. Boxes are saved when left, as the Purchase page's. Rates and levies join the page in step 13.**

**D86. The Ready made-up workbook also sets Redraw's three overrides (a later balance, a lender's minimum and months left; made-up figures), so every Redraw branch is tested against Excel: the base workbook with them blank, the Ready one with them set. This amends D36: the two workbooks differ in the reserve ledger and Redraw's overrides.**

**D87. Claude's proposals, agreed with the plan: once settled, the schedule starts from the settlement's loan and rate and pays the bank's repayment (D78), unless a lender's minimum, a later balance or months left are typed, when it's worked out as the workbook's is; the term is the purchase's (the settlement doesn't ask for one), and a blank term is said on the page (the workbook's schedule then runs a single month); the redraw available is typed in, not worked out from tracking's extra repayments (the lender's figure is the one that counts); the what-if's extra each month stays apart from the money order's planned extra repayment, as the workbook's note says ("This does not commit monthly budget funds"); the whole workbook import now brings the Redraw sheet in too (replacing it, D50), and the page offers it once for a budget imported before step 12 (D49), until it's brought in, declined, or a box is typed in; a box holds an amount from 0 or a whole number of months from 1 to 360, and a workbook cell that's neither is listed and left blank (a 0 month is the workbook's "not set"); a budget.json from before step 12 has no what-if and reads as all blank, so the format number stays 1 (D68's reasoning); the Schedule sheet's Investing columns (L to P) wait for step 15.**

Riley agreed the plan, and Claude built it:

- **The made-up workbook:** `inputs.json`'s Ready variant sets Redraw B5, B9 and B15; `npm run made-up-workbook` remade both files with its own hidden Excel (6,844 formulas each, no errors) and the leak check passed. Riley's own Excel, open at the time, was left alone. Only Redraw and Schedule columns B to K change in the Ready file.
- **The engine:** `src\engine\loan.ts` (new): where the schedule starts (Redraw B6, B8, B10 and month 1's date), the 360 months of columns B to K with Excel's rounding, the Redraw sheet's results (B17 to B25) and when each copy is paid off, the balance as scheduled today, and month numbers to dates and back. `runBudget` adds `schedule`, from the loan in use.
- **The data:** `budget.json` gains `loan` (the nine boxes and whether the page has offered the workbook's figures), read and checked; `src\data\loan.ts` (new): each box's checks, changing them (keeping picked months on their months), declining and taking the offer; `changeSettlement` keeps them too. The workbook reader reads Redraw's inputs (`readRedraw`), the import's layout check has Redraw's eight labels, and `redrawFromWorkbook` reads Redraw alone for the offer.
- **The screens:** `src\ui\Loan.tsx` (the page) and `src\ui\LoanChart.tsx` (the chart, its pointer and keyboard readout, the payoff dot and label, and the table by year or every month); the import's preview says the Redraw sheet comes in.

Checked: the type check; 616 tests (544 before). **Against Excel:** every Schedule cell in columns B to K (3,600 a workbook) and Redraw B6, B8, B10 and B17 to B25 match Excel's stored results to a millionth of a dollar in both made-up workbooks, the overrides blank and set, and both payoff months follow from Excel's columns D and J. By hand: every box blank, a 0% rate, a lender's minimum too small ("Check term"), no loan, a redraw capped by what's available, one asked for after payoff, an inspection month past the term, Excel's rounding; once settled, the bank's repayment, dates from the month after settlement, a later balance's month (and one before a corrected settlement), the balance today on the repayment's day (the 31st in February too), a blank term. The data's checks and refusals, a file from before step 12, the import bringing Redraw in and replacing it, the offer once, picked months kept when month 1 moves. On screen (happy-dom): the page's figures as Excel's, boxes saved when left, refused boxes, the blanks' hints, the table both ways, the page settled, a picked month saved when left, the offer brought in, refused and declined.

Looked at: in Edge on a spare port with the made-up workbook (files kept in memory), in light and dark, against the canvas's Loan board: before and after settlement, the chart with its pointer readout, the table by year and every month, Starting point with a later balance, and the window at its narrowest (900 px). Fixed from looking: the payoff's label crossed the dashed line (now raised above both lines with a thin leader to its dot, and "after 20 years" before settlement); the chart's top grid line sat well above the loan (now about five lines); "what-if" in Starting point's text had a wide hyphen (Inter's tabular figures; now plain there); month numbers in the table now start with a capital. A month box typed only partly (Edge reports it as blank) now says "A whole month" and saves nothing; Edge itself won't take a month outside the box's range from the keyboard. Riley's dev copy wasn't running; port 5180 and its data untouched (the check used port 5199).

The review (`/code-review`) found nine points, all fixed: a later balance's month could fall before a settlement corrected to later (now counted from the settlement's month); a settled loan with a blank purchase term quietly scheduled one month (now said on the page, with where to fill it in); picked months moved to other calendar months when month 1 moved (now kept, D84); the month box saved a blank while a month was half typed (now saved when left, and a partial month is held); a 0 in the workbook's month cells was listed as a problem (it's the workbook's "not set"); the chart's readout gave the redraw at the start as 0 (now the redraw available); a month before the first repayment was refused in month numbers (now "From Mar 2027, the first repayment"); the balance today counted this month's repayment from the 1st (now from the settlement's day); the chart's first year label was month 1's year, not the start's.

Left for Riley (Q25): budget vs actual plans the full repayment in the settlement's own month (D82), while the schedule's first repayment is the month after.

**Superseded status (2026-12-22):** Step 12 built (log §25, D84–D87): Loan and what-ifs shows the loan's balance today, rate, repayment and payoff date; "What if I pay extra?" with an extra each month and one redraw, how much sooner it's paid off and the interest saved, and a chart of the balance (or the schedule as a table); the debt and redraw at a month chosen; and the Redraw sheet's starting point. Once settled it counts from the settlement, with dates. The whole import brings in the Redraw sheet, and the page offers it once. Every Schedule and Redraw figure matches Excel in both made-up workbooks, the Ready one now with Redraw's overrides set. 616 tests and 8 Rust tests. **Waiting on Riley:** try step 12 by hand in the dev copy and look over the remade Ready workbook (to-dos in `04-open-questions.md`); Q25; still open, step 11's, 10's, 9's, 8's and 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 13, interest rates and strata levies (`07-build-plan.md` § Step 13), planned in plan mode, effort medium.

## §26: Step 12 fix round, the settlement's own month (2026-12-22)

Riley, on Q25: "Q25: yes, plan the first repayment the month after settlement".

The review (`/code-review`) then pointed out that the settlement's month still planned the money order's transfers, worked out with the repayment taken off, an extra repayment included, though the loan schedule has no repayment or extra until the month after. Claude asked what that month should plan. Riley: "No extra; rest as cash (Recommended)".

**D88. In budget vs actual, the first planned repayment is the month after settlement, as the loan schedule's month 1 is (D84): the settlement's own month plans no mortgage and no extra repayment. Its reserve top-up and ETFs are the money order's, as D83 leaves them (that covers only the months before), so the repayment not made shows as planned cash left after transfers, where it really stays. Like D82, it's applied as a month's plan is read, months already complete included, and lifts if the settlement is taken away.**

Built: `planFor` and `beforeFirstRepayment` (`src\data\actuals.ts`); the comments on the planned mortgage and transfers. Checked: the type check; 616 tests: settled mid-February, January and February plan no mortgage and March the repayment; February plans the money order's top-up and ETFs and no extra repayment; a settlement on the 31st of January, its first repayment February's; February marked complete before settling keeps its top-up and ETFs, plans no repayment or extra, and gets the repayment back when the settlement is taken away. No screen changed, so nothing new to look at: budget vs actual shows the plan it's given. The review's other points (the docs, stale comments, the complete month's test) are done here.

**Status (2026-12-22):** Step 12 built (log §25, D84–D87) and its fix round (log §26, D88): Loan and what-ifs shows the loan's balance today, rate, repayment and payoff date; "What if I pay extra?" with an extra each month and one redraw, how much sooner it's paid off and the interest saved, and a chart of the balance (or the schedule as a table); the debt and redraw at a month chosen; and the Redraw sheet's starting point. Once settled it counts from the settlement, with dates from the month after; budget vs actual's first planned repayment is that month too. The whole import brings in the Redraw sheet, and the page offers it once. Every Schedule and Redraw figure matches Excel in both made-up workbooks. 616 tests and 8 Rust tests. **Waiting on Riley:** try step 12 and the settlement's month by hand in the dev copy, and look over the remade Ready workbook (to-dos in `04-open-questions.md`); still open, step 11's, 10's, 9's, 8's and 7's tries, step 3's and step 0b's, and B's pages on the canvas. **Next:** step 13, interest rates and strata levies (`07-build-plan.md` § Step 13), planned in plan mode, effort medium.
