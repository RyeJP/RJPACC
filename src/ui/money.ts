// Figures on screen, and amounts typed in (D55): tables to the cent, the big
// headline figures in whole dollars, and the Investing page's projections in
// whole dollars too (D102). The engine never rounds (D42); only these do, for
// showing.

/** A figure to the cent, with a real minus sign, as the canvas's boards show them: "2,150.40", "−310.00". */
export function money(n: number): string {
  const text = Math.abs(n).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return n < -0.004 ? `−${text}` : text
}

/** A headline figure in whole dollars: "$930", "−$1,250". */
export function dollars(n: number): string {
  const rounded = Math.round(Math.abs(n))
  const text = `$${rounded.toLocaleString('en-AU')}`
  return n < 0 && rounded !== 0 ? `−${text}` : text
}

/** A projection in a table, in whole dollars with no $ sign, as the canvas's Investing board shows them: "34,845", "−377,922" (D102). */
export function wholeDollars(n: number): string {
  const rounded = Math.round(Math.abs(n))
  const text = rounded.toLocaleString('en-AU')
  return n < 0 && rounded !== 0 ? `−${text}` : text
}

/** What was typed into an amount box. */
export type Amount = { ok: true; value: number | null } | { ok: false; problem: string }

/**
 * Reads an amount as typed: "1200", "$1,200.50", " 45.5 " are all fine;
 * blank is null (an override's "same as Normal"); 0 is 0 ("paused"). No minus:
 * every amount in the budget is money going out, or pay coming in. Decimals
 * aren't limited to cents: the workbook's own inputs sometimes have more (a
 * yearly figure ÷ 52), and a line opened and saved unchanged must stay as it is.
 */
export function parseAmount(text: string): Amount {
  const t = text.trim()
  if (t === '') return { ok: true, value: null }
  const plain = t.replace(/^\$/, '').replace(/,(?=\d{3}(\D|$))/g, '')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(plain)) {
    return { ok: false, problem: /^[-−]/.test(t) ? 'An amount can’t be below zero' : 'An amount in dollars and cents, like 1,200 or 45.50' }
  }
  const value = Number(plain)
  // A figure past this has no place in a household budget; a long enough one would be saved as nothing (JSON has no Infinity).
  if (!Number.isFinite(value) || value > MAX_AMOUNT) return { ok: false, problem: 'An amount up to 999,999,999' }
  return { ok: true, value }
}

/** A transaction's amount from its whole cents, as the Tracking board shows it: "+3,100.00", "−86.45". */
export function centsText(cents: number): string {
  const text = money(Math.abs(cents) / 100)
  return cents > 0 ? `+${text}` : cents < 0 ? `−${text}` : text
}

/**
 * Whole cents from an amount as typed (parseAmount's value), or null if it has
 * finer than cents: a transaction is money that moved, so always whole cents
 * (design §4). The amount is a decimal, a hair off what was typed
 * (05-explainers, "Money in whole cents"), so it's compared with itself
 * written to two decimals rather than multiplied by 100 and checked.
 */
export function toCents(value: number): number | null {
  return Number(value.toFixed(2)) === value ? Math.round(value * 100) : null
}

/** The largest amount a box takes. */
export const MAX_AMOUNT = 999_999_999

/** An amount put back in a box: "1200.5" shows as "1200.50"; whole dollars, and anything finer than cents, exactly as stored. */
export function amountText(n: number | null): string {
  if (n === null) return ''
  if (Number.isInteger(n)) return String(n)
  return Number(n.toFixed(2)) === n ? n.toFixed(2) : String(n)
}
