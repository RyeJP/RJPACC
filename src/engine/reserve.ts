// The emergency reserve (workbook Reserve sheet; design §5; D19, D41).
import { sum } from './budget'
import type { ReserveMovement } from './types'

export interface ReservePosition {
  /** Cash kept at settlement, never below zero (B5). */
  opening: number
  /** Cash in since settlement (B6). */
  deposits: number
  /** Cash out since settlement, as a positive number (B7). */
  withdrawals: number
  /** What's in the reserve now (B8). */
  balance: number
  /** Months to cover × the Emergency plan's total monthly expenses, mortgage included (B10, D19). */
  target: number
  /** What's still to save to reach the target, never below zero (B11). */
  remaining: number
  /** How many months of Emergency spending the balance covers (B12). */
  monthsCovered: number
  /** The balance after each ledger entry, in order (D21 onwards). */
  runningBalance: number[]
}

/**
 * Where the reserve stands. `emergencyExpenses` is the Emergency plan's total
 * monthly expenses (Summary D9), which includes the mortgage repayment (D19).
 */
export function reservePosition(
  cashAfterSettlement: number,
  movements: ReserveMovement[],
  monthsToCover: number,
  emergencyExpenses: number,
): ReservePosition {
  const opening = Math.max(0, cashAfterSettlement)
  const deposits = sum(movements.map((m) => m.cashIn))
  const withdrawals = sum(movements.map((m) => m.cashOut))
  const balance = opening + deposits - withdrawals
  const target = monthsToCover * emergencyExpenses
  let cashIn = 0
  let cashOut = 0
  const runningBalance = movements.map((m) => {
    cashIn += m.cashIn
    cashOut += m.cashOut
    return opening + cashIn - cashOut
  })
  return {
    opening,
    deposits,
    withdrawals,
    balance,
    target,
    remaining: Math.max(0, target - balance),
    monthsCovered: emergencyExpenses === 0 ? 0 : balance / emergencyExpenses,
    runningBalance,
  }
}

/** Months until the reserve reaches its target at a monthly top-up: 0 if it's there; "Paused" if nothing goes in (B16). */
export function monthsToTarget(remaining: number, topUp: number): number | 'Paused' {
  if (remaining === 0) return 0
  return topUp > 0 ? Math.ceil(remaining / topUp) : 'Paused'
}
