/**
 * Overview figures. Pure functions of the in-scope findings, fixes and scans
 * (pass them through inScope first); the page only lays them out.
 */
import { SCAN_STATUS, SEVERITIES } from '@/data/display'
import { isOpen, lastDays } from '@/data/metrics'
import type { DetectionState, Finding, Fix, Level, Scan, Severity } from '@/data/types'

// ── Needs a decision ────────────────────────────────────────────────────────

export interface Decisions {
  /** Open findings nobody has triaged (workflow new). */
  untriaged: number
  /** Open findings detected again after they were closed. */
  reopened: number
  fixesToReview: number
}

export const decisions = (findings: readonly Finding[], fixes: readonly Fix[]): Decisions => ({
  untriaged: findings.filter((f) => f.state.workflow === 'new').length,
  reopened: findings.filter((f) => isOpen(f) && f.state.detection === 'reopened').length,
  fixesToReview: fixes.filter((f) => f.status === 'proposed').length,
})

// ── Finding status period ───────────────────────────────────────────────────

export type Period = '7d' | '30d' | 'all'

const PERIOD: Record<Period, { label: string; days: number | null }> = {
  '7d': { label: '7 days', days: 7 },
  '30d': { label: '30 days', days: 30 },
  all: { label: 'All time', days: null },
}

export const DEFAULT_PERIOD: Period = '30d'
export const PERIOD_OPTIONS = (Object.keys(PERIOD) as Period[]).map((value) => ({ value, label: PERIOD[value].label }))

/** `?period=` → a period (default 30 days). */
export const parsePeriod = (value: string | null): Period => (value && Object.hasOwn(PERIOD, value) ? (value as Period) : DEFAULT_PERIOD)

/** The period's length in days, or null for all time. */
export const periodDays = (period: Period): number | null => PERIOD[period].days

/** Findings first detected within the period (its first day included, today last). */
export function detectedIn(findings: readonly Finding[], period: Period): Finding[] {
  const days = PERIOD[period].days
  if (days === null) return [...findings]
  const from = lastDays(days)[0] ?? ''
  return findings.filter((f) => f.firstSeenAt.slice(0, 10) >= from)
}

// ── Priority findings ───────────────────────────────────────────────────────

/** The severities the priority table lists. */
export const PRIORITY_SEVERITIES: readonly Severity[] = ['critical', 'high']

const LEVEL_WEIGHT: Record<Level, number> = { high: 3, medium: 2, low: 1 }

/**
 * Detection's share of the score: an issue that came back or just appeared
 * goes up; one the latest complete scan no longer saw goes down.
 */
const DETECTION_WEIGHT: Record<DetectionState, number> = {
  reopened: 1.5,
  new: 1.25,
  persisting: 1,
  unknown: 0.75,
  not_observed: 0.5,
}

export const priorityScore = (f: Finding): number =>
  LEVEL_WEIGHT[f.confidence.level] * LEVEL_WEIGHT[f.likelihood.level] * DETECTION_WEIGHT[f.state.detection]

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Severity, number>

/** Open Critical and High findings, highest score first; ties go to the higher severity, then the most recently seen. */
export function priorityFindings(findings: readonly Finding[]): Finding[] {
  return findings
    .filter((f) => isOpen(f) && PRIORITY_SEVERITIES.includes(f.severity.level))
    .sort(
      (a, b) =>
        priorityScore(b) - priorityScore(a) ||
        SEVERITY_RANK[a.severity.level] - SEVERITY_RANK[b.severity.level] ||
        b.lastSeenAt.localeCompare(a.lastSeenAt),
    )
}

// ── Scans ───────────────────────────────────────────────────────────────────

/** Scans running or queued, newest first (the order useLiveScans gives). */
export const activeScans = (scans: readonly Scan[]): Scan[] => scans.filter((s) => SCAN_STATUS[s.status].active)
