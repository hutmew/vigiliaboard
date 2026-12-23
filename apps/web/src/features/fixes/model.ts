import { SEVERITIES, type Tone } from '@/data/display'
import type { Finding, Fix, FixCheck, Severity } from '@/data/types'
import { plural } from '@/lib/format'

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Severity, number>

export interface FixItem {
  fix: Fix
  /** The findings it covers, highest severity first. */
  findings: Finding[]
  /** Their severities, highest first, each once. */
  severities: Severity[]
}

export function fixItem(fix: Fix, findingsById: ReadonlyMap<string, Finding>): FixItem {
  const findings = fix.findingIds
    .map((id) => findingsById.get(id))
    .filter((f): f is Finding => f !== undefined)
    .sort((a, b) => SEVERITY_RANK[a.severity.level] - SEVERITY_RANK[b.severity.level])
  return { fix, findings, severities: [...new Set(findings.map((f) => f.severity.level))] }
}

// ── Static verification checks ──────────────────────────────────────────────

export const CHECK_STATUS: Record<FixCheck['status'], { label: string; tone: Tone }> = {
  failed: { label: 'Failed', tone: 'danger' },
  passed: { label: 'Passed', tone: 'success' },
  skipped: { label: 'Skipped', tone: 'neutral' },
}

const CHECK_ORDER = Object.keys(CHECK_STATUS) as FixCheck['status'][]

export const failedChecks = (fix: Fix): FixCheck[] => fix.checks.filter((c) => c.status === 'failed')

/** "1 failed · 2 passed", bad news first. Empty when there are no checks. */
export function checksSummary(fix: Fix): string {
  if (fix.checks.length > 0 && fix.checks.every((c) => c.status === 'passed')) return `All ${plural(fix.checks.length, 'check')} passed`
  return CHECK_ORDER.map((s) => [s, fix.checks.filter((c) => c.status === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${CHECK_STATUS[s].label.toLowerCase()}`)
    .join(' · ')
}
