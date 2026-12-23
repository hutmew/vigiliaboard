import { Card } from '@/components/ui/card'
import { engineById, modelLabel } from '@/data/base'
import { EFFORT_LABEL, MATCH_BASIS_LABEL, SCAN_METHOD_LABEL } from '@/data/display'
import type { Finding, Observation, Scan } from '@/data/types'
import { TextLink } from '@/components/TextLink'
import { formatFullDate } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { RailRow } from '../../../_components/RailRow'

interface ReportMetadataProps {
  finding: Finding
  observation: Observation
  scan: Scan | undefined
}

export function ReportMetadata({ finding: f, observation: o, scan }: ReportMetadataProps) {
  const href = useAppHref()
  const findingHref = useFindingHref()
  const representative = o.id === f.representativeObservationId

  return (
    <Card role="complementary" aria-label="Added by Vigilia Board" className="sticky top-14 w-72 shrink-0 divide-y divide-line gap-0 py-0">
      <h2 className="flex h-head items-center px-card text-sm font-strong">Added by Vigilia Board</h2>
      <RailRow label="Report">
        <span className="font-mono text-xs">{o.id}</span>
        {representative && <span className="text-xs text-fg-muted">Representative report of this finding.</span>}
      </RailRow>
      <RailRow label="Finding">
        <TextLink to={findingHref(`/findings/${f.id}`)} className="font-mono text-xs">
          {f.id}
        </TextLink>
      </RailRow>
      <RailRow label="Scan">
        <TextLink to={href(`/scans/${o.scanId}`)} className="text-sm">
          {scan?.name ?? o.scanId}
        </TextLink>
        <span className="text-xs text-fg-muted">
          <span className="font-mono">{o.scanId}</span> · {SCAN_METHOD_LABEL[o.scanMethod]}
        </span>
      </RailRow>
      <RailRow label="Engine">
        <span className="text-sm">
          {engineById(o.engine)?.name ?? o.engine} <span className="text-fg-muted">{o.engineVersion}</span>
        </span>
        <span className="text-xs text-fg-muted">
          {modelLabel(o.engine, o.model)} · {EFFORT_LABEL[o.effort]} effort
        </span>
      </RailRow>
      <RailRow label="Commit">
        <span className="font-mono text-xs">{o.commitSha}</span>
      </RailRow>
      <RailRow label="Observed">
        <time dateTime={o.observedAt} className="text-sm tnum">
          {formatFullDate(o.observedAt)}
        </time>
      </RailRow>
      <RailRow label="Match">
        <span className="text-sm">{MATCH_BASIS_LABEL[o.matchBasis]}</span>
        <span className="text-xs text-fg-muted">{o.matchKey}</span>
      </RailRow>
    </Card>
  )
}
