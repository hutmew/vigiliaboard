import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { GitPullRequestArrow, LoaderCircle, TriangleAlert } from 'lucide-react'
import { engineModelLabel, repositoryById } from '@/data/base'
import { useUser } from '@/data/profile'
import { isOpen } from '@/data/metrics'
import { setWorkflow, useFindings, useFix } from '@/data/store'
import type { Finding, Fix, FixState } from '@/data/types'
import { FindingStatus, FixStateBadge, SeverityBadge, ToneBadge } from '@/components/badges'
import { DiffView } from '@/components/code'
import { NotFound, PageHeader, SectionCard } from '@/components/page'
import { Cell, Row, Table } from '@/components/table'
import { Avatar, Button } from '@/components/ui'
import { formatAgo, formatFullDate, plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import { FixActions } from './FixActions'
import { FixProgress } from './FixProgress'
import { CHECK_STATUS, checksSummary, fixItem, type FixItem } from './model'

/**
 * The /fixes/:id route: where the fix stands and where it lives, then what it
 * changes, what Vigilia Board checked, and the findings it covers.
 */
export function FixDetailPage() {
  const { id } = useParams()
  const fix = useFix(id)
  const findings = useFindings()
  if (!fix) return <NotFound what={`Fix ${id ?? ''}`.trim()} />
  const item = fixItem(fix, new Map(findings.map((f) => [f.id, f])))

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title={fix.title}
        aside={<FixStateBadge state={fix.status} />}
        description={
          <>
            <span className="font-mono">{fix.id}</span> <span aria-hidden>·</span> Started {formatFullDate(fix.createdAt)} <span aria-hidden>·</span> Updated{' '}
            {formatAgo(fix.updatedAt)}
          </>
        }
        actions={<FixActions item={item} />}
      />

      <SectionCard title="Status">
        <div className="flex flex-col gap-4">
          <FixProgress status={fix.status} />
          <StatusNote fix={fix} />
          <RepositoryFacts fix={fix} />
        </div>
      </SectionCard>

      <SectionCard title="Summary">
        <p className="text-sm text-fg">{fix.summary}</p>
        {fix.summaryPoints.length > 0 && (
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-fg-muted marker:text-fg-subtle">
            {fix.summaryPoints.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </SectionCard>

      {fix.status === 'preparing' ? (
        <Preparing />
      ) : (
        <>
          <ProposedChanges fix={fix} />
          <Checks fix={fix} />
        </>
      )}

      <AffectedFindings item={item} />
    </div>
  )
}

// ── Status and repository ───────────────────────────────────────────────────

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

// ── The change and its checks ───────────────────────────────────────────────

function Preparing() {
  return (
    <SectionCard title="Proposed changes">
      <div data-testid="fix-preparing" className="flex flex-col items-center gap-2 py-10 text-center">
        <LoaderCircle aria-hidden className="size-6 animate-spin text-fg-subtle" />
        <h3 className="text-md font-strong">Preparing the change</h3>
        <p className="max-w-md text-sm text-fg-muted">The diff and the static verification checks appear here when the change is ready.</p>
      </div>
    </SectionCard>
  )
}

function ProposedChanges({ fix }: { fix: Fix }) {
  const additions = fix.files.reduce((n, f) => n + f.additions, 0)
  const deletions = fix.files.reduce((n, f) => n + f.deletions, 0)
  return (
    <SectionCard title="Proposed changes" aside={fix.files.length > 0 && `${plural(fix.files.length, 'file')} · +${additions} −${deletions}`}>
      {fix.files.length > 0 ? <DiffView files={fix.files} /> : <p className="text-sm text-fg-muted">No changes were kept.</p>}
    </SectionCard>
  )
}

function Checks({ fix }: { fix: Fix }) {
  return (
    <SectionCard title="Static verification checks" aside={checksSummary(fix)} flush>
      {fix.checks.length > 0 ? (
        <Table className="fix-details" columns={['Result', 'Check', 'Details']} caption="Static verification checks">
          {fix.checks.map((c) => (
            <Row key={c.name}>
              <Cell className="w-0">
                <ToneBadge tone={CHECK_STATUS[c.status].tone}>{CHECK_STATUS[c.status].label}</ToneBadge>
              </Cell>
              <Cell className="text-sm font-medium whitespace-nowrap">{c.name}</Cell>
              <Cell className="w-full text-sm text-fg-muted">{c.description}</Cell>
            </Row>
          ))}
        </Table>
      ) : (
        <p className="p-card text-sm text-fg-muted">No checks ran.</p>
      )}
    </SectionCard>
  )
}

// ── Affected findings ───────────────────────────────────────────────────────

function AffectedFindings({ item: { fix, findings } }: { item: FixItem }) {
  return (
    <SectionCard title="Affected findings" aside={plural(findings.length, 'finding')} flush>
      <VerifySuggestion fix={fix} findings={findings} />
      <Table className="fix-details" columns={['Severity', 'Finding', 'Owner', 'Status']} caption="Affected findings">
        {findings.map((f) => (
          <AffectedRow key={f.id} finding={f} />
        ))}
      </Table>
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
      <Button kind="quiet" onClick={() => setDismissed(true)}>
        Not now
      </Button>
      <Button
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
    <Row>
      <Cell className="w-0">
        <SeverityBadge severity={f.severity.level} />
      </Cell>
      <Cell className="min-w-col-finding">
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
      </Cell>
      <Cell>
        {owner ? (
          <span className="flex items-center gap-2">
            <Avatar user={owner} />
            <span className="max-w-40 truncate text-sm" title={owner.name}>{owner.name}</span>
          </span>
        ) : (
          <span className="text-sm text-fg-subtle">Unassigned</span>
        )}
      </Cell>
      <Cell>
        <FindingStatus finding={f} />
      </Cell>
    </Row>
  )
}
