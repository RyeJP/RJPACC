# RJPACC: notes for Claude

The workspace rules (`C:\RJP_Development\CLAUDE.md`) and Riley's user-level rules apply. This file is the project's own: filled in as the build settles.

## Build, test, run, look at it

Nothing built yet (discovery). Tests will live in `tests\` and run with one command, listed in `.claude\fja-checks.json`.

## Release

Not decided yet.

## Known traps

- **Real financial data never goes in the repo.** The source workbook (`C:\Users\RILEY\Downloads\Homeowner_Budget_Complete.xlsx`) and ING exports hold Riley's real pay, balances and transactions. Tests use made-up figures only; `.gitignore` keeps spreadsheets and bank files out, except under `tests\`.
- **Reading the workbook:** there's no `openpyxl`; `py -I` with `zipfile` and `xml.etree` reads it (an `.xlsx` is a zip of XML). Copy it into its own new folder in Claude's scratchpad first, since it's a downloaded file.
