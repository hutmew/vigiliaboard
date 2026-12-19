/**
 * How Settings presents what it shows: read-only enforcement per engine, the
 * capability rows, the wording of each kind of exclusion rule and budget. The
 * values a person changes live in @/data/settings.
 */
import type { CapabilitySupport, Engine, EngineId } from '@/data/types'
import { CAPABILITY_LABEL } from '@/data/display'
import type { BudgetScope, ExclusionKind, ExclusionRule } from '@/data/settings'

// ── Capabilities ────────────────────────────────────────────────────────────

export type CapabilityKey = keyof typeof CAPABILITY_LABEL | 'readOnly'

/** The rows of the capability table, in order, with what each one buys the person running scans. */
export const CAPABILITIES: readonly { key: CapabilityKey; label: string; about: string }[] = [
  { key: 'structuredOutput', label: CAPABILITY_LABEL.structuredOutput, about: 'Results arrive in Vigilia Board’s finding schema' },
  { key: 'costReporting', label: CAPABILITY_LABEL.costReporting, about: 'Each run’s cost, for Usage and budgets' },
  { key: 'budgetLimit', label: CAPABILITY_LABEL.budgetLimit, about: 'A scan stops at its budget' },
  { key: 'readOnly', label: 'Read-only enforcement', about: 'The engine cannot change files or run commands' },
]

const READ_ONLY: Record<EngineId, { support: CapabilitySupport; note?: string }> = {
  'claude-code': { support: 'yes', note: 'Tools limited to Read, Grep and Glob; the engine refuses the rest' },
  antigravity: { support: 'partial', note: 'No read-only switch; Vigilia Board mounts the snapshot read-only and checks it after each run' },
  'agent-engine': { support: 'yes' },
}

export function capabilityOf(engine: Engine, key: CapabilityKey): { support: CapabilitySupport; note?: string } {
  return key === 'readOnly' ? READ_ONLY[engine.id] : { support: engine.capabilities[key], note: engine.capabilityNotes[key] }
}

// ── Exclusion rules ─────────────────────────────────────────────────────────

/** How each kind of rule reads on screen: its name, what it counts, and how to write one. */
export const EXCLUSION_KIND: Record<ExclusionKind, { label: string; plural: string; unit: string; field: string; placeholder: string; hint: string }> = {
  path: {
    label: 'Path',
    plural: 'Paths',
    unit: 'file',
    field: 'Path pattern',
    placeholder: 'generated/**',
    hint: 'A glob relative to the repository root.',
  },
  rule: {
    label: 'Rule ID',
    plural: 'Rule IDs',
    unit: 'candidate',
    field: 'Rule ID',
    placeholder: 'dos.regex-backtracking',
    hint: 'Enter the rule ID as it appears on a finding.',
  },
}

/** Whether a rule applies under the repository scope (null = all repositories). */
export const appliesIn = (rule: ExclusionRule, scope: string | null): boolean =>
  !scope || rule.repositoryId === null || rule.repositoryId === scope

/** What the rule removed in the last 30 days under the scope, or null when no scan has applied it. */
export function excludedIn(rule: ExclusionRule, scope: string | null): number | null {
  if (!rule.excluded) return null
  if (scope) return rule.excluded[scope] ?? 0
  return Object.values(rule.excluded).reduce((n, v) => n + v, 0)
}

// ── Budgets ─────────────────────────────────────────────────────────────────

/** Narrowest first: each limit must fit inside the next. */
export const BUDGET_SCOPES: readonly BudgetScope[] = ['scan', 'repository', 'workspace']

export const BUDGET: Record<BudgetScope, { label: string; noun: string; about: string }> = {
  scan: { label: 'Per scan', noun: 'per-scan limit', about: 'Each individual scan' },
  repository: { label: 'Repository, monthly', noun: 'repository monthly limit', about: 'Each repository, per calendar month' },
  workspace: { label: 'Workspace, monthly', noun: 'workspace monthly limit', about: 'All repositories, per calendar month' },
}

export const ALERT_RATIO = 0.8
