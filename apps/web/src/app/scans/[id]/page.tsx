import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { CircleExclamationPoint, OctagonX, RotateCcw, TriangleExclamationPoint } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { SCAN_METHOD_LABEL, SCAN_STATUS, type Tone } from '@/data/display'
import { isActive, useLiveScan } from '@/data/live'
import { NotFound, PageHeader } from '@/components/page'
import { TextLink } from '@/components/TextLink'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAppHref, useNewScanPanel } from '@/lib/url'
import { ScanState } from '@/features/scans/parts'
import { Coverage, Denials } from './_components/Coverage'
import { ObservedFindings } from './_components/ObservedFindings'
import { Progress, RecentFiles } from './_components/Progress'
import { Runs } from './_components/Runs'
import { ScanDetails } from './_components/ScanDetails'

export default function ScanDetailPage() {
  const { id } = useParams()
  const { scan, now } = useLiveScan(id)
  const href = useAppHref()
  const newScan = useNewScanPanel()
  if (!scan) return <NotFound what="This scan" />

  const active = isActive(scan)
  const repo = repositoryById(scan.repositoryId)

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title={scan.name}
        aside={<ScanState scan={scan} />}
        description={
          <>
            {repo?.fullName ?? scan.repositoryId} · <span className="font-mono">{`${scan.branch}@${scan.commitSha}`}</span> · {SCAN_METHOD_LABEL[scan.method]} ·{' '}
            <span className="font-mono">{scan.id}</span>
            {!newScan && ' · Sample activity'}
          </>
        }
        actions={
          newScan && !active && (
            <Button variant="outline" onClick={() => newScan.show(scan.id)}>
              <RotateCcw className="size-icon" />
              Run again
            </Button>
          )
        }
      />

      {scan.error && (
        <Callout tone={SCAN_STATUS[scan.status].tone}>
          <p className="text-fg">{scan.error}</p>
          {newScan && scan.status === 'failed' && (
            <TextLink to={href('/settings/engines')} className="text-sm">
              Check engine sign-in
            </TextLink>
          )}
        </Callout>
      )}

      <div className="flex flex-col items-stretch gap-section xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-section">
          <Progress scan={scan} now={now} />
          {active && scan.status !== 'queued' && <RecentFiles scan={scan} />}
          <ObservedFindings scan={scan} />
          <Runs scan={scan} now={now} />
          <Coverage scan={scan} />
          <Denials scan={scan} />
        </div>
        <ScanDetails scan={scan} />
      </div>
    </div>
  )
}

const CALLOUT: Partial<Record<Tone, { className: string; icon: typeof OctagonX }>> = {
  danger: { className: 'bg-danger-soft', icon: OctagonX },
  warning: { className: 'bg-warning-soft', icon: TriangleExclamationPoint },
}

/** Why the scan ended early. */
function Callout({ tone, children }: { tone: Tone; children: ReactNode }) {
  const look = CALLOUT[tone] ?? { className: 'bg-neutral-soft', icon: CircleExclamationPoint }
  const Icon = look.icon
  return (
    <section role="note" className={cn('flex items-start gap-3 rounded-lg px-card py-3 text-sm', look.className)}>
      <Icon aria-hidden className="mt-0.5 size-icon shrink-0 text-fg-muted" />
      <div className="flex flex-col items-start gap-1">{children}</div>
    </section>
  )
}
