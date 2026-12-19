import { useParams } from 'react-router'
import { Radar, ShieldExclamationPoint } from 'lucide-react'
import { engineById, modelLabel } from '@/data/base'
import { EFFORT_LABEL, MATCH_BASIS_LABEL, SCAN_METHOD_LABEL, SEVERITY_LABEL } from '@/data/display'
import { useFinding, useScan } from '@/data/store'
import { SeverityBadge, ToneBadge } from '@/components/badges'
import { JsonView } from '@/components/code'
import { NotFound, PageHeader, SectionCard } from '@/components/page'
import { KeyValueTable } from '@/components/table'
import { ButtonLink, TextLink } from '@/components/ui'
import { formatFullDate } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { REPORTED_STATUS_LABEL, lineRange, rawReport } from './model'
import { RailRow } from './parts'
import './detail.css'

export function RawObservationPage() {
  const { id, observationId } = useParams()
  const href = useAppHref()
  const findingHref = useFindingHref()
  const f = useFinding(id)
  const o = f?.observations.find((x) => x.id === observationId)
  const scan = useScan(o?.scanId)
  if (!f || !o) return <NotFound what="This report" />

  const title = o.reportedTitle ?? f.title
  const representative = o.id === f.representativeObservationId
  const severityDiffers = o.reportedSeverity !== f.severity.level

  return (
    <div className="finding-detail flex flex-col gap-section">
      <PageHeader
        title={title}
        aside={<ToneBadge tone="neutral">Raw report</ToneBadge>}
        description={
          <>
            Sample report for {engineById(o.engine)?.name ?? o.engine} · {modelLabel(o.engine, o.model)} in{' '}
            {scan ? `${scan.name} (${o.scanId})` : o.scanId}, {formatFullDate(o.observedAt)}.
          </>
        }
        actions={
          <>
            <ButtonLink to={findingHref(`/findings/${f.id}`)}>
              <ShieldExclamationPoint className="size-icon" />
              View canonical finding
            </ButtonLink>
            <ButtonLink to={href(`/scans/${o.scanId}`)}>
              <Radar className="size-icon" />
              View scan
            </ButtonLink>
          </>
        }
      />

      <div className="finding-body flex items-start gap-section">
        <div className="flex min-w-0 flex-1 flex-col gap-section">
          <SectionCard title="Reported by the scan">
            <KeyValueTable
              caption="What the scan reported"
              rows={[
                {
                  label: 'Title',
                  value: (
                    <>
                      {title}
                      {o.reportedTitle && o.reportedTitle !== f.title && <div className="mt-0.5 text-xs text-fg-subtle">Canonical title: {f.title}</div>}
                    </>
                  ),
                },
                {
                  label: 'Reported severity',
                  value: (
                    <span className="flex items-center gap-2">
                      <SeverityBadge severity={o.reportedSeverity} />
                      {severityDiffers && <span className="text-xs text-fg-subtle">Canonical: {SEVERITY_LABEL[f.severity.level]}</span>}
                    </span>
                  ),
                },
                { label: 'Reported status', value: REPORTED_STATUS_LABEL[o.reportedStatus] },
                { label: 'Rule', value: <span className="font-mono text-xs">{f.ruleId}</span> },
                { label: 'Anchor', value: <span className="font-mono text-xs">{f.anchor}</span> },
                { label: 'Location', value: <span className="font-mono text-xs">{lineRange(o.location)}</span> },
              ]}
            />
            {!representative && (
              <p className="mt-3 border-t border-line pt-3 text-xs text-fg-muted">
                The finding’s summary and analysis come from its representative report,{' '}
                <TextLink to={findingHref(`/findings/${f.id}/raw/${f.representativeObservationId}`)} className="font-mono">
                  {f.representativeObservationId}
                </TextLink>
                . This report kept only the fields above.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Report" meta="Sample JSON">
            <JsonView value={rawReport(f, o)} className="break-words whitespace-pre-wrap" />
          </SectionCard>
        </div>

        <aside aria-label="Added by Vigilia Board" className="sticky top-14 flex w-72 shrink-0 flex-col divide-y divide-line surface-card">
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
        </aside>
      </div>
    </div>
  )
}
