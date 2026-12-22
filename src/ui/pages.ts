// The pages in the side menu, in order (design §11, the canvas's
// "B · Clear" boards), and the build step that fills each one
// (docs/07-build-plan.md). Settings has its Look card from step 0b; This
// month and Budget are built (step 5), Tracking: its transactions (step 6),
// sorting rules (step 7) and budget vs actual (step 8), Bills (step 9), and
// Money order (step 10). Purchase (step 11, D77) is in the menu until
// settlement, and after it only when shown again (App, purchasePageShown).
// Loan and what-ifs has the loan schedule and redraw (step 12), and the rates
// and levies (step 13). Net worth is built in step 14, Investing in step 15,
// and Super in step 15b.

export type PageId =
  | 'month'
  | 'budget'
  | 'tracking'
  | 'bills'
  | 'money-order'
  | 'purchase'
  | 'loan'
  | 'net-worth'
  | 'investing'
  | 'super'
  | 'settings'

export type Page = { id: PageId; name: string; builtIn: string }

export const PAGES: readonly Page[] = [
  { id: 'month', name: 'This month', builtIn: 'step 5' },
  { id: 'budget', name: 'Budget', builtIn: 'step 5' },
  { id: 'tracking', name: 'Tracking', builtIn: 'steps 6 to 8' },
  { id: 'bills', name: 'Bills', builtIn: 'step 9' },
  { id: 'money-order', name: 'Money order', builtIn: 'step 10' },
  { id: 'purchase', name: 'Purchase', builtIn: 'step 11' },
  { id: 'loan', name: 'Loan and what-ifs', builtIn: 'steps 12 and 13' },
  { id: 'net-worth', name: 'Net worth', builtIn: 'step 14' },
  { id: 'investing', name: 'Investing', builtIn: 'step 15' },
  { id: 'super', name: 'Super', builtIn: 'step 15b' },
  { id: 'settings', name: 'Settings', builtIn: 'steps 3 to 11' },
]
