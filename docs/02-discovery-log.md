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

**Status (2026-12-18):** Discovery §1 done: D1–D7 logged, workspace and repo skeleton set up. Waiting on Riley to create the empty private GitHub repo `RyeJP/RJPACC` (then Claude pushes), to reopen VS Code on `C:\RJP_Development\DEV_RJPACC\RJPACC`, and to answer the second batch (`04-open-questions.md` Q1–Q5).
