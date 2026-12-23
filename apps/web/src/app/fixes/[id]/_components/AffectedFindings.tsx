import { useState } from 'react'
import { Link } from 'react-router'
import { GitPullRequestArrow } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { useUser } from '@/data/profile'
import { isOpen } from '@/data/metrics'
import { setWorkflow } from '@/data/store'
import type { Finding, Fix } from '@/data/types'
import { FindingStatus, SeverityBadge } from '@/components/badges'
import { SectionCard } from '@/components/page'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { UserAvatar } from '@/components/UserAvatar'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import type { FixItem } from '@/features/fixes/model'

export function AffectedFindings({ item: { fix, findings } }: { item: FixItem }) {
  return (
    <SectionCard title="Affected findings" aside={plural(findings.length, 'finding')} flush>
      <VerifySuggestion fix={fix} findings={findings} />
      <DataTable className="fix-details" columns={['Severity', 'Finding', 'Owner', 'Status']} caption="Affected findings">
        {findings.map((f) => (
          <AffectedRow key={f.id} finding={f} />
        ))}
      </DataTable>
    </SectionCard>
  )
}

/**
 * Once the fix has a pull request, suggests moving the findings it covers to
 * Awaiting verification, so the next scan confirms the fix. Goes away when
 * they are there (or closed), or with Not now.
 */
function VerifySuggestion({ fix, findings }: { fix: Fix; findings: readonly Finding[] }) {
  const [dismissed, setDismissed] = useState(false)
  const pending = findings.filter((f) => isOpen(f) && f.state.workflow !== 'awaiting_verification')
  if (dismissed || !fix.pr || (fix.status !== 'pr_open' && fix.status !== 'pr_merged') || pending.length === 0) return null
  const which = pending.length === 1 ? 'the finding' : `the ${pending.length} findings`
  const when = fix.status === 'pr_open' ? 'the next scan after the merge' : 'the next scan'
  return (
    <div role="status" data-testid="verify-suggestion" className="flex flex-wrap items-center gap-3 border-b border-line bg-accent-soft px-card py-2.5">
      <GitPullRequestArrow aria-hidden className="size-icon shrink-0 text-accent-fg" />
      <p className="min-w-48 flex-1 text-sm text-fg">
        Pull request #{fix.pr.number} is {fix.status === 'pr_open' ? 'open' : 'merged'}. Mark {which} as Awaiting verification so {when} can confirm the fix.
      </p>
      <Button variant="ghost" onClick={() => setDismissed(true)}>
        Not now
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          setWorkflow(
            pending.map((f) => f.id),
            'awaiting_verification',
          )
        }
      >
        Mark as awaiting verification
      </Button>
    </div>
  )
}

function AffectedRow({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const owner = useUser(f.state.ownerId)
  return (
    <TableRow>
      <TableCell className="w-0">
        <SeverityBadge severity={f.severity.level} />
      </TableCell>
      <TableCell className="whitespace-normal min-w-col-finding">
        <Link to={href(`/findings/${f.id}`)} className="font-medium text-fg hover:underline">
          {f.title}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <span>{repositoryById(f.repositoryId)?.fullName}</span>
          <span aria-hidden>·</span>
          <span>{f.category}</span>
          <span aria-hidden>·</span>
          <span className="font-mono">{f.id}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-normal">
        {owner ? (
          <span className="flex items-center gap-2">
            <UserAvatar user={owner} />
            <span className="max-w-40 truncate text-sm" title={owner.name}>{owner.name}</span>
          </span>
        ) : (
          <span className="text-sm text-fg-subtle">Unassigned</span>
        )}
      </TableCell>
      <TableCell className="whitespace-normal">
        <FindingStatus finding={f} />
      </TableCell>
    </TableRow>
  )
}
