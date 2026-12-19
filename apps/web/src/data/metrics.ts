/**
 * Counts and sums the screens show. Pure functions: pass them what the store
 * holds (useFindings(), …) after the repository scope (inScope).
 */
import { TODAY, engineById, engines, modelLabel, repositories, repositoryById } from './base'
import { BILLING_SOURCE_LABEL, SCAN_METHOD_LABEL, SEVERITIES, STAGES, type Stage } from './display'
import type { BillingSource, Finding, ScanMethod, Severity, UsageRecord } from './types'

// ── Findings ────────────────────────────────────────────────────────────────

/** Open = any workflow but closed. */
export const isOpen = (f: Finding): boolean => f.state.workflow !== 'closed'

export function stageOf(f: Finding): Stage {
  switch (f.state.workflow) {
    case 'new':
      return 'new'
    case 'triaged':
      return 'triaged'
    case 'in_progress':
    case 'awaiting_verification':
      return 'in_progress'
    case 'closed':
      return f.state.closeReason === 'fixed' ? 'fixed' : 'closed_other'
  }
}

function tally<K extends string, T>(keys: readonly K[], items: readonly T[], keyOf: (item: T) => K): Record<K, number> {
  const counts = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>
  for (const item of items) counts[keyOf(item)] += 1
  return counts
}

/** Open findings per severity, every severity present. */
export const openBySeverity = (findings: readonly Finding[]): Record<Severity, number> =>
  tally(SEVERITIES, findings.filter(isOpen), (f) => f.severity.level)

/** Findings per stage: the four stages (New, Triaged, In progress, Fixed) and Closed (other), shown apart. */
export const countByStage = (findings: readonly Finding[]): Record<Stage, number> => tally(STAGES, findings, stageOf)

/** The last `days` dates, oldest first, ending on `end` (YYYY-MM-DD). */
export function lastDays(days: number, end: string = TODAY): string[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(`${end}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() - (days - 1 - i))
    return d.toISOString().slice(0, 10)
  })
}

/** When the finding was last closed as fixed (its Activity), or null. */
export function fixedAt(f: Finding): string | null {
  const event = f.events.findLast((e) => e.axis === 'workflow' && e.to === 'closed' && e.toCloseReason === 'fixed')
  return f.state.workflow === 'closed' && f.state.closeReason === 'fixed' ? (event?.at ?? null) : null
}

export interface NewFixedDay {
  /** YYYY-MM-DD */
  date: string
  /** Findings first seen that day. */
  new: number
  /** Findings closed as fixed that day. */
  fixed: number
}

/** New vs Fixed per day over the last `days` days, for the given severities (Critical and High by default). */
export function newVsFixed(
  findings: readonly Finding[],
  days = 7,
  severities: readonly Severity[] = ['critical', 'high'],
): NewFixedDay[] {
  const picked = findings.filter((f) => severities.includes(f.severity.level))
  return lastDays(days).map((date) => ({
    date,
    new: picked.filter((f) => f.firstSeenAt.startsWith(date)).length,
    fixed: picked.filter((f) => fixedAt(f)?.startsWith(date)).length,
  }))
}

// ── Cost ────────────────────────────────────────────────────────────────────

/** A sum of costs. `pending` counts records whose cost is not final yet: show "Pending", never $0, when usd is 0 and pending > 0. */
export interface Cost {
  usd: number
  pending: number
}

const sumCost = (records: readonly UsageRecord[]): Cost => ({
  usd: Number(records.reduce((n, r) => n + (r.costUsd ?? 0), 0).toFixed(2)),
  pending: records.filter((r) => r.costUsd === null).length,
})

export interface UsageTotals {
  cost: Cost
  scans: number
  inputTokens: number
  outputTokens: number
  /** Cost by who pays. */
  byBilling: Record<BillingSource, Cost>
}

export function usageTotals(records: readonly UsageRecord[]): UsageTotals {
  return {
    cost: sumCost(records),
    scans: records.reduce((n, r) => n + r.scans, 0),
    inputTokens: records.reduce((n, r) => n + r.inputTokens, 0),
    outputTokens: records.reduce((n, r) => n + r.outputTokens, 0),
    byBilling: {
      subscription_quota: sumCost(records.filter((r) => r.billingSource === 'subscription_quota')),
      key_owner: sumCost(records.filter((r) => r.billingSource === 'key_owner')),
    },
  }
}

/** What usage can be grouped by. */
export type UsageDimension = 'engine' | 'model' | 'repository' | 'method' | 'billing'

const METHODS: readonly ScanMethod[] = ['repository', 'continuous', 'scheduled']

/** Each dimension's keys in a fixed order (the order chart colours follow), how a record maps to one, and its label. */
const DIMENSIONS: Record<UsageDimension, { label: string; keys: readonly string[]; keyOf: (r: UsageRecord) => string; nameOf: (key: string) => string }> = {
  engine: { label: 'Engine', keys: engines.map((e) => e.id), keyOf: (r) => r.engine, nameOf: (k) => engineById(k)?.name ?? k },
  model: {
    label: 'Model',
    keys: engines.flatMap((e) => e.models.map((m) => `${e.id}/${m.id}`)),
    keyOf: (r) => `${r.engine}/${r.model}`,
    nameOf: (k) => {
      const [engine = '', model = ''] = k.split('/')
      return modelLabel(engine, model)
    },
  },
  repository: { label: 'Repository', keys: repositories.map((r) => r.id), keyOf: (r) => r.repositoryId, nameOf: (k) => repositoryById(k)?.fullName ?? k },
  method: { label: 'Scan type', keys: METHODS, keyOf: (r) => r.method, nameOf: (k) => SCAN_METHOD_LABEL[k as ScanMethod] },
  billing: {
    label: 'Billing',
    keys: ['subscription_quota', 'key_owner'],
    keyOf: (r) => r.billingSource,
    nameOf: (k) => BILLING_SOURCE_LABEL[k as BillingSource],
  },
}

export const USAGE_DIMENSION_LABEL = Object.fromEntries(Object.entries(DIMENSIONS).map(([k, d]) => [k, d.label])) as Record<UsageDimension, string>

export interface UsageGroup {
  key: string
  label: string
  /** Chart colour slot (0–7) by the entity's fixed place, or null for "Other". */
  colorIndex: number | null
  cost: Cost
  scans: number
  inputTokens: number
  outputTokens: number
  /** Cost per date, in the order of the `dates` passed to usageBy (empty without them). */
  byDate: Cost[]
}

/** Most series a chart shows before the rest fold into "Other". */
const MAX_SERIES = 7

/**
 * Usage per group, largest cost first. With more than seven groups the
 * smallest fold into one "Other" group (key "other"). Colours follow the
 * entity's fixed order among the groups kept. Pass `dates` to get a cost per
 * date in each group's `byDate`, for a stacked bar chart.
 */
export function usageBy(records: readonly UsageRecord[], by: UsageDimension, dates: readonly string[] = []): UsageGroup[] {
  const dim = DIMENSIONS[by]
  const keys = [...new Set(records.map(dim.keyOf))]
  const group = (key: string, label: string, rows: readonly UsageRecord[], colorIndex: number | null): UsageGroup => ({
    key,
    label,
    colorIndex,
    cost: sumCost(rows),
    scans: rows.reduce((n, r) => n + r.scans, 0),
    inputTokens: rows.reduce((n, r) => n + r.inputTokens, 0),
    outputTokens: rows.reduce((n, r) => n + r.outputTokens, 0),
    byDate: dates.map((d) => sumCost(rows.filter((r) => r.date === d))),
  })
  const rowsOf = (key: string) => records.filter((r) => dim.keyOf(r) === key)
  const ranked = keys.sort((a, b) => sumCost(rowsOf(b)).usd - sumCost(rowsOf(a)).usd)
  const kept = ranked.length > MAX_SERIES ? ranked.slice(0, MAX_SERIES - 1) : ranked
  const folded = ranked.slice(kept.length)
  const fixedOrder = [...kept].sort((a, b) => dim.keys.indexOf(a) - dim.keys.indexOf(b))
  const groups = kept.map((k) => group(k, dim.nameOf(k), rowsOf(k), fixedOrder.indexOf(k)))
  if (folded.length > 0) groups.push(group('other', `Other (${folded.length})`, records.filter((r) => folded.includes(dim.keyOf(r))), null))
  return groups
}
