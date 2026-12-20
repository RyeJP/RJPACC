// What a transaction is, as a chip (design §11), on Tracking and in the ING
// import's preview: Not sorted warm, Not spending quiet; a paired fee and its
// rebate as the Tracking board names them (step 7, D64).
import { PAIR, type BudgetFile, type Transaction } from '../data/types'
import { SHARED } from '../engine/types'
import { KIND_NAMES, ownerName } from './words'

export function WhatChip({ t, budget }: { t: Transaction; budget: BudgetFile }) {
  if (t.kind === 'unsorted') return <span className="chip warn">{KIND_NAMES.unsorted}</span>
  if (t.kind === 'not-spending' && t.sortedBy === PAIR) return <span className="chip quiet">{t.cents < 0 ? 'Fee, rebated' : 'Rebate'}</span>
  if (t.kind === 'not-spending') return <span className="chip quiet">{KIND_NAMES['not-spending']}</span>
  if (t.kind === 'spending') return <span className="chip">{budget.lines.find((l) => l.id === t.line)?.name ?? 'A removed line'}</span>
  if (t.kind === 'income') {
    const owner = budget.accounts.find((a) => a.id === t.account)?.owner ?? SHARED
    return <span className="chip">{owner === SHARED ? KIND_NAMES.income : `${KIND_NAMES.income}: ${ownerName(owner, budget.people)}`}</span>
  }
  return <span className="chip">{KIND_NAMES[t.kind]}</span>
}
