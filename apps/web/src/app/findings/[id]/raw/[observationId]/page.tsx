import { Link, useParams } from 'react-router'
import { Radar, ShieldExclamationPoint } from 'lucide-react'
import { engineById, modelLabel } from '@/data/base'
import { SEVERITY_LABEL } from '@/data/display'
import { useFinding, useScan } from '@/data/store'
import { SeverityBadge, ToneBadge } from '@/components/badges'
import { JsonView } from '@/features/findings/JsonView'
import { NotFound, PageHeader, SectionCard } from '@/components/page'
import { KeyValueTable } from '@/components/data-table/KeyValueTable'
import { TextLink } from '@/components/TextLink'
import { buttonVariants } from '@/components/ui/button'
import { formatFullDate } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { REPORTED_STATUS_LABEL, lineRange } from '@/features/findings/observations'
import { ReportMetadata } from './_components/ReportMetadata'
import { rawReport } from './_lib/rawReport'
import '../../detail.css'

export default function RawObservationPage() {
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
            <Link to={findingHref(`/findings/${f.id}`)} className={buttonVariants({ variant: 'outline' })}>
              <ShieldExclamationPoint className="size-icon" />
              View canonical finding
            </Link>
            <Link to={href(`/scans/${o.scanId}`)} className={buttonVariants({ variant: 'outline' })}>
              <Radar className="size-icon" />
              View scan
            </Link>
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

        <ReportMetadata finding={f} observation={o} scan={scan} />
      </div>
    </div>
  )
}
