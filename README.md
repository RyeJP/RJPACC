# RJPACC

## What it is

A budgeting and planning app for Riley's household, built from the homeowner budget spreadsheet.

## Status

Discovery complete and the build plan ([docs/07-build-plan.md](docs/07-build-plan.md)) agreed (2026-12-18). Step 0a, the look: Riley picked B, Clear (D33), now drawn for every page on the design canvas; next, step 0b, the app skeleton in that look. No app code yet. See the last **Status** line in [docs/02-discovery-log.md](docs/02-discovery-log.md).

## The idea in one paragraph

Riley's budget workbook already holds a good model: three plans (Normal, Frugal, Emergency), a fixed order for spare money (buffer, emergency reserve, ETFs, extra loan repayments), bills by month, and what-ifs for the home loan, rates, strata levies and investing. But it's fifteen tabs, one calendar year per copy, and actual spending is typed in as monthly totals. RJPACC keeps the model and makes it easy to use day to day: purchases entered as they happen or imported from ING, one clear view of the month, and history that carries on across years. PC first, phone later.

## What it is not

- Not a bank feed or a payments app: it never connects to the bank; spending comes in by hand or from exported CSV files.
- Not tax or financial advice: projections are illustrations from the figures entered.
- Not an FJA tool: it lives in Riley's personal workspace, `C:\RJP_Development`.

## Related projects

None yet. It shares the FJA tools and way of working (decision D2).

## Repo layout

```
README.md, CLAUDE.md
.claude\fja-checks.json   tests the commit check runs (none yet)
docs\                     the project's memory (vision, discovery log, decisions index, design, questions, explainers, spreadsheet map)
tests\                    tests and made-up test data only
```

## Docs

Start with [docs/02-decisions-index.md](docs/02-decisions-index.md), then [docs/04-open-questions.md](docs/04-open-questions.md).
