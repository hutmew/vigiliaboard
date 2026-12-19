/**
 * Thirty days of usage, ending today: one record per day × repository × scan
 * method × engine × model × billing source, added up from the scans in
 * scans.ts and nothing else, so Usage counts the scans the Scans list shows.
 * A queued scan has used nothing yet and is left out.
 *
 * Billing: Claude Code ran on an API key until Nov 15 and on a subscription
 * login since Nov 16; Antigravity always runs on a subscription login.
 * A record's cost is null (Pending) while a scan in it is running, or while
 * Vigilia Board has not estimated a cost the engine does not report.
 */
import { TODAY } from './base'
import { SCAN_STATUS } from './display'
import { scans } from './scans'
import type { BillingSource, CostSource, EngineId, Scan, UsageRecord } from './types'

export const USAGE_DAYS = 30

/** The usage dates, oldest first. */
export const USAGE_DATES: readonly string[] = Array.from({ length: USAGE_DAYS }, (_, i) => {
  const d = new Date(`${TODAY}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - (USAGE_DAYS - 1 - i))
  return d.toISOString().slice(0, 10)
})

/** Tokens per dollar, by model: [input, output]. */
const TOKENS_PER_USD: Record<string, [number, number]> = {
  'demo-pro': [52_000, 4_100],
  'demo-core': [180_000, 14_000],
  'demo-lite': [640_000, 52_000],
  'demo-plus': [300_000, 22_000],
  'demo-fast': [1_400_000, 98_000],
}

const billingOf = (engine: EngineId, date: string): BillingSource =>
  engine === 'claude-code' && date < '2026-11-16' ? 'key_owner' : 'subscription_quota'

const costSourceOf = (engine: EngineId, costUsd: number | null): CostSource =>
  engine === 'claude-code' ? 'engine_reported' : costUsd === null ? 'none' : 'app_estimated'

function aggregate(ran: readonly Scan[]): UsageRecord[] {
  const byKey = new Map<string, UsageRecord>()
  for (const s of ran) {
    const date = s.queuedAt.slice(0, 10)
    const billingSource = billingOf(s.engine, date)
    const key = [date, s.repositoryId, s.method, s.engine, s.model, billingSource].join('|')
    const [inPerUsd, outPerUsd] = TOKENS_PER_USD[s.model] ?? [100_000, 8_000]
    // A running scan's cost is not final yet; a scan with no cost yet counts its tokens at a typical $2.
    const cost = SCAN_STATUS[s.status].active ? null : s.costUsd
    const typicalUsd = s.costUsd ?? 2
    const prev = byKey.get(key)
    const costUsd = prev === undefined ? cost : prev.costUsd === null || cost === null ? null : Number((prev.costUsd + cost).toFixed(2))
    byKey.set(key, {
      date,
      repositoryId: s.repositoryId,
      method: s.method,
      engine: s.engine,
      model: s.model,
      billingSource,
      scans: (prev?.scans ?? 0) + 1,
      inputTokens: (prev?.inputTokens ?? 0) + Math.round(typicalUsd * inPerUsd),
      outputTokens: (prev?.outputTokens ?? 0) + Math.round(typicalUsd * outPerUsd),
      costUsd,
      costSource: costSourceOf(s.engine, costUsd),
    })
  }
  return [...byKey.values()].sort((a, b) => a.date.localeCompare(b.date) || a.repositoryId.localeCompare(b.repositoryId))
}

/** Oldest first. */
export const usageRecords: UsageRecord[] = aggregate(scans.filter((s) => s.status !== 'queued' && USAGE_DATES.includes(s.queuedAt.slice(0, 10))))
