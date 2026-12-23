import type { Cost } from '@/data/metrics'
import { formatUsd } from '@/lib/format'

/** What the plan-quota amounts mean, wherever a subscription amount shows. */
export const QUOTA_NOTE = 'Uses plan quota (USD is for reference)'

/** "$12.40", or "Pending" when nothing in it is final yet. Never a false $0. */
export const money = (c: Cost): string => (c.pending > 0 && c.usd === 0 ? 'Pending' : formatUsd(c.usd))
