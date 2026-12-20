// Step 3: the backup reminder's count (design §7; D25, D45). The screens'
// side (the banner, I've backed it up, Not now) is in app.test.tsx.
import { describe, expect, it } from 'vitest'
import { backupDue, daysBetween, daysSinceBackup } from '../src/data/backup'
import { localDate } from '../src/data/today'

const s = (lastBackup: string | null, backupDays = 30, firstRun = '2027-01-01') => ({ lastBackup, backupDays, firstRun })

describe('days between two dates', () => {
  it('counts calendar days, over month and year ends and 29 February', () => {
    expect(daysBetween('2027-01-01', '2027-01-01')).toBe(0)
    expect(daysBetween('2027-01-31', '2027-02-01')).toBe(1)
    expect(daysBetween('2027-12-15', '2028-01-14')).toBe(30)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2) // 2028 is a leap year
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
  })

  it("isn't moved by daylight saving (Melbourne's starts 3 October 2027)", () => {
    expect(daysBetween('2027-09-20', '2027-10-20')).toBe(30)
    expect(daysBetween('2027-03-20', '2027-04-19')).toBe(30) // and ends 4 April
  })
})

describe('the reminder', () => {
  it('shows once 30 days have passed since the last backup, not before', () => {
    expect(backupDue(s('2027-03-01'), '2027-03-30')).toBe(false) // 29 days
    expect(backupDue(s('2027-03-01'), '2027-03-31')).toBe(true) // 30 days
    expect(backupDue(s('2027-03-01'), '2027-06-01')).toBe(true)
  })

  it('counts from the first run until the first backup (D45)', () => {
    expect(daysSinceBackup(s(null, 30, '2027-01-05'), '2027-02-03')).toBe(29)
    expect(backupDue(s(null, 30, '2027-01-05'), '2027-02-03')).toBe(false)
    expect(backupDue(s(null, 30, '2027-01-05'), '2027-02-04')).toBe(true)
  })

  it('pressing I\'ve backed it up restarts the count', () => {
    expect(backupDue(s('2027-01-05'), '2027-04-01')).toBe(true)
    expect(backupDue(s('2027-04-01'), '2027-04-01')).toBe(false)
    expect(daysSinceBackup(s('2027-04-01'), '2027-04-01')).toBe(0)
  })

  it('follows a changed number of days', () => {
    expect(backupDue(s('2027-03-01', 7), '2027-03-07')).toBe(false)
    expect(backupDue(s('2027-03-01', 7), '2027-03-08')).toBe(true)
    expect(backupDue(s('2027-03-01', 1), '2027-03-02')).toBe(true)
  })
})

describe("today's date", () => {
  it("is this PC's calendar day, not UTC's", () => {
    expect(localDate(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05')
    expect(localDate(new Date(2027, 11, 31, 23, 59))).toBe('2027-12-31')
  })
})
