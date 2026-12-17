# RJPACC explainers

What's particular to this project, in plain words.

<!-- contents -->
**Contents**

- [How Claude's rules files stack up](#how-claudes-rules-files-stack-up)
- [How the hooks know which workspace they're in](#how-the-hooks-know-which-workspace-theyre-in)
- [An installed app built with web technology](#an-installed-app-built-with-web-technology)
- [The money order in the spreadsheet](#the-money-order-in-the-spreadsheet)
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

## The money order in the spreadsheet

The heart of the workbook (Summary) is a fixed order for spare money each month. Pay minus costs is what's left. Then: keep the cash buffer; top up the emergency reserve until it covers N months of Emergency-plan spending; only then put money into ETFs; then extra loan repayments. It's a **waterfall**: each step only gets what the step before leaves over. The app will keep this order (D7 part 3); the details are in `06-spreadsheet-map.md` § 1.
