# RJPACC explainers

What's particular to this project, in plain words.

<!-- contents -->
**Contents**

- [How Claude's rules files stack up](#how-claudes-rules-files-stack-up)
- [How the hooks know which workspace they're in](#how-the-hooks-know-which-workspace-theyre-in)
- [An installed app built with web technology](#an-installed-app-built-with-web-technology)
- [Testing the maths against the workbook itself](#testing-the-maths-against-the-workbook-itself)
- [The money order in the spreadsheet](#the-money-order-in-the-spreadsheet)
- [Named colours (design tokens)](#named-colours-design-tokens)
- [The app's two halves, in the files](#the-apps-two-halves-in-the-files)
- [The dev copy](#the-dev-copy)
- [How "Match Windows" follows Windows](#how-match-windows-follows-windows)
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

## The money order in the spreadsheet

The heart of the workbook (Summary) is a fixed order for spare money each month. Pay minus costs is what's left. Then: keep the cash buffer; top up the emergency reserve until it covers N months of Emergency-plan spending; only then put money into ETFs; then extra loan repayments. It's a **waterfall**: each step only gets what the step before leaves over. The app will keep this order (D7 part 3); the details are in `06-spreadsheet-map.md` § 1.

## Named colours (design tokens)

A screen has hundreds of places that need a colour: text, backgrounds, lines, buttons, the three plans' colours. If each place wrote its own colour code (`#1f6b4f`), changing the look, or adding a dark theme, would mean finding and changing every one, and missing some.

So the app names each colour once, by **what it's for**, not what it looks like: `--bg` (the page), `--ink` (text), `--muted` (quieter text), `--accent` (buttons), `--n`, `--f`, `--e` (the Normal, Frugal and Emergency plans), `--good` and `--bad` (under and over plan). The screens only ever say "use `--ink`". The names are set twice, once for light and once for dark, and switching theme just swaps which set is in force. These named values are what designers call **design tokens**.

That's what the mockup boards do: each board's Dark switch swaps one set of names for the other, and nothing else on the board changes. In the app (step 0b onwards) the names live at the top of one stylesheet, and a test checks that light and dark name the same colours, so neither theme can be missing one. FJAMNG works the same way (its `tests\theme.test.ts`).

**Contrast** is how different two colours' brightness is, as a ratio from 1:1 (identical) to 21:1 (black on white). The usual accessibility rule (WCAG AA) asks for at least 4.5:1 for ordinary text, so it stays readable on a dim laptop screen or in sunlight. Because colours are named, contrast can be checked once per pair of names (text on page, accent on panel…) rather than on every screen.

**Chart colours** have names too, by the job they do rather than the data: `--series` for the figure the chart is about (the loan balance with extra repayments), `--context` for what it's compared with (the balance as scheduled). The comparison line is grey and dashed, so the eye goes to the figure first, and the two still differ for someone who can't tell some colours apart. Roughly 1 in 12 men has some colour-blindness, most often red–green. A checker script simulates how the two colours look to the common kinds of colour-blindness and measures how far apart they stay. Each line is also labelled in words on the chart, so colour is never the only way to tell them apart. That's also why the plans' colours are kept for the plans: a chart never reuses Frugal's teal for something else, which would make it look like it meant Frugal.

## The app's two halves, in the files

Step 0b made the two parts described above ("An installed app built with web technology") real, and each has its own folder:

- **`src/`, the screens** (TypeScript and React). `src/main.tsx` starts them; `src/ui/` holds the window's parts: `App.tsx` (the side menu and the page shown), `pages.ts` (the nine pages), `Settings.tsx`, `theme.ts`, and `styles.css` (the named colours and every style). Later, `src/engine/` (the maths) and `src/data/` (the files) join it, as design §1 lays out.
- **`src-tauri/`, the shell** (Rust). `src/main.rs` opens the window; `tauri.conf.json` says its size, title and icon and how to build the installer; `capabilities/default.json` lists what the screens may ask the shell to do (for now only: set the title bar light or dark). A screen can't do anything the list doesn't allow, which is Tauri's main safety rule.

The tools that build them:

- **npm** fetches the JavaScript libraries listed in `package.json` (React, Tauri's helpers, the fonts) into `node_modules\`, and runs the project's short commands: `npm test`, `npm run dev`. `package-lock.json` pins the exact versions, so every install gets the same ones.
- **Vite** serves the screens while developing (at `http://localhost:5180`, and reloads the page the moment a file is saved) and bundles them into `dist\` for the installer.
- **Cargo** is Rust's npm: it fetches the Rust libraries (Tauri itself) and compiles the shell. The first compile takes a few minutes, since it builds every library once; after that only what changed (about a second). Its work goes in `src-tauri\target\`, which isn't kept in git.
- **Vitest** runs the tests in `tests\`. The screen tests run the whole app inside a pretend web page (happy-dom), so they can click the menu and check what shows, with no window needed.

## The dev copy

`npm run dev` doesn't start "RJPACC"; it starts **RJPACC (dev copy)**, with an orange icon instead of blue (D35). It uses a second settings file, `tauri.dev.conf.json`, laid over the main one, which gives it a different **identifier** (`com.ryejp.rjpacc.dev` instead of `com.ryejp.rjpacc`). Windows keeps each identifier's stored things apart, so the dev copy and the installed app never share anything: not the window's remembered theme now, and from step 3 not the data folder either (the dev copy will use a test folder, design §6). It's the same arrangement as FJAMNG's dev copy, and it's what lets Claude's and Riley's experiments never touch the real budget.

## How "Match Windows" follows Windows

Web pages can ask the browser "is the system in dark mode?" through a **media query**, `prefers-color-scheme`. In the app, the browser is WebView2, and it answers with Windows' own setting (Settings › Personalisation › Colours), and tells the page the moment it changes.

`styles.css` sets the named colours three times: light (the default), dark when the page is marked `data-theme="dark"`, and dark when Windows is dark **unless** the page is marked `data-theme="light"`. Settings › Look just sets or clears that mark: *Light* and *Dark* set it, *Match Windows* clears it, so the media query decides and the page follows Windows live, with nothing to restart. The app also tells Tauri the same choice, so the window's title bar matches the page.

The choice is remembered in the window's own storage (`localStorage`, a small store each web page has, kept by WebView2 per app identifier) until step 3 moves it into the settings file with everything else (D34).
