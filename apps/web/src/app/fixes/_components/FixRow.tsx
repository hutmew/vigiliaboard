import { Link } from 'react-router'
import { CircleX } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { SEVERITY_LABEL } from '@/data/display'
import type { Fix } from '@/data/types'
import { FixStateBadge, SeverityBadge } from '@/components/badges'
import { TableCell, TableRow } from '@/components/ui/table'
import { formatAgo, formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import { checksSummary, failedChecks, type FixItem } from '@/features/fixes/model'

export function FixRow({ item: { fix, findings, severities } }: { item: FixItem }) {
  const href = useAppHref()
  const top = severities[0]
  const breakdown = severities.map((s) => `${findings.filter((f) => f.severity.level === s).length} ${SEVERITY_LABEL[s]}`).join(', ')

  return (
    <TableRow>
      <TableCell className="whitespace-normal min-w-col-finding">
        <Link to={href(`/fixes/${fix.id}`)} className="font-medium text-fg hover:underline">
          {fix.title}
        </Link>
        <div className="mt-0.5 text-xs text-fg-subtle">
          {fix.summary} <span aria-hidden>·</span> <span className="font-mono whitespace-nowrap">{fix.id}</span>
        </div>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap text-fg-muted">{repositoryById(fix.repositoryId)?.fullName ?? fix.repositoryId}</TableCell>
      <TableCell className="whitespace-normal">
        <span title={breakdown} className="flex items-center gap-2 whitespace-nowrap">
          {top && <SeverityBadge severity={top} />}
          <span className="text-sm text-fg-muted">{plural(findings.length, 'finding')}</span>
        </span>
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="flex flex-col items-start gap-1">
          <FixStateBadge state={fix.status} />
          <StatusNote fix={fix} />
        </div>
      </TableCell>
      <TableCell data-label="Updated" className="text-sm whitespace-nowrap text-fg-muted tnum">
        <time dateTime={fix.updatedAt} title={formatFullDate(fix.updatedAt)}>
          {formatShortDate(fix.updatedAt)}
        </time>
      </TableCell>
    </TableRow>
  )
}

/** The line under the status: the pull request once there is one, how long a fix has been preparing, else what the checks found. */
function StatusNote({ fix }: { fix: Fix }) {
  if (fix.pr) return <span className="text-xs text-fg-muted tnum">PR #{fix.pr.number}</span>
  if (fix.status === 'preparing') return <span className="text-xs text-fg-subtle">Started {formatAgo(fix.createdAt)}</span>
  if (fix.checks.length === 0) return null
  return (
    <span className="flex items-center gap-1 text-xs whitespace-nowrap text-fg-muted">
      {failedChecks(fix).length > 0 && <CircleX aria-hidden className="size-3 text-danger" />}
      {checksSummary(fix)}
    </span>
  )
}
