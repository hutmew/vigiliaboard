import { Trash2 } from 'lucide-react'
import { TableCell, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { repositoryById } from '@/data/base'
import { useUser } from '@/data/profile'
import type { ExclusionRule } from '@/data/settings'
import { formatFullDate, formatShortDate } from '@/lib/format'
import { countLabel } from '@/app/settings/_lib/countLabel'
import { EXCLUSION_KIND, excludedIn } from './_lib/rules'

export function RuleRow({ rule: r, scope, onRemove }: { rule: ExclusionRule; scope: string | null; onRemove: () => void }) {
  const kind = EXCLUSION_KIND[r.kind]
  const excluded = excludedIn(r, scope)
  const addedBy = useUser(r.addedBy)
  return (
    <TableRow>
      <TableCell className="whitespace-normal min-w-56">
        <code className="text-sm font-medium text-fg">{r.pattern}</code>
        <div className="mt-0.5 text-xs text-fg-subtle">{kind.label}</div>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        {r.repositoryId ? (repositoryById(r.repositoryId)?.fullName ?? r.repositoryId) : <span className="text-fg-muted">All repositories</span>}
      </TableCell>
      <TableCell className="whitespace-normal text-sm text-fg-muted">{r.reason}</TableCell>
      <TableCell className="whitespace-nowrap">
        <time dateTime={r.addedAt} title={formatFullDate(r.addedAt)} className="text-sm text-fg-muted tnum">
          {formatShortDate(r.addedAt)}
        </time>
        {addedBy && <div className="mt-0.5 max-w-40 truncate text-xs text-fg-subtle" title={addedBy.name}>{addedBy.name}</div>}
      </TableCell>
      <TableCell data-label="Excluded, 30 days" className="text-right text-sm whitespace-nowrap tnum">
        {excluded === null ? <span className="text-fg-subtle">Not applied yet</span> : countLabel(excluded, kind.unit)}
      </TableCell>
      <TableCell className="w-0 text-right">
        <Button variant="ghost" size="icon-sm" aria-label={`Remove rule ${r.pattern}`} onClick={onRemove}>
          <Trash2 className="size-icon" />
        </Button>
      </TableCell>
    </TableRow>
  )
}
