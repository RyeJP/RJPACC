// Frequencies and periods (workbook Guide A20:B24 and the Periods sheet).
import type { Frequency, PayFrequency } from './types'

/** How many times a year each frequency comes round. */
export const TIMES_A_YEAR: Record<Frequency | PayFrequency, number> = {
  weekly: 52,
  fortnightly: 26,
  monthly: 12,
  quarterly: 4,
  annual: 1,
}

/** An amount paid at a frequency, as a monthly average: amount × times a year ÷ 12 (Spending F5). */
export function monthly(amount: number, frequency: Frequency | PayFrequency): number {
  return (amount * TIMES_A_YEAR[frequency]) / 12
}

/** An amount paid at a frequency, as a yearly total: amount × times a year (Subscriptions F5). */
export function annual(amount: number, frequency: Frequency | PayFrequency): number {
  return amount * TIMES_A_YEAR[frequency]
}

/** One monthly figure shown four ways. */
export interface Periods {
  weekly: number
  fortnightly: number
  monthly: number
  annual: number
}

/** A monthly figure as weekly (× 12 ÷ 52), fortnightly (× 12 ÷ 26), monthly and annual (Periods B5:E5). */
export function periods(monthlyFigure: number): Periods {
  return {
    weekly: (monthlyFigure * 12) / 52,
    fortnightly: (monthlyFigure * 12) / 26,
    monthly: monthlyFigure,
    annual: monthlyFigure * 12,
  }
}
