import { Link } from 'react-router'
import { FolderGit2, PanelRightOpen } from 'lucide-react'
import { engineById, engineModelLabel, repositoryById } from '@/data/base'
import type { Finding } from '@/data/types'
import { FindingStatus, SeverityBadge } from '@/components/badges'
import { TableCell, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { formatFullDate, formatShortDate } from '@/lib/format'
import type { DetailLink } from '@/features/findings/navigation'
import { Owner } from './Owner'

export function FindingRow({ finding: f, link, onPreview }: { finding: Finding; link: DetailLink; onPreview: () => void }) {
  const repo = repositoryById(f.repositoryId)
  const lead = f.observations.find((o) => o.id === f.representativeObservationId) ?? f.observations[0]
  const models = [...new Set(f.observations.map((o) => engineModelLabel(o.engine, o.model)))]

  return (
    <TableRow className="group relative">
      <TableCell className="w-0">
        <SeverityBadge severity={f.severity.level} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <Link {...link} className="font-strong text-fg after:absolute after:inset-0 group-hover:text-accent-fg">
          {f.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <FolderGit2 className="size-3.5" />
          <span>{repo?.fullName}</span>
          <span aria-hidden>·</span>
          <span className="font-mono">{f.id}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-normal"><FindingStatus finding={f} /></TableCell>
      <TableCell className="whitespace-normal"><Owner finding={f} /></TableCell>
      <TableCell className="text-sm whitespace-nowrap text-fg-muted">
        {lead && (
          <span title={models.join('\n')}>
            {engineById(lead.engine)?.name ?? lead.engine}
            {models.length > 1 && <span className="ml-1 text-xs tnum">+{models.length - 1}</span>}
          </span>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap text-sm text-fg-muted tnum">
        <time dateTime={f.firstSeenAt} title={formatFullDate(f.firstSeenAt)}>
          {formatShortDate(f.firstSeenAt)}
        </time>
      </TableCell>
      <TableCell className="w-0 text-right">
        <Button variant="ghost" size="icon-sm" className="relative" aria-label={`Preview ${f.title}`} title="Quick preview" onClick={onPreview}>
          <PanelRightOpen className="size-icon" />
        </Button>
      </TableCell>
    </TableRow>
  )
}
