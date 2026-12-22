# RJPACC explainers

What's particular to this project, in plain words.

<!-- contents -->
**Contents**

- [How Claude's rules files stack up](#how-claudes-rules-files-stack-up)
- [How the hooks know which workspace they're in](#how-the-hooks-know-which-workspace-theyre-in)
- [An installed app built with web technology](#an-installed-app-built-with-web-technology)
- [Testing the maths against the workbook itself](#testing-the-maths-against-the-workbook-itself)
- [Inside an .xlsx](#inside-an-xlsx)
- [The made-up workbook](#the-made-up-workbook)
- [How a script drives Excel](#how-a-script-drives-excel)
- [The money order in the spreadsheet](#the-money-order-in-the-spreadsheet)
- [The engine](#the-engine)
- [Why the engine doesn't round](#why-the-engine-doesnt-round)
- [How a loan repayment is worked out](#how-a-loan-repayment-is-worked-out)
- [Named colours (design tokens)](#named-colours-design-tokens)
- [The app's two halves, in the files](#the-apps-two-halves-in-the-files)
- [The dev copy](#the-dev-copy)
- [How "Match Windows" follows Windows](#how-match-windows-follows-windows)
- [Where the data lives, and why the screens never name a path](#where-the-data-lives-and-why-the-screens-never-name-a-path)
- [Saving safely, and the previous copy](#saving-safely-and-the-previous-copy)
- [Saving by itself (and "debouncing")](#saving-by-itself-and-debouncing)
- [A file that isn't right](#a-file-that-isnt-right)
- [The content security policy](#the-content-security-policy)
- [Choosing a file without giving RJPACC the folder](#choosing-a-file-without-giving-rjpacc-the-folder)
- [How the import checks itself against the workbook](#how-the-import-checks-itself-against-the-workbook)
- [Importing again, and keeping the links](#importing-again-and-keeping-the-links)
- [Blank and zero in the plans](#blank-and-zero-in-the-plans)
- [How a removal is remembered](#how-a-removal-is-remembered)
- [Periods: a week, a fortnight, a month, a year](#periods-a-week-a-fortnight-a-month-a-year)
- [Reading a CSV file](#reading-a-csv-file)
- [Money in whole cents](#money-in-whole-cents)
- [Recognising a row already imported](#recognising-a-row-already-imported)
- [Undoing an import](#undoing-an-import)
- [How a sorting rule matches](#how-a-sorting-rule-matches)
- [Hand beats rule, and sorting from scratch](#hand-beats-rule-and-sorting-from-scratch)
- [Fees and their rebates](#fees-and-their-rebates)
- [Budget vs actual, and planning a bill when it falls due](#budget-vs-actual-and-planning-a-bill-when-it-falls-due)
- [Why a complete month keeps its plan](#why-a-complete-month-keeps-its-plan)
- [The bills calendar, and how it reads the Bills sheet](#the-bills-calendar-and-how-it-reads-the-bills-sheet)
- [The reserve's ledger, and a month's planned transfers](#the-reserves-ledger-and-a-months-planned-transfers)
- [What settlement changes](#what-settlement-changes)
- [The loan schedule and the redraw what-if](#the-loan-schedule-and-the-redraw-what-if)
- [The rate and levy what-ifs](#the-rate-and-levy-what-ifs)
- [Net worth and equity, and a chart that doesn't start at 0](#net-worth-and-equity-and-a-chart-that-doesnt-start-at-0)
- [ETF projections, and ETFs first or loan first](#etf-projections-and-etfs-first-or-loan-first)
- [Super: the guarantee, the contributions tax, and today's dollars](#super-the-guarantee-the-contributions-tax-and-todays-dollars)
- [How an offset saves interest](#how-an-offset-saves-interest)
- [The ING exports folder](#the-ing-exports-folder)
- [Installing RJPACC, and its versions](#installing-rjpacc-and-its-versions)
<!-- /contents -->

## How Claude's rules files stack up

Claude reads `CLAUDE.md` files from the folder it's opened in and every folder above it, plus one in your user folder:

1. `C:\Users\RILEY\.claude\CLAUDE.md`: read in **every** folder. How you like to work, the laptop's traps.
2. `C:\RJP_Development\CLAUDE.md`: read in every personal project (it's above them all).
3. `C:\RJP_Development\DEV_RJPACC\RJPACC\CLAUDE.md`: this project only.

They add together; the closer one wins if they disagree. That's why the project had to move out of `C:\FJA_Development`: anything under it would also load the FJA rules (titleblocks, the drafters, FJA naming). Your preferences moved to the user-level file so both workspaces get them from one place, and a change there reaches every project (D2).

## How the hooks know which workspace they're in

The commit check and the session-start summary are **hooks**: small programs that Claude Code runs at set moments (before a command, when a session starts), listed in your Claude settings. They run in every folder, so each one looks at the folder path first and does nothing outside the workspaces it knows. On 2026-12-18 they learnt `C:\RJP_Development` (D2): the session-start one reads `RJP_DOCS\PROJECTS.md` here instead of FJA's, and the commit check also asks about bank-style files here, because a CSV in this workspace is most likely a real bank export. (In FJA, CSVs are often real source files, such as FJALSP's layer standards, so it doesn't ask there.)

## An installed app built with web technology

An app like FJAMNG is two parts in one installer (D8). The **screens** are an ordinary web page (HTML, CSS and JavaScript, here written with React), the same kind of thing a website is made of. The **shell** (Tauri) is a small program that opens a window, shows that page inside it using the web view built into Windows (Edge's engine, WebView2), and does what a web page isn't allowed to: read and write files on the PC, open file pickers, make the installer. Because the screens are just a web page, the same screens can run inside a phone app later: Tauri 2 builds Android and iOS apps from the same project (checked in Tauri's docs, 2026-12-18). Only the shell's phone-specific parts would be new.

## Testing the maths against the workbook itself

An `.xlsx` file is a zip of XML files. Each formula cell stores two things: the formula (`=B5-B9`) and the **cached result** Excel worked out the last time it saved (`591.09…`). So a workbook that Excel has just recalculated and saved holds both the inputs and Excel's own answers. RJPACC's tests use this (design §9): a script swaps every input in a copy of the workbook for a made-up one and has Excel recalculate and save it. The tests then feed the same made-up inputs to RJPACC's engine and check that each figure matches Excel's cached answer, to within half a cent. If they agree on made-up figures, the engine is doing the same sums as the workbook, without Riley's real figures ever going into the repo.

"Within half a cent" because computers store most decimals approximately (0.1 can't be written exactly in binary), so two correct calculations done in a slightly different order can differ in the 12th decimal place. Anything under half a cent rounds to the same displayed amount.

## Inside an .xlsx

Rename any `.xlsx` to `.zip` and open it: it's a folder of XML text files (step 1, D38).

- `xl/workbook.xml` lists the sheets in tab order; `xl/_rels/workbook.xml.rels` says which file holds each (`xl/worksheets/sheet3.xml` is Spending).
- Each sheet file has a `<c>` element per cell that holds something: `<c r="C5" s="12"><v>165</v></c>` is the number 165 in C5, drawn in style 12 (`xl/styles.xml` says style 12 is the light blue input fill). A formula cell has both: `<c r="F5"><f>C5*52/12</f><v>715</v></c>`. The `<v>` beside a formula is the **stored result**: what Excel worked out when it last saved.
- Text is usually kept once in `xl/sharedStrings.xml` and cells point at it by number (`t="s"`), so a word used 500 times is stored once; text can also sit in the cell itself (`t="inlineStr"`).
- When a block of cells has the same formula filled down, Excel may write it once, as a **shared formula**, and give the other cells only its number. Their own formulas are worked out by moving the references, as filling down does: `C5*$B$1` becomes `C7*$B$1` two rows down, since `$` pins what it's in front of.
- Rules for what may be typed in a cell (**data validation**, e.g. "a whole number from 1 to 30", or the drop-down of frequencies) and colouring rules (**conditional formatting**) are in the sheet file too, after the cells.

Riley's workbook was first written by a Python script (openpyxl), not saved by Excel, so its formulas had **no stored results**: Excel works them out when it opens the file. That's why the made-up workbook has to go through Excel. Riley's own copy has been saved in Excel since (step 4 found its stored results, log §15), which lets the import compare its figures with them ("How the import checks itself against the workbook").

RJPACC's reader (`src\workbook\xlsx.ts`) unzips the file with **fflate** (a small library that unzips in any JavaScript, Node or the app's window) and reads these XML files with simple text scanning, since Excel's XML is regular. It gives every cell's value and formula, by sheet and address.

## The made-up workbook

The tests need Excel's own answers for a budget, but Riley's real figures must never go into git. So `npm run made-up-workbook -- "<the real workbook>"` makes made-up copies (D36–D39):

1. It reads the real workbook and lists everything of Riley's: every input (light blue, or with a validation rule), every line name, every note holding a figure or naming a line, any figure written into a formula, and validation limits that aren't the template's own. `--list` prints that list, with the amounts masked ("whole number, 6 digits").
2. `scripts\made-up-workbook\inputs.json` must replace every one of them, or say why it's kept ("the calendar year", "template wording"). Its invented budget is a single person's $545,000 flat with Frugal as the tracking plan. `base` makes `made-up-budget.xlsx` (the investment check says Build reserve); `ready` adds one reserve top-up on top for `made-up-budget-ready.xlsx` (it says Ready), so both branches of the money order get tested.
3. Excel fills a copy, recalculates and saves it (next section). The script then takes out who saved it (the Office user name and company Excel writes into `docProps`) and where (the folder Excel records in `workbook.xml`).
4. **The leak check** looks through everything in each saved file: every cell's value, stored result and formula; charts; properties; validations and colouring rules, both their text and their attributes. It fails on any input still holding its real value (zero, blank and list choices aside); any real figure of 100 or more, or with more than two decimals (a rate), anywhere, unless the template itself uses that number (360 months, the 0.005 tolerance); any real line name or rewritten note (as a whole word, any case); the Office user's name; a folder path; or a file inside the workbook it can't read. It names where (`Reserve!B21: a real figure`), never what.
5. Only when both files pass are they written to `tests\fixtures\`. Otherwise nothing is written, the old files are deleted, and the temporary copy of the real workbook is removed however the script ends.

The check was proved by putting a real input and a real name back on purpose: it caught both (and the name again in Bills, which repeats it by formula). It also caught honest accidents: four invented values that happened to equal Riley's, and "Local council rates", which contains a real line name.

Why figures under 100 aren't searched for across the file: small numbers (12, 30, 52, 45…) turn up everywhere by chance, so every run would fail. They're checked where it counts instead: no input may keep its real value.

The tests (`tests\made-up-workbook.test.ts`) read the made-up files through `tests\helpers\made-up.ts`: `madeUp().input('Spending!C5')` for a typed-in value, `.result('Summary!B15')` or `.figure(…)` for Excel's answer. Step 2's engine tests compare against those.

## How a script drives Excel

Windows programs can offer their insides to other programs through **COM** (Component Object Model), a Windows standard from the 1990s. Excel offers everything you can do by hand: open a workbook, write a cell, recalculate, save. PowerShell can use COM directly (`New-Object -ComObject Excel.Application`), so `scripts\made-up-workbook\excel-fill.ps1` does the Excel part, and `make.ts` (Node) does the rest.

- `New-Object` starts a **new, separate Excel** of its own, hidden, with its messages and macros turned off. Riley's open Excel windows are a different program running and are never touched.
- Calculation is switched to manual while about 480 cells are written, so Excel doesn't recalculate 6,844 formulas after each one; then a full recalculation, and save.
- Text is written with a leading apostrophe (`'Jan`), Excel's sign for "this is text": without it Excel would turn "Jan" or "May 2027" into a date. The apostrophe isn't part of the value.
- Excel can't change a validation limit in place, so the price's rule is read, deleted and added back with the made-up limit.
- Afterwards it closes the workbook, quits Excel and releases its COM handles. It writes down Excel's process ID at the start, so if Excel doesn't close (or the script is stopped after 5 minutes), that one Excel is stopped by its ID and no other.

It runs in Windows PowerShell 5.1 started by Node, with the `PSModulePath` setting removed: one inherited from PowerShell 7 stops 5.1 loading its own commands (a trap on this laptop).

## The money order in the spreadsheet

The heart of the workbook (Summary) is a fixed order for spare money each month. Pay minus costs is what's left. Then: keep the cash buffer; top up the emergency reserve until it covers N months of Emergency-plan spending; only then put money into ETFs; then extra loan repayments. It's a **waterfall**: each step only gets what the step before leaves over. The app will keep this order (D7 part 3); the details are in `06-spreadsheet-map.md` § 1.

## The engine

`src\engine\` is all of RJPACC's maths and nothing else (step 2, design §1). Each part is a **pure function**: given the same inputs it always gives the same answer, and it reads no files, shows nothing and changes nothing. `runBudget(inputs)` takes the budget (people, incomes, lines, settings, the purchase, the reserve ledger) and returns every figure the workbook's Spending, Subscriptions, Summary, Purchase, Reserve and Periods sheets would show.

Why it's kept apart: a figure can only be wrong in one place, and that place can be tested on its own, quickly (the engine's tests run in a fraction of a second, with no window). The screens (step 5) only show what `runBudget` returns; they never add anything up themselves. When a figure looks wrong on screen, the test list says whether the maths has been proved against Excel, which narrows the search to the screen or the inputs.

The engine matches the workbook's quirks on purpose (D10): an override that's blank follows Normal but a zero pauses the cost; subscriptions are added up as yearly totals and then divided by 12; the purchase is "Funded" if the gap is under half a cent. Where it differs from the workbook, the difference is a decision: a person's view has totals only (D40), and the Periods sheet's "Unplanned costs" row, always 0 in the template, isn't there.

**Reading the workbook's inputs** (`src\workbook\budget-inputs.ts`) is the bridge from Excel to the engine: it reads the blue cells, as the workbook's own formulas would see them (D42). If a cell holds text where a figure belongs, Excel's sums treat it as blank, and so does the reader, but it also notes the cell's address so step 4's import preview can point at it.

## Why the engine doesn't round

A computer stores most decimal amounts approximately: 0.1 is really 0.1000000000000000055…, because it works in binary, where a tenth can't be written exactly (as a third can't in decimal: 0.333…). So a supermarket line of $140 a week is $606.666666666666… a month, and adding many such figures gives answers like 1882.7100000000003 rather than 1882.71.

Excel works the same way. If the engine rounded each figure to cents as it went, its totals would drift from Excel's by a cent here and there, and the tests couldn't tell a real mistake from rounding. So the engine keeps every figure unrounded and works things out in the same order as the workbook's formulas (D42); its answers then match Excel's to within a millionth of a dollar (the tests' limit; in practice far closer). Only the screens round, when a figure is shown, as Excel's cell formatting does. Money that has actually moved (transactions, from step 6) is different: it's kept in whole cents, since a bank never deals in fractions of one.

## How a loan repayment is worked out

The repayment on Purchase is Excel's `PMT`: the fixed monthly payment that pays a loan off exactly by the end of its term, covering each month's interest and some of what's owed (principal and interest). With `P` the loan, `r` the monthly rate (the yearly rate ÷ 12) and `n` the number of months:

  payment = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1)

Early on most of the payment is interest, since the debt is large; as the debt shrinks, more of the same payment goes to the principal. At 6% a year, a $300,000 loan over 30 years is $1,798.65 a month. If the rate is 0 there's no interest, and the payment is simply the loan ÷ the months. Excel writes `PMT` as a negative number (money going out), which is why the workbook's formula has a minus in front: `-PMT(B7/12, B8*12, B6)`. The engine's `pmt()` gives the positive payment, worked out in Excel's own form.

## Named colours (design tokens)

A screen has hundreds of places that need a colour: text, backgrounds, lines, buttons, the three plans' colours. If each place wrote its own colour code (`#1f6b4f`), changing the look, or adding a dark theme, would mean finding and changing every one, and missing some.

So the app names each colour once, by **what it's for**, not what it looks like: `--bg` (the page), `--ink` (text), `--muted` (quieter text), `--accent` (buttons), `--n`, `--f`, `--e` (the Normal, Frugal and Emergency plans), `--good` and `--bad` (under and over plan). The screens only ever say "use `--ink`". The names are set twice, once for light and once for dark, and switching theme just swaps which set is in force. These named values are what designers call **design tokens**.

That's what the mockup boards do: each board's Dark switch swaps one set of names for the other, and nothing else on the board changes. In the app (step 0b onwards) the names live at the top of one stylesheet, and a test checks that light and dark name the same colours, so neither theme can be missing one. FJAMNG works the same way (its `tests\theme.test.ts`).

**Contrast** is how different two colours' brightness is, as a ratio from 1:1 (identical) to 21:1 (black on white). The usual accessibility rule (WCAG AA) asks for at least 4.5:1 for ordinary text, so it stays readable on a dim laptop screen or in sunlight. Because colours are named, contrast can be checked once per pair of names (text on page, accent on panel…) rather than on every screen.

**Chart colours** have names too, by the job they do rather than the data: `--series` for the figure the chart is about (the loan balance with extra repayments), `--context` for what it's compared with (the balance as scheduled). The comparison line is grey and dashed, so the eye goes to the figure first, and the two still differ for someone who can't tell some colours apart. Roughly 1 in 12 men has some colour-blindness, most often red–green. A checker script simulates how the two colours look to the common kinds of colour-blindness and measures how far apart they stay. Each line is also labelled in words on the chart, so colour is never the only way to tell them apart. That's also why the plans' colours are kept for the plans: a chart never reuses Frugal's teal for something else, which would make it look like it meant Frugal.

## The app's two halves, in the files

Step 0b made the two parts described above ("An installed app built with web technology") real, and each has its own folder:

- **`src/`, the screens** (TypeScript and React). `src/main.tsx` starts them; `src/ui/` holds the window's parts: `App.tsx` (the side menu and the page shown), `pages.ts` (the nine pages), `Settings.tsx`, `theme.ts`, and `styles.css` (the named colours and every style). `src/engine/` holds the maths (step 2, "The engine" above); `src/workbook/` reads `.xlsx` files; later `src/data/` (the files) joins them, as design §1 lays out.
- **`src-tauri/`, the shell** (Rust). `src/main.rs` opens the window; `tauri.conf.json` says its size, title and icon and how to build the installer; `capabilities/default.json` lists what the screens may ask the shell to do (for now only: set the title bar light or dark). A screen can't do anything the list doesn't allow, which is Tauri's main safety rule.

The tools that build them:

- **npm** fetches the JavaScript libraries listed in `package.json` (React, Tauri's helpers, the fonts) into `node_modules\`, and runs the project's short commands: `npm test`, `npm run dev`. `package-lock.json` pins the exact versions, so every install gets the same ones.
- **Vite** serves the screens while developing (at `http://localhost:5180`, and reloads the page the moment a file is saved) and bundles them into `dist\` for the installer.
- **Cargo** is Rust's npm: it fetches the Rust libraries (Tauri itself) and compiles the shell. The first compile takes a few minutes, since it builds every library once; after that only what changed (about a second). Its work goes in `src-tauri\target\`, which isn't kept in git.
- **Vitest** runs the tests in `tests\`. The screen tests run the whole app inside a pretend web page (happy-dom), so they can click the menu and check what shows, with no window needed.

## The dev copy

`npm run dev` doesn't start "RJPACC"; it starts **RJPACC (dev copy)**, with an orange icon instead of blue (D35). It uses a second settings file, `tauri.dev.conf.json`, laid over the main one, which gives it a different **identifier** (`com.ryejp.rjpacc.dev` instead of `com.ryejp.rjpacc`). Windows keeps each identifier's stored things apart, so the dev copy and the installed app never share anything: not the window's own storage, and not the data folder either: since step 3 the dev copy keeps its data in `Documents\RJPACC (dev copy)`, the installed app in `Documents\RJPACC` (D43). The dev copy is a **debug build**: the Rust side asks `cfg!(debug_assertions)` ("was this built for debugging?") to choose the folder, so the installed app, built for release, can't pick the dev one by mistake. It's the same arrangement as FJAMNG's dev copy, and it's what lets Claude's and Riley's experiments never touch the real budget.

## How "Match Windows" follows Windows

Web pages can ask the browser "is the system in dark mode?" through a **media query**, `prefers-color-scheme`. In the app, the browser is WebView2, and it answers with Windows' own setting (Settings › Personalisation › Colours), and tells the page the moment it changes.

`styles.css` sets the named colours three times: light (the default), dark when the page is marked `data-theme="dark"`, and dark when Windows is dark **unless** the page is marked `data-theme="light"`. Settings › Look just sets or clears that mark: *Light* and *Dark* set it, *Match Windows* clears it, so the media query decides and the page follows Windows live, with nothing to restart. The app also tells Tauri the same choice, so the window's title bar matches the page.

Until step 3 the choice was remembered in the window's own storage (`localStorage`, a small store each web page has, kept by WebView2 per app identifier). Since step 3 it's in `budget.json`'s settings with everything else (D34); a choice made before is carried into the file once, then the window's storage forgets it.

## Where the data lives, and why the screens never name a path

RJPACC's data is a folder of plain text files (JSON) in `Documents\RJPACC` (D9, D43): `budget.json` for the budget and settings, and one file per year of transactions (`transactions-2027.json`). JSON is the same shape JavaScript uses for its data, written out as text: `{ "name": "Groceries", "normal": 180 }`. Notepad can open it, and copying the folder to a USB drive is the whole backup.

The screens are a web page, and a web page can't read or write files on the PC; only the Rust side can (explainers, "The app's two halves"). So the screens ask the Rust side for a file **by name** ("give me budget.json"), never by path, and the Rust side only accepts RJPACC's own names. It decides where the folder is. Even if something went wrong in the screens, or a page somehow ran a script it shouldn't, it couldn't read `C:\Users\RILEY\Downloads\anything` or write outside the folder.

**OneDrive:** `Documents` is an ordinary folder on this laptop. If OneDrive's "folder backup" were ever turned on for Documents, it would start copying RJPACC's data to the cloud, which D9 rules out. Worth remembering if that setting is ever offered.

## Saving safely, and the previous copy

Writing a file isn't instant. If the PC crashed or lost power half-way through writing `budget.json` straight over itself, the file would be left half old and half new, and unreadable. So RJPACC never writes over the file directly (design §6):

1. It writes the new text to a temporary file beside it (`budget.json.rjpacc-tmp`), and waits until Windows says it's really on the disk, not just in memory waiting to be written (`sync_all`).
2. It copies the file as it was to `budget.previous.json` (the same way: temporary file, then swapped in).
3. It **renames** the temporary file to `budget.json`. A rename within one folder is a single step for Windows: before it, the old file is there; after it, the new one. There's no moment with half a file.

If anything fails along the way (a full disk, the folder gone), the old `budget.json` is untouched and the temporary files are removed. `cargo test` checks exactly that, by making the last step fail on purpose.

The **previous copy** (D46) is one save behind. It isn't a backup (it sits in the same folder and goes wherever the folder goes), but if a bad change or a bug is saved between USB backups, closing RJPACC and renaming `budget.previous.json` to `budget.json` puts back the save before.

## Saving by itself (and "debouncing")

There's no Save button (D46): a change is saved half a second after the last one. Typing a figure is a burst of changes, one per key; saving each one would write the file five times for "180.5". Instead each change restarts a half-second timer, and only when the timer runs out does it save, once, with the newest text. This is called **debouncing** (from electronics: a pressed switch "bounces" on and off a few times, and the circuit waits for it to settle).

Writes also queue: if one is still under way, the next waits for it, so two can never overlap. When the window closes, anything waiting is saved at once. If that save fails, the window stays open once to say so; closing again closes it without the change.

## A file that isn't right

When RJPACC opens `budget.json`, it checks every field: that it's there, that it's the right kind (a number where a number belongs, a real date…), that IDs don't repeat, that every owner is Shared or one of the people. If anything is wrong, it says where (`budget.json › lines[3] › normal should be a number`), naming fields, never what's in them, and then **saves nothing**, so the file is left exactly as it was to be fixed or replaced (D47).

Each file also starts with a **format number** (`"format": 1`). If a later RJPACC ever changes the files' shape in a way an older one couldn't read, it raises the number; an older RJPACC then refuses the file ("saved by a newer RJPACC") rather than misreading it and saving over it.

**IDs and last-changed times** (D13): every record (a line, a person, an account, the settings) has a permanent ID, like `3f6c…`, and the time it last changed. Nothing uses them yet; they're for the phone version later. Two copies of the data (phone and PC) can then be merged record by record: the same ID is the same record, and the later time wins.

## The content security policy

A web page can be told, by the program serving it, which scripts, styles, fonts and connections it may use: its **content security policy** (CSP). RJPACC's (in `tauri.conf.json`) says: only its own bundled scripts, styles and fonts, connections only to the Rust side, nothing else. If a sneaky bit of script ever got into the page (say, hidden in an imported bank description and shown wrongly), the window would refuse to run it. Claude checked this in the real window by injecting a script: it was blocked.

Tauri adds a fingerprint (a **hash**) of each of the app's own scripts to the policy when it builds, so those run and nothing else does. In the dev copy the screens come live from Vite instead of from the built app, and Tauri doesn't apply a policy then (D48): fine for the dev copy, which is never given anything from outside.

## Choosing a file without giving RJPACC the folder

Importing the workbook needs a file from outside RJPACC's own folder (`Downloads\Homeowner_Budget_Complete.xlsx`), yet the screens can't name paths (see "Where the data lives"). The answer is the ordinary **file chooser** every web page has, `<input type="file">`, the same box a website opens when you attach a photo (D51).

When you pick a file in it, Windows hands the page **that one file's contents**, and nothing else: not its folder, not the other files beside it, and not even the full path, only the name. The page reads the bytes (`file.arrayBuffer()`) and RJPACC's own reader (`src\workbook\xlsx.ts`) unzips them in the window. So the import needed no new permission on the Rust side, and the Rust side still opens only RJPACC's own files. Choosing a file is also the only way in: the page can't open the chooser on a file of its own choosing, only show it for you to pick.

## How the import checks itself against the workbook

Before Import, the preview runs two checks (D51):

- **The layout.** The reader reads fixed cells: net pay is Summary B23, the living costs are Spending rows 5 to 26, and so on (`06-spreadsheet-map.md`). If a row had been inserted in the workbook, everything below it would be one row off, and the import would quietly read the wrong cells. So it first looks for 43 of the template's own labels (35 until step 12 added Redraw's eight) where they should be ("Net pay" in Summary A23, "Living costs" in Spending A34, "First due" in Bills C4…). One missing or moved, and the import is refused, naming the cell.
- **The figures.** An `.xlsx` saved by Excel holds each formula's **stored result** beside it (see "Inside an .xlsx"): what Excel showed when it last saved. The preview works out the Summary sheet's figures with RJPACC's own engine from what it read (take-home pay, expenses, left before transfers, the money order, for all three plans, and the investment check: 49 figures) and compares each with Excel's stored one, to half a cent. "Matches the workbook" means all 49 agree, so the import reads your budget exactly as the spreadsheet does. A workbook never saved by Excel has no stored results, and the preview says so; then you compare its table with the workbook's Summary by eye. If they differ, it names the cells: usually the workbook was changed after it was last saved in Excel, so saving it there and choosing it again settles it.

Cells that hold something odd (text where a figure belongs, a month that isn't Jan to Dec) are read the way the workbook's own formulas read them, so the figures still match, and the preview lists each by cell (D42).

## Importing again, and keeping the links

Every record in `budget.json` has a permanent ID (see "A file that isn't right"). From step 6, a sorted transaction points at its budget line by that ID, and so will a sorting rule (step 7). If importing the workbook again gave every line a new ID, all of those would point at lines that no longer exist.

So a line brought in by an import **keeps the ID of the line it replaces with the same group and name** (D50): Groceries stays Groceries, with the same ID, whatever its amounts now are. A line renamed in the workbook since comes in as a new line, with a new ID. Riley's income keeps its ID the same way. The reserve ledger's entries have nothing pointing at them, so they're simply replaced.

Lines and income that an import replaces without keeping their ID, and the old reserve entries, go on the removed list (see "How a removal is remembered").

Before replacing a budget that holds anything, the import saves it as `budget.before-import.json` in the data folder; if that save fails, nothing is imported. Renaming that file to `budget.json` (with RJPACC closed) puts the old budget back. Each import that replaces a budget writes that file again, so it holds the budget from just before the latest import (and, like every RJPACC file, keeps the one before beside it as `budget.before-import.previous.json`).

## Blank and zero in the plans

Each budget line has one amount for the Normal plan, and for Frugal and Emergency either nothing or an amount of their own, as the workbook's Spending sheet does (design §3):

- **Blank** means "the same as Normal". The Budget page shows it as *same*. Change the Normal amount and the plan follows.
- **0** means the cost stops in that plan: *paused*. A streaming service you'd cancel in an emergency is Normal 25, Emergency 0.
- **Any other amount** is that plan's own, whatever Normal is.

In the line's dialog that's simply what you leave in each box: blank, 0, or an amount. Amounts are "as paid": a weekly line's amount is what's paid each week, and RJPACC works out the monthly figure (× 52 ÷ 12). Typing `$1,200.50`, `1200.5` or `1,200.50` all mean the same.

## How a removal is remembered

Removing a line, an income or the partner takes it out of `budget.json`, and adds a short entry to the file's `removed` list: the record's ID, which list it was in, and when (D52).

Nothing needs that list today. It's for the phone version (D13): when two copies of the budget are brought together, a line missing from one copy could mean "removed here" or "added on the other copy since". Without a note, the sync can't tell, and a removed line would come back. With it, the sync sees "removed on 12 March" and keeps it removed. (This kind of note is often called a *tombstone*.) It costs a few dozen bytes a removal.

Riley can't be removed, and the partner only once nothing is theirs (no lines, income or accounts): otherwise those would point at someone who isn't there. Make them Shared or Riley's first, or remove them.

## Periods: a week, a fortnight, a month, a year

The engine works in months (the workbook's Summary does). For other periods it converts as the workbook's Periods sheet does: a **year** is a month × 12; a **week** is a year ÷ 52, and a **fortnight** a year ÷ 26. So a week isn't a month ÷ 4 (that would be 48 weeks a year): $1,300 a month is $300 a week, not $325.

On the Budget page the switch beside the note (Week, Fortnight, Month, Year) changes every card's totals row; the lines themselves always show their amounts as paid. The Periods card at the bottom shows the tracking plan's figures all four ways at once.

## Reading a CSV file

A CSV ("comma-separated values") file is a table as plain text: one row a line, the fields split by commas. ING's export starts `Date,Description,Credit,Debit,Balance`.

The catch is a description with a comma in it, such as `FAKE STREAMING, INC - Visa Purchase`. Splitting the line at every comma would cut it in two and shift every field after it. So the format puts such a field in double quotes (`"FAKE STREAMING, INC - Visa Purchase"`), and a double quote inside one is written twice (`"THE ""QUOTED"" SHOP"`). A quoted field can even hold a line break. RJPACC's reader (`src\data\ing-csv.ts`, `readCsv`) walks the text a character at a time, knowing whether it's inside quotes, which is what the standard (RFC 4180) describes.

Then it checks ING's own layout: the headings exactly, five fields a row, a real day written DD/MM/YYYY, exactly one of Credit (positive) or Debit (negative), two decimals. A row that isn't right refuses the whole file, saying which line (D60): half an export brought in would be harder to notice than none.

## Money in whole cents

A computer keeps a number like 0.29 as a binary fraction, the way 1/3 can only be written 0.333… in decimals. So 0.29 is held as a hair off 0.29, and 0.29 × 100 comes out as 28.999999999999996, not 29. Added up over thousands of transactions, those hairs could leave a total a cent out.

So a transaction keeps its amount in **whole cents** (`-4520` for −$45.20), which a computer holds exactly. The ING reader works the cents out from the digits themselves (45 × 100 + 20), never by multiplying. An amount you type is read as dollars and checked against itself written to two decimals, so 12.345 is refused rather than rounded. Budget lines aren't in cents: they're the workbook's own figures, which can have more decimals (a yearly figure ÷ 52), and the engine never rounds (D42).

## Recognising a row already imported

ING's exports overlap: one taken on 20 January and one on 5 February both hold 13 to 20 January. Importing both must not count those days twice (D31).

There's no ID in ING's file to go by, so RJPACC treats a row as already imported when the account already holds one with the same **date, description, amount and balance**. The balance (the account's balance just after the row) is what makes this safe: two real coffees of $4.50 on the same day leave different balances, so they're two rows, not one seen twice.

Almost always. A coffee, its refund and a second coffee on one day leave the same balance after each coffee. So the rows are matched **one for one**: if the file holds a row twice and RJPACC once, one more is added. Typed-in transactions have no balance, so an import never mistakes one of them for a bank row.

The preview also checks that each row's balance follows on from the row before it in time (the earlier balance plus this row's amount). Where it doesn't, it says so, without refusing: a row may be missing from the export, or the bank listed a day's rows in another order.

## Undoing an import

Every row an import adds carries the import's time (`"imported"` in `transactions-2027.json`). That's what **Undo this import** goes by: it takes out every row with the latest import's time, and puts their IDs on the year file's `removed` list (as a removed budget line is, D52). Importing the same file again then finds them missing and brings them back as new, unsorted rows. Imported rows can't be removed one at a time (D58): they're the bank's record, and a gap in the middle of it would go unnoticed.

## How a sorting rule matches

A rule is a few words and what they mean: `COLES` → Groceries. RJPACC compares the words with the **start** of each description, ignoring capitals and extra spaces, and only as **whole words**: `COLES` sorts `COLES 0742 MARRICKVILLE - Visa Purchase…` but not `COLESWORTH…`, because the letter after `COLES` would make it a different word. That matters on your export: matching the plain start, 15 of the words RJPACC would offer would also catch 226 rows that aren't theirs (a short name like `BP` catching every `BPAY` line).

The words offered come from ING's layout: a card purchase reads *merchant* ` - Visa Purchase - Receipt …`, so the merchant is everything before the first ` - `. The store number and suburb that follow the merchant's name change from store to store, so the words stop before the first word with a digit in it (`COLES 0742 MARRICKVILLE` → `COLES`). You can change them before making the rule, for example to `COLES EXPRESS` for the petrol stations.

When two rules match, **the longer words win**. That lets a general rule and an exception live together: `PRETEND CAFE` → Eating out, and `PRETEND CAFE REFUND` → Irregular income. Two rules can't have the same words, since neither would be longer.

## Hand beats rule, and sorting from scratch

Each transaction records what sorted it (`"sortedBy"` in `transactions-2027.json`): a rule's ID, `pair` for a fee and its rebate, or nothing, meaning you chose it by hand (or it isn't sorted). A rule only ever changes the ones that are Not sorted or that a rule or pair sorted, so whatever you choose in a transaction's dialog stays as you chose it (D62).

After every change (a rule made, changed or deleted, an import, an undo), and once when RJPACC opens, it works the whole sorting out again **from scratch** for those transactions, by the rules as they are now. That's simpler and safer than keeping track of what each change ought to undo: change a rule's line and its transactions follow (D63); delete it and they're Not sorted again, unless a shorter rule still matches. Only the transactions whose sorting actually changes get a new last-changed time and are saved.

One thing follows from it: choosing **Not sorted** by hand for a transaction a rule matches doesn't stick, because the rule sorts every Not sorted one that matches. Choose the line you want instead, or change the rule.

## Fees and their rebates

When you pay in another currency, ING charges an International Transaction Fee, and in a month its conditions are met it gives the fee back as an International Transaction Fee Rebate, as a separate row. Both are money moving but not spending (D29), so RJPACC pairs them without a rule: a fee and a rebate of the **same amount** in the **same account**, the rebate on the fee's day or up to **7 days** later (D64). On your export every rebate came the same day as its fee; 11 fees in six years had none.

They're paired one to one, oldest fee first, and pairs already made keep their partner, so an older fee of the same amount brought in later doesn't take a rebate from its fee. A fee with no rebate is real spending, so it's left Not sorted, for a rule (`International Transaction Fee` → a bank fees line) or for you. Pairing comes before rules, so such a rule only ever gets the fees that weren't rebated.

## Budget vs actual, and planning a bill when it falls due

Budget vs actual (step 8) is the spreadsheet's Actuals sheet, filled from your transactions instead of typed-in monthly totals. For each line, the **plan** is what the tracking plan sets aside that month, and the **actual** is what's sorted to the line that month: money out, less any refund sorted to it. "Ahead" is worked out so that positive is always good: for spending, plan less actual (under plan); for pay and the total, actual less plan (more came in, or more was left).

The spreadsheet plans every line as a **monthly average**: a $1,200 annual insurance bill is $100 every month. That suited it, because it expected you to type in $100 "set aside" each month. Real transactions don't work like that: the bill arrives as one $1,200 payment in March, so March would show $1,100 over and every other month $100 under, and the year to date would only even out in December.

So RJPACC plans a quarterly or annual bill **when it falls due** (D67), using the first due month you gave the line in Budget (the same one the Bills page uses): the annual bill is $1,200 in March and $0 in the other months; a quarterly one from February is planned in full in February, May, August and November. A line with no first due month, and every weekly, fortnightly or monthly line, is still its monthly average. Over a whole year the plan adds up to the same either way; only the months it falls in change.

The total row, **Left before transfers**, is money in (pay and irregular income) less money out (the mortgage, every line, and anything Not sorted), planned and actual, as the sheet's row 37. Not sorted counts as spending until it's sorted, because the money did leave; that's why marking a month complete asks first if some of it isn't sorted yet.

## Why a complete month keeps its plan

In the spreadsheet a closed month is compared with the budget as it is *now*: change a line in July and January's plan and year to date change too, which is why its guide says to save a separate copy each year. RJPACC carries on from year to year instead (D15), so when you mark a month complete it writes down the plan it was compared with, line by line, in `budget.json` (the `months` list, D68). Changing a line, switching the tracking plan, or next year's budget then can't rewrite a month you've closed; its actual figures still follow its transactions, so sorting one later still shows.

Marking it **not complete** throws the kept plan away, and the month follows the budget as it is again, until you mark it complete once more. Like a removed line, that goes on the removed list, so a later phone copy knows (D52).

One case to know: removing a budget line sends its transactions back to Not sorted in every month, complete ones included (D60). A complete month then still shows the line's kept plan, with nothing spent against it, and the spending under Not sorted: the month's total doesn't change.

## The bills calendar, and how it reads the Bills sheet

The workbook's Bills sheet lists every line, but only a quarterly or annual one gets an amount (column D: the tracking plan's amount, so the Frugal or Emergency override if there is one, else Normal). Column C is the first due month you pick. The twelve month columns then ask, for each month, "is this month a whole number of payment gaps after the first one?": `MOD(month − first due, 3)` for quarterly, `MOD(…, 12)` for annual, which is 0 only in the due months. MOD is the remainder after dividing, so for a quarterly bill first due in February (month 2), May is 5 − 2 = 3, remainder 0: due; June is 4, remainder 1: not due. Row 46 adds up each month, and D47 is the year's value of the bills with no month yet.

RJPACC's Bills page does the same sums (`src\engine\bills.ts`), and a test compares every one of those cells with Excel's own answers in the made-up workbooks. The "is it due this month?" question is one function, `dueInMonth`, shared with budget vs actual (step 8), so the two pages can't disagree about when a bill falls.

The chart's twelve months are ordinary buttons drawn with HTML, not a picture: you can click one, reach it with Tab, and a screen reader reads its name ("March (this month): 168.20, 1 bill"). The grid lines are at round steps of whole dollars (1, 2, 2.5 or 5 times 10, 100…), chosen so there are about three lines above the zero line.

## The reserve's ledger, and a month's planned transfers

The emergency reserve is money kept in a separate account. RJPACC can't see that account (only ING's everyday export comes in), so, as in the workbook's Reserve sheet, you write each movement in its **ledger** yourself: a top-up once the transfer has gone through, a withdrawal when some is used. The balance is the cash kept at settlement plus every top-up less every withdrawal, and each row shows the balance after it (the **running balance**: running because it carries on down the list). In Tracking, the transfer from Everyday into the reserve stays **Not spending**: it isn't spending, and the ledger is where it counts, so it isn't counted twice.

An entry's date can be a **day** (15 Mar 2027) or a **whole month** (Mar 2027), because the workbook's column is "Date or period" and you may have written months there. Either way it falls in a month, which is what budget vs actual needs: a month's top-up is the ledger's **cash in** that month (D74). A withdrawal isn't taken off it, since what the money paid for (a car repair) already counts in its own budget line.

**ETF contributions and extra repayments** have no ledger in RJPACC yet, but they leave the everyday account as transfers, so they're two more choices for what a transaction is (D73), beside Mortgage. Budget vs actual adds up what's sorted there, and Cash left after transfers is Left before transfers less the three transfers: what stayed in Everyday.

**A month's planned transfers.** The money order works from how far the reserve is from its target: the top-up is the smaller of what's left above the buffer and what the reserve still needs. The workbook works that out once, from the whole ledger, and every month's plan reads it. So the moment you type in March's top-up, March's plan shrinks by it, and a month that went exactly to plan shows as over. RJPACC instead plans each month from the reserve **as it stood when the month began**: it counts only the entries dated before the month (D76). Typing in March's top-up then leaves March's plan as it was, and it's April's plan that knows the reserve has grown. When a top-up fills the reserve, that month still planned a top-up; the next month plans ETFs and extra repayments instead, as the investment check has turned Ready. The Money order page itself shows the money order from the reserve as it is now, as the workbook's Summary does, with a line saying what's already gone in this month.

## What settlement changes

Before settlement, every figure that depends on the home loan comes from the **estimates** on the Purchase page (the workbook's Purchase sheet): the loan is the price less the deposit, the monthly repayment is worked out from that loan, the rate and the term (Excel's `PMT`, see "How a loan repayment is worked out"), and the cash left after the costs and the deposit becomes the emergency reserve's opening balance. Those are guesses until the day the purchase settles.

"Settlement has happened" replaces the guesses with what actually happened: the date, the loan's balance, the cash you kept, the rate and the bank's monthly repayment. RJPACC keeps one idea, the **loan in use** (`loanInUse` in `src\engine\purchase.ts`): the settlement's figures once there is one, the estimates before. Everything that needs the loan reads that, never the Purchase page directly:

- the **mortgage** in each plan (so Left before transfers, the money order and the Emergency plan's total, which sets the reserve's target, D19), the Periods card, and budget vs actual's planned mortgage;
- the **reserve's opening balance**, the first line of its ledger;
- the **investment check**: its first step asks whether the purchase is funded. Once it has settled, it has been funded, whatever the estimates now say, so that step is done ("Settled") and the reserve, ETFs and extra repayments can go ahead (D80);
- the loan schedule and redraw (step 12; see "The loan schedule and the redraw what-if"), and from later steps net worth's first row (14) and the investing comparisons (15).

Why the repayment is asked for and not just worked out: a bank's repayment often differs from the formula by a few dollars (how it counts days, rounding, fees), and budget vs actual compares your real repayments with the planned one, so the bank's figure makes that comparison true. The dialog fills in the worked-out one, and it follows the loan and rate as you change them until you type your own.

**Months before settlement** (D82, D83). Tracking starts before the loan does, so in budget vs actual a month before the settlement's month plans no mortgage and no transfers (no reserve top-up, ETFs or extra repayment): there was nothing to repay, the reserve only opens at settlement, and what was left went toward the purchase. This is worked out each time a month's plan is read, not stored, so it also corrects months you marked complete before you could record the settlement (a settlement can't be dated in the future). What those months kept stays as it was underneath; if the settlement is taken away, they plan the repayment again.

**The settlement's own month** (D88). A bank's first repayment usually falls a month after settlement, and the loan schedule counts it that way (month 1 is the month after). So budget vs actual plans no repayment and no extra repayment in the settlement's month either; its reserve top-up and ETFs are still the money order's, so the repayment you didn't make shows as planned cash left after transfers, which is where that money really stays.

The estimates are kept, not thrown away: shown again (Settings › Data and backups › Show it), the page still works as a what-if, but nothing else reads it any more. "Settlement hasn't happened" takes the settlement away and everything goes back to the estimates, which is how you can try the switch and undo it.

## The loan schedule and the redraw what-if

Added 2026-12-22 for step 12 (log §25). A home loan's balance moves the same way every month: **interest is added, the repayment comes off.** The interest is the balance at the start of the month × the yearly rate ÷ 12, so on $459,706 at 5.89% the first month's interest is about $2,256; the repayment (about $2,931) pays that and the other $675 comes off the balance. Next month the balance is a little smaller, so the interest is a little smaller and a little more comes off. That's why a loan shrinks slowly at first and fast at the end, and why the chart's lines curve downward. The workbook's Schedule sheet works this out for 360 months, one row each, and RJPACC does the same sums in the same order (`src\engine\loan.ts`), rounding each month's closing balance to 8 decimals as the sheet does, so its figures match Excel's to a millionth of a dollar.

It runs **two copies of the loan side by side**: *as scheduled* (only the repayment) and *with extras* (the repayment, an extra each month, and one redraw). Everything on "What if I pay extra?" is the difference between them:

- **Interest saved** is the first copy's interest added up less the second's. Paying extra saves interest because every extra dollar stops interest being charged on it for the rest of the loan.
- **How much sooner** counts the months each copy still owes more than a cent, and takes one from the other.
- **The redraw.** A loan with a redraw lets you take back extra repayments you made. The workbook models that: what you've paid extra builds up as "redraw available", and one redraw in a chosen month adds back to the loan (before that month's interest), capped at what's available then. That's why a redraw can turn "interest saved" negative, or leave the loan unpaid at the end of the term: you're borrowing it again, at the loan's rate.
- **"Check term"** is the workbook's word for "one of the copies is still owing at the end of the term" (or there's no loan). RJPACC says it in words: the repayment isn't enough to clear it, so raise it, add months, or take a smaller redraw.

**The starting point.** Each blank box in Starting point is worked out from the loan in use (see "What settlement changes"): the loan, the term's months, and the repayment that pays it off over them (Excel's `PMT`). Fill one in to start from your lender's figures instead: a balance from a later statement, the months it has left, the lender's minimum repayment, the redraw it says is available. These only change the what-if; the budget's planned repayment stays the loan in use's.

**Dates.** The workbook counts months by number (month 1 is the first repayment). Before settlement RJPACC does too, since there's no date yet. Once settled, month 1 is the month after settlement, so every month has a date (D84), and a later balance carries the month it was as at. "Redraw in" and "Look at" are kept as month numbers underneath, like the workbook's, but when month 1 moves (you type a later balance, or correct the settlement's date), RJPACC moves the numbers too, so each stays on the calendar month you picked.

## The rate and levy what-ifs

Added 2026-12-22 for step 13 (log §27). Both ask one question: **if this happened, what would each plan have left each month?** "Left" is the budget's *left before transfers* (pay less living costs, the mortgage and home costs), before the cash buffer, reserve, ETFs or extra repayments take their share. Nothing here changes the budget.

**A rate change.** A home loan's repayment is set so the loan is paid off over the months left at its rate (Excel's `PMT`, see "How a loan repayment is worked out"). When the rate moves, a bank re-works the repayment the same way: what's owed now, over the months still to go, at the new rate. So once settled, RJPACC works it on the balance as scheduled today and the months left (D89). It takes the difference between the repayment at the new rate and at today's, both on that balance, and adds it to the bank's own repayment, the one the budget pays. Working out only the difference matters: the bank's repayment is often a few dollars off the textbook figure (rounded up, or set on a slightly different balance), and adding the change to it keeps "No change" exactly today's budget. Before settlement there's no balance yet, so it's the workbook's way: the purchase's loan over the whole term.

A point is one percentage point of the rate: +1 on 5.89% is 6.89%, not 5.89% × 1.01. A rate can't go below 0, so a big enough cut stops there, and at 0% the loan is simply split evenly over the months.

**Cash kept at settlement.** Before buying, whatever cash you keep back isn't in the deposit, so the loan is bigger by the same amount. The table shows the loan, its repayment and each plan's surplus for each amount kept, and says when the loan would be over the approved limit or you'd be keeping more than the gift and savings leave after costs. Once settled it's history, so it's hidden (D90).

**A special levy.** A strata scheme can raise a special levy for big repairs, shared between the lots. The what-if takes your lot's share, takes off what's saved for levies by the time it's due (saved so far, plus the chosen line's monthly amount each month until then, in the plan you're tracking), and splits the rest over the instalment months, interest-free. That monthly instalment comes off each plan's surplus. It holds the due date as a month (D92), so the months of saving count down by themselves as time passes, where the workbook's "months until due" had to be changed by hand.

**The colours.** Red is short each month: that plan wouldn't cover its bills. Shaded is above 0 but under the cash buffer you keep in the account, so the money order would have nothing to put into the reserve, ETFs or extra repayments that month.

## Net worth and equity, and a chart that doesn't start at 0

Added 2026-12-22 for step 14 (log §28).

**Equity** is the part of the home that's yours: what it's worth less what's still owed on the loan. A $550,000 flat with $457,000 owing is $93,000 of equity. It grows two ways: each repayment lowers the loan, and the property's value can rise (or fall). **Net worth** is everything you own less everything you owe: the equity, plus cash, ETFs and super, less any other debts (cards, a car loan). It's the one figure that says whether, month by month, the household is getting ahead.

**Why a blank isn't 0.** The workbook only works a row out when every balance in it is filled in (its `COUNT`), and RJPACC does the same (D95). A blank means "not entered yet", and treating it as 0 would make net worth jump: forget super one month and it looks $50,000 poorer. So a row missing a balance shows a dash and says which is blank, and the chart and headline skip it. If you really have none of something, type 0: that's a balance, and counts.

**Cash, and the redraw.** The workbook's note says to leave redraw out of cash. Extra repayments already lower the loan balance, which raises equity; counting the same money again as cash would count it twice. The emergency reserve, though, is cash: count it once, wherever it's kept.

**The suggestion.** A new month-end starts from the row before it, since most balances move a little each month (D96). The loan starts at the schedule's balance for that month's end: the balance after every repayment due by then, with no extras, as the Loan page's schedule has it. Your bank's figure will differ a little (interest is charged daily, and any extra repayments lower it), so type the statement's figure over it.

**A chart that doesn't start at 0.** Most charts should start at 0, or a small change looks huge. Net worth is the exception the chart rules allow: what matters is the change from month to month, a few thousand dollars on a figure of a hundred and fifty thousand, which would be a flat line on a scale from 0. So the scale fits the figures, and the note under it says where it starts, so the slope is read as it is.

## ETF projections, and ETFs first or loan first

Added 2026-12-22 for step 15 (log §29).

**What a projection is.** The table on Investing answers "if I put $450 in at the end of every month, and it grew at 6.25% a year, what would it be worth?". It's Excel's `FV` (future value): each month the holding grows by the monthly return, then the month's money goes in. A year's 6.25% isn't 6.25 ÷ 12 a month: it's the steady monthly rate that compounds to 6.25% over twelve months, (1 + 0.0625)^(1/12) − 1, about 0.506% (Investing B10). *Paid in* is what you put in; *Growth* is what the return added on top of that and of the ETFs you started with. The return is your own estimate, after tax and fees, and the same every year: real returns jump around, so the figures are a guide to the shape, not a promise.

**ETFs first or loan first.** Both sides spend the same each month: the loan's repayment plus the amount you type. *ETFs first* pays only the repayment and invests the amount. *Loan first* puts both into the loan, so it's paid off sooner; from then on it invests the lot, the repayment included (and in its last month, whatever wasn't needed to finish it). ETFs first does the same once its own, slower, loan is paid off. Each figure is the ETFs less what's still owed, so the two can be compared like for like. Paying off the loan "earns" its interest rate for certain, with no tax on it; ETFs earn their return, after tax, but not for certain. Roughly, the one with the higher rate wins, but the loan's rate is charged monthly (rate ÷ 12 each month), while the return here is a yearly figure, so they aren't quite the same measure: the table works it out month by month rather than comparing the two numbers.

**Why the gap is the same at 5 and 10 years, from settlement or from today.** While neither loan is paid off, both sides pay the same repayment on loans that start the same; the only difference is where the extra amount went. So the gap is just the amount grown at the ETFs' return less the amount "grown" at the loan's rate, whatever the balance. It changes only once a loan is paid off.

**Before and after settlement** (D100). Before settlement it's the workbook exactly: from settlement, with the purchase's estimated loan and repayment and the ETFs you'll have then. Once settled, the question becomes "from here, where should the next dollar go?", so it starts from today: what's owed now as the loan's schedule has it, the repayment you're paying (the bank's, or the lender's minimum if you typed one on Loan and what-ifs), and your ETFs at the newest month-end on Net worth. Month 1 is your next repayment's month, and each row's date is the last month of that period.

**Not yet.** The banner at the top is the money order's investment check: until the reserve is full, the money order puts nothing into ETFs, so the "Plan now" column grows only what you already hold. The tables still work as what-ifs.

## Super: the guarantee, the contributions tax, and today's dollars

Added 2026-12-22 for step 15b (log §30).

**What goes in.** Your employer must pay a share of your salary into your super fund: the *super guarantee*, 12% since 1 July 2025. It's on top of your salary, which is why the Super page asks for the salary *without* super. You can add more two ways. *Salary sacrifice* is before-tax pay your employer sends to super instead of to you. *Your own contributions* come from pay you've already been taxed on (a transfer from your bank account, say).

**The 15% contributions tax.** The employer's contributions and salary sacrifice are *concessional*: they haven't been taxed as income, so the fund takes 15% as they arrive. For most people that's less than their own tax rate, which is the point of salary sacrifice. Your own after-tax contributions aren't taxed again. So $80,000 at 12% is $9,600 a year from the employer, of which $8,160 reaches your balance.

**What comes out.** Funds charge two kinds of fee. *Investment fees* come out of the return, so they're inside the "return after fees and tax" you type. *Fixed fees* and *insurance premiums* (death, disability, income protection, if your fund has them on) come out of the balance as dollars: that's the "Fees and insurance, a year" box. The fund also pays tax on its earnings (up to 15%), which is also inside the return figure, as your fund's published returns usually are.

**How it's worked out.** Month by month from your newest balance: the balance earns a month's return; a twelfth of the year's contributions goes in (less the 15% where it applies); a twelfth of the fees comes out. The salary rises by its growth each year. It stops in the month you turn the retirement age. With no salary growth this is exactly Excel's `FV`, the same sum Investing uses, and the tests hold it to that.

**Today's dollars.** A dollar in 30 years buys less than a dollar now, because prices rise. So a projection of $1.6 million in 2057 says little on its own. *Today's dollars* divides it by the price rise from now until then: at 2.5% a year, prices in 30 years are 1.025³⁰, about 2.1 times today's, so $1.6 million then buys what about $760,000 does now. That's the figure the headline shows, with the "then" figure beside it (what the statement would say). The inflation is a setting: 2.5% is the middle of the Reserve Bank's 2–3% target. Fund calculators show today's dollars too, though some shrink by wage growth instead (a bit more than inflation), which makes their figure a little lower.

**Why it won't match a fund's calculator exactly.** Each calculator makes its own small choices: when in the month or year contributions go in, when the salary rises, how insurance is charged as you get older, the inflation or wage growth it divides by, and the return it assumes for your option. RJPACC's are written above, so a gap can be traced. A few per cent is normal; a big gap means a figure is typed differently in the two.

**What isn't counted.** The *concessional cap* is a yearly limit on the employer's contributions and salary sacrifice together; amounts over it are taxed at your own rate. *Division 293* is an extra 15% on concessional contributions when income is high. Neither is in the projection, nor is drawing super down after you retire. They're on the list for later (`04-open-questions.md`).

**Net worth's Super box.** Net worth keeps one Super figure for the household, as the spreadsheet did. When you add a month-end, it starts from the people's newest balances on the Super page added up, so you type each statement once. It does this only when that's newer than the row before and covers everyone who has super balances; otherwise it starts from the row before, like the other boxes.

## How an offset saves interest

Added 2026-12-22 for step 17 (log §34).

**What it is.** An offset account is an ordinary transaction or savings account linked to the home loan. The bank doesn't pay interest on it. Instead, before working out the loan's interest, it takes the offset's balance off what's owed. Owe $450,000 at 6% and a month's interest is about $2,250 (6% ÷ 12 × $450,000). With $20,000 in the offset, it's charged on $430,000 instead: about $2,150, so $100 less that month.

**Why the loan is paid off sooner.** The repayment doesn't change; the bank set it when the loan started. So the $100 that didn't go on interest goes on the loan itself, and next month there's a little less owed, so a little less interest, and so on. Over 25 or 30 years that adds up to years sooner and tens of thousands of dollars of interest. Loan and what-ifs shows both: when it's paid off with the offset, and how much sooner than without it.

**The money stays yours.** Unlike an extra repayment, nothing goes into the loan: you can spend from the offset whenever you like, and the saving simply shrinks while the balance is lower. That's why RJPACC keeps the emergency reserve there (D120): it's ready for an emergency, and lowers the interest meanwhile.

**Offset or extra repayments?** For interest, a dollar in the offset and a dollar paid off the loan save exactly the same. The differences are access (an offset is just an account; getting extra repayments back out is a *redraw*, which some lenders limit or charge for) and, if the home is ever rented out, tax: money redrawn for private use can muddy which part of the loan is deductible, and money in an offset doesn't. That last part is worth asking an accountant about if it ever applies.

**How RJPACC works it out** (D118). Month by month, as the spreadsheet's schedule: each month's interest on what's owed less the offset at the month's start, then the repayment. Months gone by use the offset as you recorded it: your typed balances, or before the first one the reserve's ledger (the reserve is part of the offset). Months to come keep today's offset, plus whatever "What if I add to the offset?" adds. Your bank works interest out *daily* on each day's balance and charges it monthly, so a balance that rises mid-month saves a bit more than RJPACC counts, and one that dips saves a bit less. That's why the page calls it an estimate, and the bank's statement is the true figure. Comparing the two now and then is a good check (a to-do once the loan settles).

**Typing balances.** RJPACC can't read a Macquarie export (it reads ING's), so you type the offset's balance from the bank's app now and then, as with super. Each one is counted from its day until the next. Monthly is plenty: the closer together they are, the closer the estimate.

## The ING exports folder

Added 2026-12-22 for step 18 (log §36).

**What it's for.** Instead of finding each export in a file chooser, save it in `C:\RJP_Documents\ING exports`. RJPACC looks there when it opens, and again whenever you switch back to its window, so the usual routine is: download the export from ING's website into that folder, click back to RJPACC, press **Import** on the blue card, check the preview, press **Add**. Once the rows are saved, RJPACC moves the file into `ING exports\Imported`, so the folder itself only ever holds what's new.

**Why `C:\RJP_Documents`.** It's on Windows' own drive (RJPACC asks Windows which that is; it's C: on almost every PC), outside any one user's folders and outside OneDrive, so the same installer finds it on another PC. RJPACC makes the folder the first time it looks, so there's nothing to set up. Your budget itself stays in `Documents\RJPACC`, where your USB backups point; only exports go in this folder.

**Getting the browser to save there.** Browsers save to Downloads unless told otherwise. Two ways, in Edge or Chrome:
1. *Ask each time:* Settings › Downloads › turn on "Ask me what to do with each download" (Edge) or "Ask where to save each file before downloading" (Chrome). Each download then asks where; pick `C:\RJP_Documents\ING exports` once and the browser remembers it next time.
2. *Always there:* Settings › Downloads › Location › Change, and choose the folder. Simplest, but then everything you download goes there; RJPACC only offers `.csv` files, but other downloads would pile up beside them.
Or leave the browser alone and drag the file from Downloads into the folder (Settings › Data and backups › Open folder beside "ING exports folder" opens it).

**What it ignores.** Only `.csv` files directly in the folder count. Not files in `Imported` or any other folder inside it, not a file still downloading (browsers write an empty placeholder first), not hidden files, and not the `~$…` file Excel leaves beside a CSV it has open. A `.csv` that isn't an ING export (one from another bank, say) is left where it is: RJPACC says so once and stops offering it until it next opens, so it never stands in front of the ones after it.

**Nothing new in it.** Downloading an overlapping or repeated export is harmless (D31): the preview says everything's already in, and **Move to Imported** clears it from the folder.

**Undo.** Tracking's "Undo this import" takes the rows back out but leaves the file in `Imported`. To import it again, move it back into `ING exports` (or pick it with Import ING CSV).

**The dev copy** watches its own folder, `C:\RJP_Documents\ING exports (dev copy)`, so trying something in the dev copy never takes the installed RJPACC's files.

## Installing RJPACC, and its versions

Added 2026-12-22 for step 16 (log §31).

**What the installer is.** `npm run build` does three things: Vite bundles the screens into `dist\`; Rust compiles the shell in its *release* form (optimised, and without the debugging switches, so it can only ever use `Documents\RJPACC`, never the dev copy's folder or a test folder, D43); then **NSIS**, a long-standing free tool for making Windows setup programs, wraps the two into one file, `RJPACC_1.0.0_x64-setup.exe` ("x64" is the kind of processor it's for). It's 2 MB because it doesn't carry a browser: the window is drawn by WebView2, which is part of Windows 11.

**What installing does.** It's set to install for your Windows user only, so it needs no administrator: the program goes in your own `AppData\Local\RJPACC` folder (`%LOCALAPPDATA%`, where per-user programs live) rather than `C:\Program Files`, and it adds RJPACC to the Start menu and to Settings › Apps › Installed apps, where it shows as version 1.0.0. Your data isn't in either place: RJPACC makes `Documents\RJPACC` the first time it opens.

**SmartScreen.** Windows trusts a program more when it's *code-signed*: stamped with a certificate a company pays for each year, which proves who made it. RJPACC isn't (nor is FJAMNG), since it's only for you. So the first time, Windows may say it "protected your PC": click **More info**, then **Run anyway**. That's expected for your own unsigned program; it isn't a sign of anything wrong with it.

**The two RJPACCs.** The installed one (blue icon, "RJPACC", `Documents\RJPACC`) and the dev copy (`npm run dev`; orange icon, "RJPACC (dev copy)", `Documents\RJPACC (dev copy)`) have different identifiers, so Windows keeps everything of theirs apart, and both can be open at once. Settings › Data and backups ends with which one you're looking at. Your real budget lives in the installed one from 1.0.0 on (D112); the dev copy's figures are for trying things.

**A new version.** Close RJPACC, run the new setup file, and it replaces the program; `Documents\RJPACC` isn't touched, so everything's still there when it opens. A newer RJPACC reads an older one's files; the format number (D47) is how a file from a *newer* RJPACC is refused rather than misread, if you ever went back.

**Uninstalling** (Settings › Apps) removes the program. Its tick box "Delete the application data" also removes the window's own storage in `AppData` (named after the identifier, `com.ryejp.rjpacc`), but never `Documents\RJPACC`: that folder is yours, and only you delete it.

**Version numbers** (D111) are three numbers, *major.minor.patch*. A fix to something already there goes up the last (1.0.0 → 1.0.1); something new the middle one (1.0.1 → 1.1.0); the first stays 1 until something changes how RJPACC fundamentally works (the phone version and sync might). Each release is *tagged* in git (`v1.0.0`): a named bookmark on that commit, so the exact code of any version can be found later.

**Making the next one yourself**, if you'd like to: change `"version"` in `package.json`, `src-tauri\tauri.conf.json` and `version =` in `src-tauri\Cargo.toml` to the same new number (the tests fail if they differ, which is the point); run `npm test`; then `npm run build`, and the new setup file is in `src-tauri\target\release\bundle\nsis\`. The project's `CLAUDE.md` § Release has the whole list, including recording it here.

| Version | Date | What's in it |
|---|---|---|
| 1.0.0 | 2026-12-22 | The first version (D14): the budget and its three plans, tracking with ING import and sorting rules, budget vs actual, the bills calendar, the reserve and money order, the purchase and settlement, the loan and its what-ifs, net worth, ETF projections and super (steps 0b–16, D34–D113). |
| 1.1.0 | 2026-12-22 | The offset account (step 17, D115–D120): Settings chooses Redraw or Offset account; Loan and what-ifs shows the offset, the interest it saves and what adding to it would change. Every box reads from the left and no button ends in "…" (D114); no second scroll bar on Budget and Loan and what-ifs. |
| 1.2.0 | 2026-12-22 | ING exports from a folder (step 18, D121–D126): an export saved in `C:\RJP_Documents\ING exports` is offered when RJPACC opens or you switch back to it, imports through the usual preview, and moves to the folder's Imported. |
