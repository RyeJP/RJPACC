# RJPACC: notes for Claude

The workspace rules (`C:\RJP_Development\CLAUDE.md`) and Riley's user-level rules apply. This file is the project's own: filled in as the build settles. Decisions: `docs\02-decisions-index.md`; the plan: `docs\07-build-plan.md`; the design and the look: `docs\03-design.md` (§11, B · Clear).

## Commands

```
npm run typecheck        types (a few seconds)
npm test                 tests, vitest (about 2 s; 15 on 2026-12-20)
npm run dev              the dev copy in its window ("RJPACC (dev copy)", orange icon), Vite on port 5180
npm run dev:web          the screens in a browser at http://localhost:5180, no Tauri
npm run build:web        the screens bundled into dist\
npm run icons            every icon size from src-tauri\icons\source\*.svg
npm run build            the installer (step 16)
cargo check              in src-tauri\: the Rust side compiles (first time about 1.5 min)
```

The commit hook runs the type check and the tests (`.claude\fja-checks.json`).

## Looking at it

`npx vite --port 5199 --strictPort`, then `C:\FJA_Development\FJA_DOCS\tools\look.mjs` with a steps file in the scratchpad; both themes when the look changes (switch with Settings › Look, or `page.emulateMedia({ colorScheme })` for Match Windows), compared with the canvas's "B · Clear" boards (design §11). Stop the server by PID afterwards. Port 5180 is the dev copy's (Riley's): never use it for checks.

## Release

Not decided yet (step 16). The version is in `package.json`, `src-tauri\tauri.conf.json` and `src-tauri\Cargo.toml`, always the same.

## Known traps

- **Real financial data never goes in the repo.** The source workbook (`C:\Users\RILEY\Downloads\Homeowner_Budget_Complete.xlsx`) and ING exports hold Riley's real pay, balances and transactions. Tests use made-up figures only; `.gitignore` keeps spreadsheets and bank files out, except under `tests\`.
- **Reading the workbook:** there's no `openpyxl`; `py -I` with `zipfile` and `xml.etree` reads it (an `.xlsx` is a zip of XML). Copy it into its own new folder in Claude's scratchpad first, since it's a downloaded file.
- **Colours only in `src\ui\styles.css`**, by name, and matching the table in `03-design.md` §11: `tests\theme.test.ts` reads that table, so a colour change goes in both, and nowhere else in `src\`.
- **No `--` inside an SVG comment** (the icon drawings): Tauri's icon tool refuses the file ("comment contains '--'").
