import { CalendarClock, GitCommitHorizontal } from 'lucide-react'
import { useActor } from '@/data/profile'
import { SCAN_STATUS } from '@/data/display'
import type { Scan } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { UserAvatar } from '@/components/UserAvatar'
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

/** A person (with an avatar), a schedule or a commit push. */
export function Initiator({ by }: { by: Scan['initiatedBy'] }) {
  const user = useActor(by.userId, by.label)
  if (by.type === 'user') {
    return (
      <span className="flex items-center gap-2">
        {user && <UserAvatar user={user} />}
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

/** "Dec 2 10:30", the full date in the tooltip. */
export function DayClock({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatFullDate(iso)} className="whitespace-nowrap tnum">
      {formatShortDate(iso)} <span className="text-fg-subtle">{formatClock(iso)}</span>
    </time>
  )
}
