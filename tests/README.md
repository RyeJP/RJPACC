# Tests

Tests and made-up test data only: never Riley's real figures or bank exports. Run them all with `npm test` (the commit check runs them too).

- `theme.test.ts`: B's named colours match `docs\03-design.md` §11 in both themes, no colour is written anywhere else, and text is readable (at least 4.5:1).
- `app.test.tsx`: the side menu's nine pages, switching between them, and Settings › Look.
- `xlsx.test.ts`: the workbook reader (`src\workbook\xlsx.ts`) on small workbooks built in the test.
- `made-up-workbook.test.ts`: the two made-up workbooks hold every made-up input and Excel's result for every formula, and the figures hang together; the leak check's rules.
- `engine-workbook.test.ts`: the engine (`src\engine\`) against Excel: every formula on Spending, Subscriptions, Summary, Purchase, Reserve and Periods in both made-up workbooks, and none left out; reading a workbook's inputs (`src\workbook\budget-inputs.ts`), odd cells included.
- `engine.test.ts`: the engine on small budgets worked out by hand, for what the workbooks don't reach: every frequency, pay per person, owners and views, the funding check's other answers, Funding gap, a paused reserve.

`fixtures\` holds the made-up workbooks (`made-up-budget.xlsx`: Build reserve; `made-up-budget-ready.xlsx`: Ready), made by `npm run made-up-workbook` from `scripts\made-up-workbook\inputs.json` (docs\05-explainers.md, "The made-up workbook"). Every figure and name in them is invented. Read them with `helpers\made-up.ts`: `madeUp().input('Spending!C5')`, `madeUp('ready').figure('Summary!C15')`.

`tmp\` is scratch space for scripts (e.g. `npm run icons`); it isn't kept in git.
