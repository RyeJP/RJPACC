# RJPACC vision

## In a paragraph

RJPACC is a PC app (D8) for tracking and planning Riley's household money. It keeps everything Riley's budget workbook already does well, reproducing its numbers exactly (D10): three plans (Normal, Frugal, Emergency), a fixed order for spare money (buffer, emergency reserve, ETFs, extra loan repayments), bills by month, and what-ifs for the home loan, interest rates, strata levies and investing. On top of that it adds what a spreadsheet does badly: spending entered as it happens or imported from ING (D5), sorted by rules that are learnt once and then applied by themselves (D11), one clear view instead of fifteen tabs, and a history that carries on from year to year (D15).

## Who it's for

Riley, and possibly a partner later (D16). Every line, account and income has an owner (Shared, Riley or the partner), so the household's budget and each person's budget come from the same figures (D30). It's for someone who knows the workbook's ideas but wants to *use* them weekly without maintaining formulas.

## What "done" looks like for the first version

All six parts work (D14), in the order they're built (D7):

1. **The budget and its three plans:** income per person, costs and subscriptions with frequencies and plan overrides, monthly cash flow per plan.
2. **Tracking:** ING CSV imports and hand entry from 1 January 2027 (D28), sorting rules, budget vs actual by month and year, the bills calendar.
3. **The money order:** the emergency reserve ledger and target, the investment check, what spare money goes where.
4. **The what-ifs:** the purchase (until settlement, D6, D18), loan and redraw, interest rates, strata levies.
5. **Net worth** month by month, and **superannuation** tracked for each person (D81).
6. **ETF projections**, and ETFs first versus loan first; **super projected** for the years ahead (D81).

When it's installed and Riley has stopped opening the spreadsheet, the first version is done.

## Principles

- **The workbook's numbers, exactly.** Tests prove every figure matches a made-up copy of the workbook (D10).
- **Riley's data stays on Riley's PC.** No cloud, no bank connection; backups to USB, with a reminder (D9, D23, D25). Never in git.
- **Simple to use.** Plain words, one clear page per job, every action by clicks (no dragging needed).
- **Built so it can grow:** a phone version (D4, D8) and sharing data between phone and PC (D13) later, without starting again.

## What it is not

- Not connected to the bank: transactions come from exported CSV files or are typed in.
- Not financial or tax advice: projections illustrate the figures entered.
- Not a planner for irregular income: that counts only once received (D26).
