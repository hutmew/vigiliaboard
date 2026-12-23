import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { TODAY, repositoryById } from '@/data/base'
import { SCAN_STATUS } from '@/data/display'
import { usageBy, usageTotals, type Cost } from '@/data/metrics'
import type { BudgetScope } from '@/data/settings'
import { useScans } from '@/data/store'
import { usageRecords } from '@/data/usage'
import { formatShortDate } from '@/lib/format'
import { inScope } from '@/lib/scope'
import { useAppHref } from '@/lib/url'
import { countLabel } from '@/app/settings/_lib/countLabel'

/** The first day of the mock month, "2026-12-01". */
const MONTH_START = `${TODAY.slice(0, 8)}01`
/** "Dec 1–2" */
export const MONTH_SO_FAR = `${formatShortDate(MONTH_START)}–${Number(TODAY.slice(8))}`

export interface Spend {
  cost: Cost
  /** What the amount belongs to: the largest scan, the highest repository. */
  subject: ReactNode
}

/** The month's spend each limit is measured against, under the repository scope (the workspace limit ignores scope). */
export function useSpend(scope: string | null): Record<BudgetScope, Spend | null> {
  const href = useAppHref()
  const month = usageRecords.filter((r) => r.date >= MONTH_START)
  const scans = inScope(useScans(), scope).filter((s) => s.queuedAt >= MONTH_START)
  const largest = scans
    .filter((s) => s.costUsd !== null)
    .sort((a, b) => (b.costUsd ?? 0) - (a.costUsd ?? 0))[0]
  const top = scope ? null : usageBy(month, 'repository')[0]
  const scopedName = scope ? (repositoryById(scope)?.fullName ?? scope) : null

  return {
    scan: largest
      ? {
          cost: { usd: largest.costUsd ?? 0, pending: 0 },
          subject: (
            <>
              Largest:{' '}
              <Link to={href(`/scans/${largest.id}`)} className="hover:text-fg hover:underline">
                {largest.name}
              </Link>
              {largest.status === 'budget_exhausted' && ` · ${SCAN_STATUS.budget_exhausted.label}`}
            </>
          ),
        }
      : scans.length > 0
        ? { cost: { usd: 0, pending: scans.length }, subject: countLabel(scans.length, 'scan') }
        : null,
    repository: scopedName
      ? { cost: usageTotals(inScope(month, scope)).cost, subject: scopedName }
      : top
        ? { cost: top.cost, subject: `Highest: ${top.label}` }
        : null,
    workspace: { cost: usageTotals(month).cost, subject: 'All repositories' },
  }
}
