# RJPACC: notes for Claude

The workspace rules (`C:\RJP_Development\CLAUDE.md`) and Riley's user-level rules apply. This file is the project's own: filled in as the build settles. Decisions: `docs\02-decisions-index.md`; the plan: `docs\07-build-plan.md`; the design and the look: `docs\03-design.md` (§11, B · Clear).

## Commands

```
npm run typecheck        types (a few seconds)
npm test                 tests, vitest (about 10 s; 882 on 2026-12-22)
npm run made-up-workbook -- "<real workbook>"    remake tests\fixtures\made-up-budget*.xlsx with Excel (about 30 s; add --list to see what's replaced)
npm run dev              the dev copy in its window ("RJPACC (dev copy)", orange icon), Vite on port 5180
npm run dev:web          the screens in a browser at http://localhost:5180, no Tauri
npm run build:web        the screens bundled into dist\
npm run icons            every icon size from src-tauri\icons\source\*.svg
npm run guide-pdf        docs\08-how-to-use.pdf from docs\08-how-to-use.md, printed by Edge (a few seconds)
npm run build            the installer, src-tauri\target\release\bundle\nsis\RJPACC_<version>_x64-setup.exe (§ Release)
cargo check              in src-tauri\: the Rust side compiles (first time about 1.5 min)
cargo test               in src-tauri\: the Rust side's tests (saving safely, file names, the years listed, the ING exports folder); not in the commit hook
```

The commit hook runs the type check and the tests (`.claude\fja-checks.json`).

## Looking at it

`npx vite --port 5199 --strictPort` (add `--bypass-lock` when Riley's dev copy is running: Vite otherwise refuses a second server for the folder, naming port 5180; the lock only stops the second server, so bypassing it leaves Riley's untouched), then `C:\FJA_Development\FJA_DOCS\tools\look.mjs` with a steps file in the scratchpad; both themes when the look changes (switch with Settings › Look, or `page.emulateMedia({ colorScheme })` for Match Windows), compared with the canvas's "B · Clear" boards (design §11). Stop the server by PID afterwards. Port 5180 is the dev copy's (Riley's): never use it for checks.

## Release

Follow the `fja-release` skill (log §31, D111–D113). The version is in `package.json` (and `package-lock.json`'s two lines), `src-tauri\tauri.conf.json` and `src-tauri\Cargo.toml`, always the same: `tests\version.test.ts` fails the commit if they differ. A fix goes up the last number (1.0.1), something new the middle one (1.1.0). Settings › Data and backups shows it.

1. Change the version in the three files; `cargo check` in `src-tauri\` updates `Cargo.lock`.
2. `npm run build` (about 2½ minutes; keep-awake on it): the installer is `src-tauri\target\release\bundle\nsis\RJPACC_<version>_x64-setup.exe`, about 2 MB, not in git. Check its size and its version (`(Get-Item <file>).VersionInfo`).
3. **Never run the release build or the installer**: it uses Riley's `Documents\RJPACC`. Check the screens in a debug build of the same `dist\` instead (§ Known traps, the data folders): it has the same content security policy.
4. Record it in the log and in `05-explainers.md` § Installing RJPACC (the version history); bring `docs\08-how-to-use.md` up to the new version (its first line, and anything the release changes on screen) and run `npm run guide-pdf`; commit, push, then `git tag v<version>` and `git push origin v<version>`.
5. Riley installs it over the old one (close RJPACC first); the data folder is never touched by installing. Not code-signed: SmartScreen may ask, More info › Run anyway.

## Known traps

- **Real financial data never goes in the repo.** The source workbook (`C:\Users\RILEY\Downloads\Homeowner_Budget_Complete.xlsx`) and ING exports hold Riley's real pay, balances and transactions. Tests use made-up figures only; `.gitignore` keeps spreadsheets and bank files out, except under `tests\`.
- **Reading the workbook:** there's no `openpyxl`; `py -I` with `zipfile` and `xml.etree` reads it (an `.xlsx` is a zip of XML), or the project's own reader (`src\workbook\xlsx.ts`, run with `node` from a script in `tests\tmp\`: Node won't load a `C:/…` import path). Copy it into its own new folder in Claude's scratchpad first, since it's a downloaded file. Never print its amounts or names: mask them, as `npm run made-up-workbook -- … --list` does.
- **The made-up workbooks** (log §12, D36–D39): change them only through `scripts\made-up-workbook\inputs.json` and the script, never by saving them in Excel, which writes the Office user's name and the folder into the file (the script takes both out; the leak check fails on them). If the leak check flags a made-up value, change the value: it equals a real one. Made-up test data elsewhere (tests' examples) must not borrow Riley's real line names either.
- **Excel through COM** (`excel-fill.ps1`) starts its own hidden Excel; stop only that one, by the process ID it writes down, never every `EXCEL.EXE` (Riley's may be open).
- **Colours only in `src\ui\styles.css`**, by name, and matching the table in `03-design.md` §11: `tests\theme.test.ts` reads that table, so a colour change goes in both, and nowhere else in `src\`.
- **The data folders** (D43): the installed app's is `Documents\RJPACC`, the dev copy's `Documents\RJPACC (dev copy)`; both are Riley's (the dev copy's holds real figures from step 4). Claude's checks never use either: run a debug build (`npx tauri build --debug --no-bundle --config <scratchpad>\check.conf.json`, with its own identifier) with `RJPACC_DATA_DIR`, `RJPACC_EXPORTS_DIR` and `WEBVIEW2_USER_DATA_FOLDER` pointing into the scratchpad, and WebView2's remote debugging (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`) for Playwright to connect to (log §14). Only debug builds listen to `RJPACC_DATA_DIR` and `RJPACC_EXPORTS_DIR`.
- **The ING exports folders** (step 18, D121): the installed app's is `C:\RJP_Documents\ING exports`, the dev copy's `C:\RJP_Documents\ING exports (dev copy)`; Riley's, holding real exports. Without `RJPACC_EXPORTS_DIR` a debug build lists, reads and moves files in the dev copy's, so every check sets it.
- **Vitest's "reading 'config'" start-up failure** (every file fails before any test runs) comes now and then, mostly on the first run after many files change; run it again. If the commit hook hits it, retry the commit. If it keeps failing in Claude's Git Bash shell (it did in step 6, after the shell's working folder had moved into `src-tauri` and back), run the tests from PowerShell instead, from `C:\RJP_Development\DEV_RJPACC\RJPACC`: they passed there straight away.
- **ING exports are Riley's real transactions**: read only on Riley's PC, for their layout only (counts and pass or fail, never a date, description or figure), from a copy in a new scratchpad folder, deleted afterwards (log §17). Tests use the made-up exports in `tests\fixtures\`.
- **No `--` inside an SVG comment** (the icon drawings): Tauri's icon tool refuses the file ("comment contains '--'").
