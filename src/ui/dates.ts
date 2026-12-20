// Dates as the screens show them: 12 Dec 2026.

/** A YYYY-MM-DD date in words, e.g. "12 Dec 2026". */
export function showDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** "today", "1 day ago", "8 days ago" (or "in 3 days" for a later date). */
export function daysAgo(days: number): string {
  if (days === 0) return 'today'
  const n = Math.abs(days)
  const words = `${n} day${n === 1 ? '' : 's'}`
  return days > 0 ? `${words} ago` : `in ${words}`
}
