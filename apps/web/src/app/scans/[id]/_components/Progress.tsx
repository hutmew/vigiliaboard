import { Card } from '@/components/ui/card'
import type { ReactNode } from 'react'
import { FileCode, Info } from 'lucide-react'
import { isActive } from '@/data/live'
import type { Scan } from '@/data/types'
import { SectionCard } from '@/components/page'
import { cn } from '@/lib/utils'
import { formatClock, formatDuration, formatUsd } from '@/lib/format'
import { elapsedSec } from '@/features/scans/model'
import { PhaseBand } from './PhaseBand'
import { Quiet } from './Quiet'

export function Progress({ scan, now }: { scan: Scan; now: number }) {
  const active = isActive(scan)
  const time =
    scan.status === 'queued'
      ? { label: 'Waiting', value: formatDuration(Math.max(0, (now - Date.parse(scan.queuedAt)) / 1000)), note: `Queued at ${formatClock(scan.queuedAt)}` }
      : active
        ? { label: 'Elapsed', value: formatDuration(elapsedSec(scan, now)), note: scan.startedAt ? `Started at ${formatClock(scan.startedAt)}` : '' }
        : { label: 'Duration', value: scan.durationSec === null ? '–' : formatDuration(scan.durationSec), note: scan.finishedAt ? `Ended at ${formatClock(scan.finishedAt)}` : '' }
  const counted = scan.coverage.totalFiles > 0
  const unanalysed = scan.analyzeTotal - scan.analyzed
  const discovered = scan.status !== 'queued' && scan.status !== 'preparing'

  return (
    <Card role="region" aria-label="Progress" className="gap-0 py-0">
      <div className="p-card">
        <PhaseBand scan={scan} now={now} />
      </div>
      <dl className="grid grid-cols-2 border-t md:grid-cols-5 border-line">
        <Stat label={time.label} value={time.value} note={time.note} />
        <Stat
          label="Candidates"
          value={discovered ? scan.candidatesCount : '–'}
          note={!discovered ? 'Raised during discovery' : active ? 'So far, provisional' : unanalysed > 0 ? `${unanalysed} not analysed` : 'All analysed'}
        />
        <Stat
          label="Findings"
          value={scan.findingsCount ?? '–'}
          note={scan.findingsCount === null ? 'When the scan finishes' : 'Confirmed by this scan'}
        />
        <Stat
          label={active ? 'Cost so far' : 'Cost'}
          value={formatUsd(scan.costUsd)}
          muted={scan.costUsd === null}
          note={scan.budgetUsd === null ? 'No budget limit' : `of ${formatUsd(scan.budgetUsd)} budget`}
        />
        <Stat
          label="Files reviewed"
          value={counted ? scan.coverage.reviewedFiles : '–'}
          note={counted ? `of ${scan.coverage.totalFiles} in scope` : 'Counted after preparing'}
        />
      </dl>
      {scan.warnings.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-line px-card py-2.5">
          {scan.warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 text-xs text-fg-muted">
              <Info aria-hidden className="mt-px size-icon shrink-0 text-fg-subtle" />
              {w}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Stat({ label, value, note, muted = false }: { label: string; value: ReactNode; note: string; muted?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-l border-line px-card py-3 first:border-l-0">
      <dt className="label-caps">{label}</dt>
      <dd className={cn('text-lg font-heading tracking-heading tnum', muted ? 'text-fg-muted' : 'text-fg')}>{value}</dd>
      <dd className="text-xs text-fg-subtle">{note}</dd>
    </div>
  )
}

export function RecentFiles({ scan }: { scan: Scan }) {
  return (
    <SectionCard title="Recently read" aside={scan.recentFiles.length > 0 && 'Newest first'} flush>
      {scan.recentFiles.length === 0 ? (
        <div className="px-card py-3">
          <Quiet>Files appear here once discovery starts.</Quiet>
        </div>
      ) : (
        <ol className="flex flex-col py-1.5">
          {scan.recentFiles.map((path, i) => (
            <li key={path} className={cn('flex items-center gap-2 px-card py-1 font-mono text-xs', i === 0 ? 'text-fg' : 'text-fg-muted')}>
              <FileCode aria-hidden className="size-icon shrink-0 text-fg-subtle" />
              <span className="truncate">{path}</span>
              {i === 0 && <span className="ml-auto font-sans text-xs text-accent-fg">Reading</span>}
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  )
}
