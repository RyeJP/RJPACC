// Dates as the screens show them: 12 Dec 2026.
import { MONTHS, shortMonth } from './words'

/** A YYYY-MM-DD date in words, e.g. "12 Dec 2026". */
export function showDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** A YYYY-MM-DD date without its year, as the Tracking table shows a month's: "18 Mar". */
export function dayMonth(d: string): string {
  const [, m, day] = d.split('-').map(Number)
  return `${day} ${shortMonth(m)}`
}

/** A month (YYYY-MM) in words: "March 2027". */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

/** The month (YYYY-MM) `by` months after this one (before, if negative). */
export function addMonths(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  const n = y * 12 + (m - 1) + by
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`
}

/** "today", "1 day ago", "8 days ago" (or "in 3 days" for a later date). */
export function daysAgo(days: number): string {
  if (days === 0) return 'today'
  const n = Math.abs(days)
  const words = `${n} day${n === 1 ? '' : 's'}`
  return days > 0 ? `${words} ago` : `in ${words}`
}
