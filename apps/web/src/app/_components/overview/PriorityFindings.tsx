import { Card } from '@/components/ui/card'
import { Link } from 'react-router'
import { ArrowRight, ChevronRight, BookMarked, UserRound } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { useUser } from '@/data/profile'
import { WORKFLOW_LABEL } from '@/data/display'
import type { Finding } from '@/data/types'
import { CountBadge, SeverityBadge, WorkflowIcon } from '@/components/badges'
import { UserAvatar } from '@/components/UserAvatar'
import { TextLink } from '@/components/TextLink'
import { useAppHref } from '@/lib/url'
import { PRIORITY_SEVERITIES, priorityFindings } from '../../_lib/overview'

export function PriorityFindingsSection({ findings }: { findings: readonly Finding[] }) {
  const href = useAppHref()
  const ranked = priorityFindings(findings)
  return (
    <Card role="region" aria-label="Priority findings" className="gap-0 py-0">
      <header className="flex items-center gap-2 px-card py-4">
        <h2 className="text-lg font-heading tracking-heading">Priority findings</h2>
        <CountBadge>{ranked.length}</CountBadge>
        {ranked.length > 0 && (
          <TextLink to={href(`/findings?severity=${PRIORITY_SEVERITIES.join(',')}`)} className="ml-auto flex items-center gap-1.5">
            View all <ArrowRight className="size-icon" />
          </TextLink>
        )}
      </header>
      {!ranked.length ? (
        <p data-testid="empty-priority" className="border-t border-line p-card text-sm text-fg-muted">
          No open Critical or High findings.
        </p>
      ) : (
        <>
          <div className="priority-grid priority-head" aria-hidden>
            <span>Severity</span><span>Finding</span><span>Repository</span><span>Status</span><span>Owner</span>
          </div>
          {ranked.slice(0, 5).map((finding) => <PriorityRow key={finding.id} finding={finding} />)}
        </>
      )}
    </Card>
  )
}

function PriorityRow({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const owner = useUser(f.state.ownerId)
  return (
    <Link to={href(`/findings/${f.id}`)} className="priority-grid group hover:bg-hover">
      <SeverityBadge severity={f.severity.level} />
      <span className="priority-title font-medium text-fg group-hover:text-accent-fg">
        {f.title}
        {f.state.detection === 'reopened' && <span className="ml-2 inline-flex items-center rounded-sm bg-warning-soft px-1.5 py-0.5 text-xs text-ink-medium">Reopened</span>}
      </span>
      <span className="priority-repo flex items-center gap-2">
        <BookMarked className="size-3.5 shrink-0 text-fg-subtle" />
        {repositoryById(f.repositoryId)?.name}
      </span>
      <span className="priority-workflow flex items-center gap-2">
        <WorkflowIcon workflow={f.state.workflow} />{WORKFLOW_LABEL[f.state.workflow]}
      </span>
      <span className="priority-owner flex min-w-0 max-w-full items-center gap-2">
        {owner ? <UserAvatar user={owner} /> : <UserRound className="size-icon text-fg-subtle" />}
        <span className="truncate" title={owner?.name}>{owner?.name ?? 'Unassigned'}</span>
      </span>
      <ChevronRight className="size-icon text-fg-subtle group-hover:text-accent-fg" />
    </Link>
  )
}
