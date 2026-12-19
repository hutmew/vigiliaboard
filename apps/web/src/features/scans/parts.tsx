import type { ReactNode } from 'react'
import { CalendarClock, GitCommitHorizontal } from 'lucide-react'
import { engineById, modelLabel } from '@/data/base'
import { useActor } from '@/data/profile'
import { EFFORT_LABEL, SCAN_STATUS } from '@/data/display'
import type { Scan } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { Avatar } from '@/components/ui'
import { formatClock, formatFullDate, formatShortDate } from '@/lib/format'

/** The scan's status; Analyzing carries its progress ("Analyzing 7/19"). */
export function ScanState({ scan }: { scan: Scan }) {
  const status = SCAN_STATUS[scan.status]
  return (
    <ToneBadge tone={status.tone}>
      {status.label}
      {scan.status === 'analyzing' && scan.analyzeTotal > 0 && (
        <span className="tnum">
          {scan.analyzed}/{scan.analyzeTotal}
        </span>
      )}
    </ToneBadge>
  )
}

export function EngineText({ scan }: { scan: Scan }) {
  return (
    <span className="text-xs text-fg-muted">
      <span className="whitespace-nowrap">{engineById(scan.engine)?.name ?? scan.engine} ·</span>{' '}
      <span className="whitespace-nowrap">
        {modelLabel(scan.engine, scan.model)} <span className="text-fg-subtle">{EFFORT_LABEL[scan.effort]}</span>
      </span>
    </span>
  )
}

/** A person (with an avatar), a schedule or a commit push. */
export function Initiator({ by }: { by: Scan['initiatedBy'] }) {
  const user = useActor(by.userId, by.label)
  if (by.type === 'user') {
    return (
      <span className="flex items-center gap-2">
        {user && <Avatar user={user} />}
        <span className="max-w-40 truncate text-sm" title={by.label}>{by.label}</span>
      </span>
    )
  }
  const Icon = by.type === 'schedule' ? CalendarClock : GitCommitHorizontal
  return (
    <span className="flex items-center gap-2 text-sm text-fg-muted">
      <span className="inline-flex size-6 shrink-0 items-center justify-center">
        <Icon className="size-icon text-fg-subtle" />
      </span>
      <span className="whitespace-nowrap">{by.label}</span>
    </span>
  )
}

/** "Full repository", or the first path and how many more. */
export function ScopeText({ scope }: { scope: Scan['scope'] }) {
  if (scope.kind === 'full') return <span className="text-sm whitespace-nowrap text-fg-muted">Full repository</span>
  return (
    <span className="flex items-center text-xs" title={scope.paths.join('\n')}>
      <span className="max-w-40 truncate font-mono text-fg-muted">{scope.paths[0]}</span>
      {scope.paths.length > 1 && <span className="ml-1 text-fg-subtle tnum">+{scope.paths.length - 1}</span>}
    </span>
  )
}

/** "Dec 2 10:30", the full date in the tooltip. */
export function DayClock({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatFullDate(iso)} className="whitespace-nowrap tnum">
      {formatShortDate(iso)} <span className="text-fg-subtle">{formatClock(iso)}</span>
    </time>
  )
}

/** A muted line for a section with nothing to list. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-sm text-fg-muted">{children}</p>
}
