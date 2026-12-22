# How the source spreadsheet works

A map of `Homeowner_Budget_Complete.xlsx` (Riley's Downloads folder, 2026-12-17), read 2026-12-18 for discovery §1. **Logic only:** no amounts from the workbook are copied here, since they're Riley's real figures (workspace rules). The workbook itself is never committed.

It has 15 sheets. Blue cells are inputs; everything else is formulas. One choice on Summary, the **tracking plan** (Normal, Frugal or Emergency), picks which plan the trackers and projections use.

## 1. The budget

**Frequencies.** Weekly 52, Fortnightly 26, Monthly 12, Quarterly 4, Annual 1 times a year (a table on Guide). A cost's monthly amount is `amount × times a year ÷ 12`. Periods shows each line as weekly (`monthly × 12 ÷ 52`), fortnightly (`× 12 ÷ 26`), monthly and annual.

**Spending.** Each cost has a frequency and three amounts: Normal, a Frugal override and an Emergency override. **A blank override uses Normal; zero pauses the cost.** Costs are in two groups:
- living costs (groceries, takeaway, hobbies, car, phone, medical…, a Subscriptions line, and six spare rows);
- home costs excluding the loan (council rates, water, strata levies, contents insurance, power and internet, a repairs reserve, a special-levy reserve).

**Subscriptions.** The same three-amount pattern per service, with three spare rows. Its yearly totals per plan, ÷ 12, feed the Subscriptions line in Spending. Also shows the yearly saving of Frugal over Normal.

**Summary: monthly cash flow, one column per plan:**

1. take-home pay (one net monthly figure, entered);
2. minus living costs, the mortgage repayment and home costs = **left before transfers**;
3. minus the **cash buffer** to keep = **above buffer** (never below zero);
4. **emergency reserve top-up** = the smaller of "above buffer" and what the reserve still needs (only when Purchase says Funded);
5. **ETF contribution** = the smaller of "above buffer" and the ETF target, only when the investment check says Ready;
6. **extra loan repayment** = the smaller of what's left above buffer and the extra-loan target, only when Ready;
7. cash left after transfers, and ETFs per year at this pace.

**Investment check:** "Funding gap" if Purchase isn't Funded; else "Build reserve" while the reserve is short of its target; else "Ready". **The Emergency plan never invests or pays extra** (its ETF and extra-repayment cells are fixed at zero).

Settings on Summary: net pay, cash buffer, ETF target, extra loan target, tracking plan, calendar year.

## 2. Tracking

- **Actuals:** one figure per line per month (Jan–Dec), typed by hand, and a "month complete?" Yes/No per month. Plan per month comes from Periods (selected plan). Year-to-date actual sums only **closed** months; "ahead" = plan × closed months − actual (for pay: actual − plan, so positive is good on every line).
- **Bills:** for each quarterly or annual cost and subscription, the first due month; the sheet spreads the per-bill amount across the year (quarterly: every three months from a first month of Jan, Feb or Mar). Totals per month, and the yearly value still unscheduled (no month chosen).
- **Reserve:** opening balance = cash kept at settlement; a ledger of dated cash in and out with a running balance. **Target = months to cover × the Emergency plan's total monthly expenses** (which includes the mortgage). Shows months covered, and months to reach the target at each plan's top-up pace.
- **NetWorth:** a settlement row (price, loan, cash kept), then end-of-month property value, loan, cash, ETFs, super and other debts → equity and net worth.

All tracking is tied to one calendar year; the Guide says to save a separate copy each year end.

## 3. Purchase and loan

- **Purchase:** price, rate, term (1–30 years), approved loan limit; settlement costs (legal, inspections, moving, transfer duty, LMI, registration, adjustments); funding (gift, savings) and cash to keep.
  - deposit = smaller of price and (gift + savings − costs − cash to keep);
  - loan = price − deposit; LVR = loan ÷ price;
  - repayment = Excel `PMT(rate ÷ 12, years × 12, loan)` (principal and interest; loan ÷ months if the rate is 0);
  - funding gap = loan over the limit + any shortfall in cash kept; status "Check inputs", "Shortfall" or "Funded".
- **Schedule:** a 360-month table behind Redraw and Investing, mapped cell by cell in §5 below (step 1, 2026-12-20).
- **Redraw:** a separate projection: starting balance (or an override), redraw available, an extra monthly payment, one redraw in a chosen month; shows interest with and without extras, interest saved, months saved, debt and redraw at a chosen month.

## 4. What-ifs

- **Rates:** rate shifts from −2 to +3 points: the new repayment and each plan's monthly surplus. A second table: cash kept at settlement from 0 to 50 000 → loan, repayment, surplus.
- **Levies:** a special levy of 5 000 to 30 000 on Riley's lot, less what's saved in the levy reserve by the due date, paid over N interest-free months → each plan's monthly surplus.
- **Cell by cell** (step 13, log §27): Rates A5:A7 and A9:A12 are the rate changes (fractions, −0.5 to 0.5; A8 is a fixed 0); B = `MAX(0, Purchase!B7 + A)`; C = `IFERROR(IF(B=0, Purchase!B6/Purchase!B8/12, −PMT(B/12, Purchase!B8×12, Purchase!B6)), 0)`; D:F = Summary B10:D10 (left before transfers) + Purchase B11 − C. Rates A17:A21 are cash kept; B = `MAX(0, Purchase!B5 − MAX(0, Purchase!B25 − Purchase!B21 − A))`; C its repayment at Purchase B7 over B8; D:F as above. Levies B4 saved so far, B5 months until due (0–120), B6 instalment months (1–120); B7 = `INDEX(Spending!F33:H33, 1, Summary!B29)`, the tracking plan's monthly amount on Spending row 33 (the building levy fund); B8 = B4 + B5 × B7; A11:A16 levies; B = `MAX(0, A − B8)`, C = `B / MAX(1, B6)`, D:F = Summary B10:D10 − C. Only D:F < 0 is coloured (red); the notes also mention amber below the cash buffer and red loans over the limit. RJPACC holds B5 as a due month (D92) and the Spending row as a chosen line (D91).
- **Investing:** ETF value after 5, 10, 20 and 30 years for a monthly amount at an after-tax return; and "ETFs first" vs "loan first" for the same monthly outlay.

## 5. The Schedule sheet, cell by cell

Mapped 2026-12-20 for step 1 (log §12). Rows 5 to 364 are months 1 to 360 (column A holds the month number); rows 1–4 are the title, a note and the headings. Every row's formulas are the same as row 5's, moved down a row, except where row 5 starts from an opening figure. `r` is Purchase's annual rate (Purchase B7).

**Columns B–K follow Redraw** (its own copy of the loan, with extras and one redraw). Each is 0 once the month is past Redraw's months remaining (B8: the term override, else 12 × Purchase's term).

| Col | Heading | Month 1 (row 5) | Later months |
|---|---|---|---|
| B | Base opening | Redraw B6 (the override, else Purchase's loan) | last month's D |
| C | Base interest | B × r ÷ 12 | the same |
| D | Base closing | max(0, B + C − Redraw B10), rounded to 8 decimals | the same |
| E | Extra plan opening | Redraw B6 | last month's J |
| F | Redraw taken | in Redraw B12's month only, if E > 0: the smaller of the redraw available (Redraw B7) and the redraw asked for (B13) | the same, with last month's K as the redraw available |
| G | Interest | (E + F) × r ÷ 12 | the same |
| H | Required paid | the smaller of E + F + G and Redraw B10 | the same |
| I | Extra paid | the smaller of what's still owed after H, and Redraw B11 | the same |
| J | Loan closing | max(0, E + F + G − H − I), rounded to 8 decimals | the same |
| K | Redraw left | 0 once J is 0.0001 or less; else max(0, Redraw B7 + I − F) | the same, from last month's K |

Redraw B10, the monthly payment: the override (B9) if given, else `PMT(r ÷ 12, B8, B6)` (B6 ÷ B8 if the rate is 0).

What Redraw reads from it: interest without extras = sum of C; with extras = sum of G; interest saved = the difference; extra paid = sum of I; redraw received = sum of F; months saved = months with D above 0.01 less months with J above 0.01, or "Check term" if either loan is still above 0.01 at the end of the term (or there's no loan); debt and redraw at the inspection month = J and K in the smaller of B14 and B8; unpaid at the term's end = J in month B8.

Built in step 12 (log §25, `src\engine\loan.ts`): every cell in columns B to K and Redraw B6, B8, B10 and B17 to B25 match Excel in both made-up workbooks; the Ready one sets Redraw's three overrides (B5, B9, B15) so their branches are tested too (D86). Once settled, RJPACC dates the months from the month after settlement (D84) and pays the bank's repayment unless an override is typed (D87).

**Columns L–P follow Investing** (always the loan at settlement, Purchase B6, and Purchase's repayment B11, whatever Redraw says). `m` is Investing's monthly return, B10 = (1 + annual return)^(1/12) − 1; `c` is the comparison amount, Investing B7.

| Col | Heading | Month 1 (row 5) | Later months |
|---|---|---|---|
| L | Loan first debt | max(0, loan × (1 + r ÷ 12) − M) | max(0, last L × (1 + r ÷ 12) − M) |
| M | Loan first paid | the smaller of loan × (1 + r ÷ 12) and B11 + c | the same, from last month's L |
| N | ETF first value | Investing B5 × (1 + m) + B11 + c − the smaller of loan × (1 + r ÷ 12) and B11 | last N × (1 + m) + B11 + c − the smaller of last P × (1 + r ÷ 12) and B11 |
| O | Loan first value | Investing B5 × (1 + m) + B11 + c − M | last O × (1 + m) + B11 + c − M |
| P | ETF first debt | max(0, loan × (1 + r ÷ 12) − B11) | max(0, last P × (1 + r ÷ 12) − B11) |

So "ETFs first" pays only the required repayment and invests c, then invests the whole repayment too once its loan is paid; "loan first" puts the repayment and c into the loan, then invests everything once it's paid. Investing's comparison table reads N, P, O and L at months 60, 120, 240 and 360 (rows 64, 124, 244, 364) for 5, 10, 20 and 30 years; the advantage of ETFs first = (N − P) − (O − L).

Investing's own projections (not from Schedule): for 5, 10, 20 and 30 years, `FV(m, years × 12, −contribution, −opening ETFs)` for three contributions: the comparison amount, what the tracking plan allows now (Summary row 15) and once funded (Reserve row 17).

Built in step 15 (log §29, `src\engine\investing.ts`): every cell in columns L to P and Investing B8 to B10, B13 to F16 and B21 to F24 match Excel in both made-up workbooks; the Ready one has its own B5 to B7 (D103). Investing's inputs: B5 opening ETF value (kept as Net worth's settlement ETFs, D94), B6 net annual return (the workbook allows −0.99 to 1), B7 monthly contribution (0 to 100,000,000). Once settled, RJPACC starts the comparison from today rather than settlement (D100).

**Stored results.** The workbook was written by a script (openpyxl), not saved by Excel: its formulas carry no stored results until Excel opens and saves it (the file asks for a full calculation on opening). Riley's copy has been saved in Excel since: step 4 found its Summary results and they match RJPACC's (log §15). The import reads only inputs, and uses stored results only to check itself (D51); the made-up workbooks are saved by Excel, so they have results too (05-explainers, "Inside an .xlsx").

**Figures written into the template.** Purchase B29's funding status has the maximum price written into its formula, and Purchase B5's validation limits the price to the same figure (D20 makes it a setting). Other numbers written into formulas are tolerances (0.005, 0.01, 0.0001) or the schedule's length.

## Things to confirm (Q10)

*Confirmed 2026-12-18 (log §4): the reserve target includes the mortgage (D19); the maximum price becomes a setting (D20); no other bill patterns are needed (D21); irregular income gets room (D22).*

- The reserve target uses the Emergency plan's expenses **including the mortgage**. Intended?
- Purchase's status check has the maximum price written into the formula. In the app it would be a setting.
- Quarterly bills must start in Jan, Feb or Mar; costs paid on other patterns (e.g. two-monthly) can't be entered. Needed?
- Pay is one monthly figure from one payslip; there's no line for income that varies (overtime, tax refund).
