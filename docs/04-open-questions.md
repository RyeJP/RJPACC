# RJPACC open questions

Never deleted: a settled question is marked **Resolved (date):** with the decision it became.

## Discovery batch 2 (asked 2026-12-18)

- **Q1. What kind of app on the PC?** An installed desktop app (a window of its own, like FJAMNG), or a page that opens in the browser from a small program on the PC? Either can lead to a phone version (D4); the choice decides how the phone version and data sharing work later.
- **Q2. Where does the data live, and how is it backed up?** For example one file on the PC, copied to OneDrive. It holds pay, balances and bank transactions, so it never goes into git (workspace rules).
- **Q3. Should the app reproduce the spreadsheet's numbers exactly?** If yes, the tests prove the app's maths matches the workbook's, using a made-up copy of it. And should the app import the current workbook once (costs, plans, purchase figures), so nothing is retyped?
- **Q4. Categories and the ING import.** Do imported transactions sort into the spreadsheet's cost list (Groceries, Fuel…) by rules Riley confirms (e.g. "WOOLWORTHS" → Groceries, remembered for next time)? Which ING accounts will be imported (Orange Everyday, Savings Maximiser…)?
- **Q5. Phone and PC sharing data (D4):** decide now, or once the PC version works?

## Later

- **Q6. What does "done" mean for the first version?** Which of the D7 parts must be in it before Riley relies on it instead of the spreadsheet?
- **Q7. The "settlement has happened" switch (D6):** once set, what do the figures that read from Purchase use: the actual loan balance and the actual cash kept, entered then?
- **Q8. Across years:** the workbook is one calendar year ("Save a separate copy at each year end"). Should the app simply carry on across years, with each year viewable?
- **Q9. Who uses it:** Riley alone, or a partner too?
- **Q10. Spreadsheet details to confirm** (from `06-spreadsheet-map.md` § Things to confirm).
- **Q11. The empty folder `C:\FJA_Development\DEV_RJPACC`** (where the project was first made): delete it now RJPACC lives in `C:\RJP_Development`?

## To-dos

- [ ] Create the empty private GitHub repo RyeJP/RJPACC · flagged · @waiting
    Waiting on: Riley, signed in to github.com as RyeJP (Claude's GitHub sign-in is the FJA account). No README, licence or .gitignore, so the first push is clean.
- [ ] Push RJPACC to GitHub for the first time · @claude
    Once the repo exists. The first push asks Riley to sign in as RyeJP once.
- [ ] Reopen VS Code on C:\RJP_Development\DEV_RJPACC\RJPACC · @waiting
    Waiting on: Riley. So the project's notes and rules load in its own window.
- [ ] Answer discovery batch 2 (Q1–Q5) · @waiting
    Waiting on: Riley.
