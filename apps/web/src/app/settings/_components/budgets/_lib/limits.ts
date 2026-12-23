import type { BudgetScope, Budgets } from '@/data/settings'
import { formatUsd } from '@/lib/format'

/** Narrowest first: each limit must fit inside the next. */
export const BUDGET_SCOPES: readonly BudgetScope[] = ['scan', 'repository', 'workspace']

export const BUDGET: Record<BudgetScope, { label: string; noun: string; about: string }> = {
  scan: { label: 'Per scan', noun: 'per-scan limit', about: 'Each individual scan' },
  repository: { label: 'Repository, monthly', noun: 'repository monthly limit', about: 'Each repository, per calendar month' },
  workspace: { label: 'Workspace, monthly', noun: 'workspace monthly limit', about: 'All repositories, per calendar month' },
}

export const ALERT_RATIO = 0.8

export type Draft = Record<BudgetScope, string>

export const toDraft = (b: Budgets): Draft => ({ scan: b.scan.toFixed(2), repository: b.repository.toFixed(2), workspace: b.workspace.toFixed(2) })

const AMOUNT = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/

/** The limits the draft asks for, or why each one cannot be saved. Each limit must fit inside the next wider one. */
export function readDraft(draft: Draft): { values: Partial<Budgets>; errors: Partial<Record<BudgetScope, string>> } {
  const values: Partial<Budgets> = {}
  const errors: Partial<Record<BudgetScope, string>> = {}
  for (const s of BUDGET_SCOPES) {
    const text = draft[s].trim()
    if (!AMOUNT.test(text)) {
      errors[s] = 'Enter an amount in US dollars, such as 25.50 or 1,000.00.'
      continue
    }
    const decimal = text.replaceAll(',', '').replace(/^0+(?=\d)/, '')
    const [dollars, cents = ''] = decimal.split('.')
    const expected = `${dollars}.${cents.padEnd(2, '0')}`
    const amount = Number(decimal)
    if (amount === 0) errors[s] = 'Enter more than $0.'
    else if (amount.toFixed(2) !== expected || formatUsd(amount).replace(/[$,]/g, '') !== expected) {
      errors[s] = 'Enter a smaller amount that can be saved exactly.'
    } else values[s] = amount
  }
  BUDGET_SCOPES.slice(0, -1).forEach((s, i) => {
    const wider = BUDGET_SCOPES[i + 1]!
    const v = values[s]
    const w = values[wider]
    if (v !== undefined && w !== undefined && v > w) errors[s] = `Must not be more than the ${BUDGET[wider].noun} (${formatUsd(w)}).`
  })
  return { values, errors }
}
