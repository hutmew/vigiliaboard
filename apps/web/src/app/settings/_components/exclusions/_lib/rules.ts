import type { ExclusionKind, ExclusionRule } from '@/data/settings'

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

const RULE_ID = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

/** Why the pattern cannot be added, or null when it can. */
export function patternError(kind: ExclusionKind, pattern: string, repositoryId: string | null, rules: readonly ExclusionRule[]): string | null {
  if (!pattern) return null
  if (kind === 'path' && pattern.startsWith('/')) return 'Write the path from the repository root, without a leading /.'
  if (kind === 'rule' && !RULE_ID.test(pattern)) return 'Write the rule ID as findings show it, such as injection.sql.'
  const same = rules.filter((r) => r.kind === kind && r.pattern === pattern)
  if (same.some((r) => r.repositoryId === null)) return 'A rule for every repository already excludes this.'
  if (same.some((r) => r.repositoryId === repositoryId)) return 'This rule already exists.'
  return null
}
