// Today's date, YYYY-MM-DD, on this PC's calendar (not UTC: at 8 am in
// Melbourne it's still yesterday in UTC).
//
// The dev copy can pretend it's a later day, to try the backup reminder
// without waiting a month (Settings › Dev copy). The pretend date is kept in
// the dev copy's own window storage, never in the data, and the installed
// RJPACC never reads it.
import { isDate } from './check'

export const PRETEND_KEY = 'rjpacc.pretendToday'

export function localDate(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

/** The dev copy's pretend date, if one is set. */
export function pretendDate(): string | null {
  try {
    const v = localStorage.getItem(PRETEND_KEY)
    return isDate(v) ? v : null
  } catch {
    return null
  }
}

export function setPretendDate(date: string | null): void {
  try {
    if (date === null) localStorage.removeItem(PRETEND_KEY)
    else localStorage.setItem(PRETEND_KEY, date)
  } catch {
    // Storage refused: the pretend date lasts until the window closes.
  }
}

/** Today: the real date, or in the dev copy the pretend one if set. */
export function today(dev: boolean): string {
  return (dev && pretendDate()) || localDate()
}
