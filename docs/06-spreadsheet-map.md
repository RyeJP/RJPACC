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
- **Schedule:** a 360-month table behind Redraw and Investing. *Not yet mapped cell by cell; to be mapped before the what-if step (D7 part 4).*
- **Redraw:** a separate projection: starting balance (or an override), redraw available, an extra monthly payment, one redraw in a chosen month; shows interest with and without extras, interest saved, months saved, debt and redraw at a chosen month.

## 4. What-ifs

- **Rates:** rate shifts from −2 to +3 points: the new repayment and each plan's monthly surplus. A second table: cash kept at settlement from 0 to 50 000 → loan, repayment, surplus.
- **Levies:** a special levy of 5 000 to 30 000 on Riley's lot, less what's saved in the levy reserve by the due date, paid over N interest-free months → each plan's monthly surplus.
- **Investing:** ETF value after 5, 10, 20 and 30 years for a monthly amount at an after-tax return; and "ETFs first" vs "loan first" for the same monthly outlay.

## Things to confirm (Q10)

*Confirmed 2026-12-18 (log §4): the reserve target includes the mortgage (D19); the maximum price becomes a setting (D20); no other bill patterns are needed (D21); irregular income gets room (D22).*

- The reserve target uses the Emergency plan's expenses **including the mortgage**. Intended?
- Purchase's status check has the maximum price written into the formula. In the app it would be a setting.
- Quarterly bills must start in Jan, Feb or Mar; costs paid on other patterns (e.g. two-monthly) can't be entered. Needed?
- Pay is one monthly figure from one payslip; there's no line for income that varies (overtime, tax refund).
