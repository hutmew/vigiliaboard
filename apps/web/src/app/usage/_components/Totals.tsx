import { Card } from '@/components/ui/card'
import type { ReactNode } from 'react'
import type { Cost, UsageTotals } from '@/data/metrics'
import { formatCompact } from '@/lib/format'
import { periodLabel, type UsageQuery } from '../_lib/model'
import { QUOTA_NOTE, money } from '../_lib/money'

export function Totals({ totals, days }: { totals: UsageTotals; days: UsageQuery['days'] }) {
  const pendingNote = (c: Cost) => (c.pending > 0 && c.usd > 0 ? ` · ${c.pending} pending, not included` : '')
  return (
    <Card role="region" aria-label="Totals" className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x gap-0 py-0">
      <Stat label="Estimated cost" value={money(totals.cost)} note={`${periodLabel(days)}${pendingNote(totals.cost)}`} />
      <Stat label="API key" value={money(totals.byBilling.key_owner)} note={`Estimated · billed to the key owner${pendingNote(totals.byBilling.key_owner)}`} />
      <Stat
        label="Subscription"
        value={money(totals.byBilling.subscription_quota)}
        note={`Estimated · ${QUOTA_NOTE.charAt(0).toLowerCase()}${QUOTA_NOTE.slice(1)}${pendingNote(totals.byBilling.subscription_quota)}`}
      />
      <Stat label="Scans" value={totals.scans.toLocaleString('en-US')} note={`${formatCompact(totals.inputTokens)} input · ${formatCompact(totals.outputTokens)} output tokens`} />
    </Card>
  )
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-card py-3">
      <span className="label-caps">{label}</span>
      <span className="text-xl font-heading tracking-heading">{value}</span>
      <span className="text-xs text-fg-muted">{note}</span>
    </div>
  )
}
