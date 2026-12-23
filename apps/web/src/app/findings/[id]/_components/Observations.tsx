import { ChevronRight } from 'lucide-react'
import { engineModelLabel } from '@/data/base'
import { MATCH_BASIS_LABEL, SCAN_METHOD_LABEL } from '@/data/display'
import { useScans } from '@/data/store'
import type { Finding } from '@/data/types'
import { SeverityBadge, ToneBadge } from '@/components/badges'
import { SectionCard } from '@/components/page'
import { PathText } from '@/components/PathText'
import { TextLink } from '@/components/TextLink'
import { formatFullDate, formatShortDate } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { REPORTED_STATUS_LABEL, lineRange } from '@/features/findings/observations'

export function Observations({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const findingHref = useFindingHref()
  const scans = useScans()
  const rows = [...f.observations].sort((a, b) => b.observedAt.localeCompare(a.observedAt))

  return (
    <SectionCard title="Observations" meta={rows.length} flush>
      <ul className="divide-y divide-line">
        {rows.map((o) => {
          const scan = scans.find((s) => s.id === o.scanId)
          return (
            <li key={o.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 px-card py-3 hover:bg-hover">
                  <ChevronRight className="size-icon shrink-0 text-fg-subtle transition-transform group-open:rotate-90" />
                  <div className="flex min-w-36 flex-1 flex-col gap-1">
                    <span className="text-sm font-strong">{engineModelLabel(o.engine, o.model)}</span>
                    <span className="text-xs text-fg-muted">{scan?.name ?? o.scanId}</span>
                  </div>
                  {o.id === f.representativeObservationId && <ToneBadge tone="accent">Representative</ToneBadge>}
                  {o.reportedStatus === 'needs_review' && <ToneBadge tone="warning">{REPORTED_STATUS_LABEL.needs_review}</ToneBadge>}
                  <SeverityBadge severity={o.reportedSeverity} />
                  <time dateTime={o.observedAt} className="w-14 text-right text-xs text-fg-muted tnum" title={formatFullDate(o.observedAt)}>
                    {formatShortDate(o.observedAt)}
                  </time>
                </summary>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 bg-canvas px-card py-4 text-sm">
                  <dt className="text-fg-muted">Source</dt>
                  <dd><TextLink to={href(`/scans/${o.scanId}`)}>{o.scanId}</TextLink> · {SCAN_METHOD_LABEL[o.scanMethod]}</dd>
                  <dt className="text-fg-muted">Location</dt>
                  <dd className="font-mono text-xs"><PathText path={lineRange(o.location)} /> · {o.commitSha}</dd>
                  <dt className="text-fg-muted">Match</dt>
                  <dd>{MATCH_BASIS_LABEL[o.matchBasis]} · {o.matchKey}</dd>
                  <dt className="sr-only">Report</dt>
                  <dd className="col-start-2">
                    <TextLink to={findingHref(`/findings/${f.id}/raw/${o.id}`)} aria-label={`Raw report ${o.id}`}>Raw report</TextLink>
                  </dd>
                </dl>
              </details>
            </li>
          )
        })}
      </ul>
    </SectionCard>
  )
}
