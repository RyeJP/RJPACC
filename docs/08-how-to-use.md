# How to use RJPACC

For version 1.2.0, 22 December 2026. The words in **bold** are what the screen says.

## The basics

- **Open it** from the Start menu: RJPACC (blue icon).
- **Your data** is in `Documents\RJPACC`. Nothing goes online.
- **It saves by itself**, half a second after each change. There's no Save button. A box on a page is saved when you leave it or press Enter.
- **The menu** on the left lists the pages. Purchase is there only until settlement.
- **Household or one person:** with two people, a switch at the top of This month, Budget, Tracking, Bills and Super shows everything (**Household**) or one person's things plus the Shared ones.
- **Light or dark:** Settings › Look.

## Setting up, once

1. **Bring in the budget.** Settings › Data and backups › **Import workbook**. Choose the spreadsheet, check the preview says **Matches the workbook**, then press **Import** (**Import and replace** if there's a budget already). Or type the budget in on the Budget page instead.
2. **Add a partner** if there is one: Settings › People › **Add a partner**.
3. **Check the plan settings** in Settings › Plans and money order:
   - **Plan being tracked**: Normal, Frugal or Emergency. Tracking and the projections use it.
   - **The loan has**: Redraw or Offset account.
   - **Cash buffer to keep, a month**, **ETF target, a month**, **Extra loan target, a month**, **Reserve covers, months**, **Maximum purchase price**.
   - **Tracking starts**: transactions before this date are kept but not shown or counted.
4. **Accounts.** The first ING import adds ING Orange Everyday for you. Add any others in Settings › Accounts › **Add an account**.

Importing the workbook again replaces Shared and Riley's lines and income, the plan settings, the purchase, the reserve ledger and the bill months. It keeps the partner's own lines, the accounts, the transactions and the settlement. The budget as it was is saved first as `budget.before-import.json`.

## The budget

Budget page: **Add income**, **Add a line** (Living costs, Home costs) or **Add a service** (Subscriptions). Click any row to change or remove it.

- **Income** is regular net pay only. Bonuses and refunds are tracked, never budgeted.
- **Each line** has a name, an owner (Shared or a person), how often it's paid (weekly, fortnightly, monthly, quarterly, annual) and an amount for each plan.
- **Amounts are as paid**: a weekly line holds its weekly amount.
- **Frugal and Emergency boxes:** blank means the same as Normal; **0** means paused in that plan; any other amount is that plan's own.
- **Quarterly and annual lines** need a first due month. Bills and budget vs actual use it to plan the bill in the months it falls due.

## Every few days: transactions

### Bring in an ING export (the folder way)

1. In ING's website, download the CSV export into `C:\RJP_Documents\ING exports`.
2. Switch back to RJPACC. A blue card at the top offers the file.
3. Press **Import**, check the preview, then press **Add** (it shows how many).
4. RJPACC moves the file into `ING exports\Imported`.

- **Overlapping exports are safe.** Rows already in are recognised and skipped. If nothing is new, press **Move to Imported**.
- **Not now** hides the card until RJPACC next opens.
- **Rows before Tracking starts** are skipped.
- **From anywhere else:** Tracking › **Import ING CSV** and choose the file.

To make the browser save there: Edge › Settings › Downloads › turn on "Ask me what to do with each download", then choose the folder the first time; it remembers it. Or drag the file there from Downloads (Settings › Data and backups › **Open folder** beside the ING exports folder).

### Undo an import

Tracking › **Undo this import** takes out every row of the latest import. The file stays in `Imported`; move it back into `ING exports` to import it again.

### Type one in

Tracking › **Add a transaction**: the date, description, amount, money out or in, the account and what it is.

- Typed-in transactions can be changed or removed.
- Imported ones are the bank's record: only what they are can be changed.

### Sort them

Click a transaction and choose what it is:

- **a budget line**, for spending (a refund sorted to a line counts against it);
- **Pay** or **Irregular income**;
- **Mortgage**, **ETF contribution** or **Extra repayment**;
- **Not spending**, for transfers between your own accounts (the move into the reserve included);
- **Not sorted**, until you decide. Not sorted still counts as spending.

### Sorting rules

A rule sorts every transaction whose description starts with its words, now and in later imports.

- **Make one** from the **New rule?** card on Tracking (**Make the rule** or **Skip**), or tick **Also make a rule** in a transaction's dialog.
- **Matching:** the start of the description, whole words, any capitals. When two rules match, the longer one wins (`COLES EXPRESS` beats `COLES`).
- **What you sort by hand stays as you chose.** A rule changes only Not sorted transactions and those a rule sorted. Choosing Not sorted for one a rule matches doesn't stick: pick a line, or change the rule.
- **Change or delete** rules in Settings › Sorting rules. Deleting one sends its transactions back to Not sorted.
- **International fees and their rebates** are paired by themselves as Not spending. A fee with no rebate stays Not sorted.

## Every month

1. **Bring in and sort the month's transactions** (above).
2. **Reserve top-up:** once money has moved into the emergency reserve, Money order › **Add an entry** (or a withdrawal when some is used).
3. **Close the month:** on Tracking, under the transactions, the budget vs actual card for that month › **Mark (month) complete**. It asks first if some are still Not sorted. A complete month counts in the year to date and keeps the plan it was compared with. **Mark (month) not complete** reopens it.
4. **Net worth** › **Add a month-end**. It starts from last month's figures and the loan as scheduled: type the statements' figures over them.
5. **Offset balance** (if the loan has an offset): Loan and what-ifs › The offset account › **Add a balance**, from the bank's app.
6. **Super** (when a statement comes): Super › **Add a balance**.

## Backing up

After 30 days without a backup, a banner shows at the top of every page.

1. Press **Open folder**.
2. Copy the whole `RJPACC` folder to the USB drive.
3. Press **I've backed it up**.

**Not now** hides the banner until RJPACC next opens. Change the days in Settings › Data and backups › **Remind me after, days**.

## When the purchase settles

Purchase › **Settlement has happened**: the date, **Loan balance at settlement**, **Cash kept**, **Interest rate, %** and the bank's **Monthly repayment**. From then on every page counts with these figures, and Purchase leaves the menu.

Settings › Data and backups shows the settlement: **Change**, **Settlement hasn't happened** (back to the estimates), and **Show it** to bring the Purchase page back as a what-if.

## The pages

| Page | What it shows | What you do there |
|---|---|---|
| This month | Each plan's take-home pay less spending, where the rest goes, the emergency reserve | Look |
| Budget | Income, the lines by group, totals by week, fortnight, month or year | Add and change income and lines |
| Tracking | A month's transactions; search through every month; budget vs actual below | Import, add, sort, undo an import, mark a month complete |
| Bills | Quarterly and annual bills across the year, what's due this month and next, what has no month yet | **Choose its month** for unscheduled bills; click a bill to change it |
| Money order | The investment check, this month step by step, the reserve against its target, the reserve ledger | **Add an entry** to the ledger |
| Purchase | The purchase estimates and the funding check (until settlement) | Change the estimates; **Settlement has happened** |
| Loan and what-ifs | The loan's balance, rate, repayment and payoff date; paying extra or a redraw (or the offset); a rate change; cash kept; a special levy | Try figures; add offset balances |
| Net worth | Net worth and equity, the chart, every month-end | **Add a month-end**; click a row to change it |
| Investing | What a monthly amount into ETFs could grow to; ETFs first or loan first | Change the amount and return |
| Super | Each person's balances and projection to retirement, in today's dollars | **Add a balance**; set each person's salary, rates and fees |
| Settings | Look, data and backups, people, plans, accounts, sorting rules | Change settings |

Projections are illustrations from the figures entered, not financial advice.

## If something goes wrong

- **A bad change was saved:** close RJPACC, then in `Documents\RJPACC` rename `budget.previous.json` to `budget.json`. That's the save before the last one.
- **A workbook import went wrong:** close RJPACC, then rename `budget.before-import.json` to `budget.json`.
- **Anything worse:** close RJPACC and copy the folder back from the USB backup.
- **A message says budget.json isn't right:** RJPACC saves nothing until it's fixed, so the file is as it was. Put back the previous copy or the backup, as above.

## Installing a new version

1. Close RJPACC.
2. Run the new `RJPACC_<version>_x64-setup.exe`. If Windows says it protected your PC: **More info** › **Run anyway**.
3. Your data isn't touched. The version is at the end of Settings › Data and backups.
