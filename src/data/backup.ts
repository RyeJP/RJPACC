// The backup reminder (design §7; D23, D25, D44, D45). Riley copies the data
// folder to a USB drive by hand, so RJPACC can't see a backup happen: Riley
// tells it ("I've backed it up"), and it counts the days since. Until the first
// backup, it counts from the day RJPACC first made its data (D45).
//
// Days are counted between calendar dates (YYYY-MM-DD), never clock times, so
// daylight saving or the time of day can't move the reminder by a day.
import type { StoredSettings } from './types'

/** Whole days from one date to a later one (YYYY-MM-DD each). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

function utc(d: string): number {
  const [y, m, day] = d.split('-').map(Number)
  return Date.UTC(y, m - 1, day)
}

type BackupSettings = Pick<StoredSettings, 'lastBackup' | 'firstRun' | 'backupDays'>

/** Days since the last backup, or since the first run if there's been none. */
export function daysSinceBackup(s: BackupSettings, today: string): number {
  return daysBetween(s.lastBackup ?? s.firstRun, today)
}

/** Whether the reminder shows: the set number of days (30) have passed. */
export function backupDue(s: BackupSettings, today: string): boolean {
  return daysSinceBackup(s, today) >= s.backupDays
}
