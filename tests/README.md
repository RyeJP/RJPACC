# Tests

Tests and made-up test data only: never Riley's real figures or bank exports. Run them all with `npm test` (the commit check runs them too).

- `theme.test.ts`: B's named colours match `docs\03-design.md` §11 in both themes, no colour is written anywhere else, and text is readable (at least 4.5:1).
- `app.test.tsx`: the side menu's nine pages, switching between them, Settings › Look (kept in budget.json), Settings › Data and backups, the backup reminder (every page, Not now, I've backed it up, the days setting), the dev copy's pretend date, and what's shown when the data can't be read or saved. Files kept in memory.
- `xlsx.test.ts`: the workbook reader (`src\workbook\xlsx.ts`) on small workbooks built in the test.
- `made-up-workbook.test.ts`: the two made-up workbooks hold every made-up input and Excel's result for every formula, and the figures hang together; the leak check's rules.
- `engine-workbook.test.ts`: the engine (`src\engine\`) against Excel: every formula on Spending, Subscriptions, Summary, Purchase, Reserve and Periods in both made-up workbooks, and none left out; reading a workbook's inputs (`src\workbook\budget-inputs.ts`), odd cells included.
- `data-files.test.ts`: `budget.json` and a year's transactions saved and read back unchanged; the engine's figures the same from the file as from the made-up workbook's inputs; IDs and last-changed times; a file that isn't right refused, saying where, and never written over; opening on the first run.
- `saver.test.ts`: saving by itself: one save after a burst of changes, one write at a time, a failed save kept and tried again, closing.
- `backup.test.ts`: the reminder's count: 29 days no, 30 yes, from the first run, month and year ends, 29 February, daylight saving.
- `import-workbook.test.ts`: importing the workbook (`src\workbook\import.ts`, `importInto`): both made-up workbooks into `budget.json`, the engine then giving Excel's Summary figures, the bill months, importing over a budget (a partner's records kept, same-named lines keeping their IDs), what counts as empty, the layout check, the comparison with stored figures, and odd month cells.
- `import-ui.test.tsx`: the import on screen: the preview, Import, replacing with the old budget kept as `budget.before-import.json`, a failed save, Cancel, Close and Escape, a file that isn't a workbook, and This month's hint while the budget is empty.
- `budget-edit.test.ts`: editing the budget's data: removing a record and the `removed` list (D52), people (at most two; Riley never removed; a partner only once they own nothing), the import's removals, and amounts as typed and shown (D55).
- `budget-ui.test.tsx`: the budget screens (step 5) on the made-up workbook: This month's figures against the engine's, Budget's lines with "same" and "paused", editing, adding and removing lines and income in their dialog (Cancel, Escape, refused amounts, the keyboard kept inside), the period switch and the Periods card, the Household / person switch, Settings › People and Plans and money order.
- `engine.test.ts`: the engine on small budgets worked out by hand, for what the workbooks don't reach: every frequency, pay per person, owners and views, the funding check's other answers, Funding gap, a paused reserve.

`fixtures\` holds the made-up workbooks (`made-up-budget.xlsx`: Build reserve; `made-up-budget-ready.xlsx`: Ready), made by `npm run made-up-workbook` from `scripts\made-up-workbook\inputs.json` (docs\05-explainers.md, "The made-up workbook"). Every figure and name in them is invented. Read them with `helpers\made-up.ts`: `madeUp().input('Spending!C5')`, `madeUp('ready').figure('Summary!C15')`.

The Rust side's own tests (saving safely, the allowed file names) run with `cargo test` in `src-tauri\` (not in the commit check: a first build takes over a minute).

`tmp\` is scratch space for scripts (e.g. `npm run icons`); it isn't kept in git.
