import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { engineModelLabel, repositoryById } from '@/data/base'
import type { Fix, FixState } from '@/data/types'
import { SectionCard } from '@/components/page'
import { formatAgo } from '@/lib/format'
import { FixProgress } from './FixProgress'

export function FixStatus({ fix }: { fix: Fix }) {
  return (
    <SectionCard title="Status">
      <div className="flex flex-col gap-4">
        <FixProgress status={fix.status} />
        <StatusNote fix={fix} />
        <RepositoryFacts fix={fix} />
      </div>
    </SectionCard>
  )
}

/** What the current status means and what comes next. */
const STATUS_NOTE: Record<FixState, (fix: Fix, repo: string) => string> = {
  preparing: (f) => `The agent started preparing this change ${formatAgo(f.createdAt)}.`,
  proposed: () => 'Ready for review. Read the proposed changes and the checks, then create a pull request.',
  pr_open: (f, repo) => `Pull request #${f.pr?.number} is open in ${repo}. After it merges, the next scan checks the findings again.`,
  pr_merged: (f, repo) => `Pull request #${f.pr?.number} was merged. The next complete scan of ${repo} checks whether the findings are gone.`,
  pr_closed: (f) => `Pull request #${f.pr?.number} was closed without merging.`,
  failed: (f) => f.error ?? 'The agent could not prepare a change.',
}

function StatusNote({ fix }: { fix: Fix }) {
  const text = STATUS_NOTE[fix.status](fix, repositoryById(fix.repositoryId)?.fullName ?? fix.repositoryId)
  if (fix.status !== 'failed') return <p className="text-sm text-fg-muted">{text}</p>
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-fg">
      <TriangleAlert aria-hidden className="mt-0.5 size-icon shrink-0 text-danger" />
      {text}
    </p>
  )
}

/** Where the change lives, in one row under the progress. */
function RepositoryFacts({ fix }: { fix: Fix }) {
  const repo = repositoryById(fix.repositoryId)
  const facts: { label: string; value: ReactNode }[] = [
    { label: 'Repository', value: repo?.fullName ?? fix.repositoryId },
    { label: 'Branch', value: <code title={fix.branch} className="text-xs">{fix.branch}</code> },
    { label: 'Base commit', value: <code className="text-xs">{fix.baseCommit}</code> },
    { label: 'Prepared by', value: engineModelLabel(fix.engine, fix.model) },
    {
      label: 'Pull request',
      value: fix.pr ? (
        <a href={fix.pr.url} target="_blank" rel="noreferrer" className="font-medium text-accent-fg hover:underline">
          #{fix.pr.number} · {fix.pr.state === 'open' ? 'Open' : fix.pr.state === 'merged' ? 'Merged' : 'Closed'}
        </a>
      ) : (
        <span className="text-fg-subtle">Not created</span>
      ),
    },
  ]
  return (
    <dl aria-label="Repository" className="grid grid-cols-2 gap-4 md:grid-cols-5 border-t border-line pt-3">
      {facts.map((f) => (
        <div key={f.label} className="flex min-w-0 flex-col gap-1">
          <dt className="label-caps">{f.label}</dt>
          <dd className="wrap-anywhere text-sm text-fg">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
