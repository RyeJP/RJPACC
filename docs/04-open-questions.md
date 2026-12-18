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

## Discovery batch 4 (asked 2026-12-18)

- **Q7. The "settlement has happened" switch (D6):** once set, what do the figures that read from Purchase use: the actual loan balance and the actual cash kept, entered then?
- **Q10. Spreadsheet details to confirm** (from `06-spreadsheet-map.md` § Things to confirm).
- **Q13. Backups (D9):** should the app help with the USB backup, e.g. a "Back up now" button that copies its data to a folder Riley picks, and a reminder after N days without one? Or leave it entirely to Riley?
- **Q15. A partner later (D16):** should the first version already allow more than one income line (two people's pay), or stay with the one net-pay figure the workbook has, and add a partner when it happens?

## Later

- **Q11. The empty folder `C:\FJA_Development\DEV_RJPACC`** (where the project was first made): delete it now RJPACC lives in `C:\RJP_Development`? Asked 2026-12-18; once Riley has switched windows.

## To-dos

- [ ] Create the empty private GitHub repo RyeJP/RJPACC · flagged · @waiting
    Waiting on: Riley, signed in to github.com as RyeJP (Claude's GitHub sign-in is the FJA account). No README, licence or .gitignore, so the first push is clean.
- [ ] Push RJPACC to GitHub for the first time · @claude
    Once the repo exists. The first push asks Riley to sign in as RyeJP once.
- [ ] Reopen VS Code on C:\RJP_Development\DEV_RJPACC\RJPACC · @waiting
    Waiting on: Riley. So the project's notes and rules load in its own window.
- [x] Answer discovery batch 2 (Q1–Q5) · done 2026-12-18
- [x] Answer discovery batch 3 (Q6, Q8, Q9, Q12) · done 2026-12-18
- [ ] Export an ING Orange Everyday CSV and paste its heading line plus one made-up line (Q14) · @waiting
    Waiting on: Riley. Steps in log §3.
- [ ] Answer discovery batch 4 (Q7, Q10, Q13, Q15) · @waiting
    Waiting on: Riley.
