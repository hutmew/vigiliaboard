import { Link, useSearchParams } from 'react-router'
import { CircleX, SearchX, Wrench } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { SEVERITY_LABEL } from '@/data/display'
import { useFindings, useFixes } from '@/data/store'
import type { Fix } from '@/data/types'
import { FixStateBadge, SeverityBadge } from '@/components/badges'
import { SearchField } from '@/components/controls'
import { FilterChips, FiltersButton } from '@/components/filters'
import { EmptyState, PageHeader } from '@/components/page'
import { Cell, Pagination, Row, Table, TableCard } from '@/components/table'
import { TextButton, TextLink } from '@/components/ui'
import { formatAgo, formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useAppHref, useUpdateParams } from '@/lib/url'
import { FACET_LIST, checksSummary, failedChecks, fixesParams, isNarrowed, parseQuery, viewFixes, type FixItem } from './model'

/** The /fixes route: search, filters, and the fixes table with paging. Fixes waiting for review come first. */
export function FixesPage() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const query = parseQuery(sp)
  const view = viewFixes(useFixes(), useFindings(), query)
  const params = fixesParams(query, update)
  const scopeName = query.repo ? (repositoryById(query.repo)?.fullName ?? query.repo) : `${repositories.length} repositories`

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title="Fixes"
        description={`${plural(view.scoped.length, 'fix', 'fixes')} for findings in ${scopeName}.${view.scoped.length > 1 ? ' Fixes to review come first, then the most recently updated.' : ''}`}
      />

      {view.scoped.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <SearchField value={query.q} onChange={params.setSearch} label="Search fixes" placeholder="Search title, file, finding or ID" />
            <div className="ml-auto">
              <FiltersButton facets={FACET_LIST} selected={query.selected} counts={view.facetCounts} onToggle={params.toggleFacet} onClear={params.clearFilters} />
            </div>
          </div>
          <FilterChips facets={FACET_LIST} selected={query.selected} onToggle={params.toggleFacet} onClear={params.clearFilters} />
        </div>
      )}

      {view.scoped.length === 0 ? (
        <NoFixes scoped={query.repo !== null} />
      ) : view.results.length === 0 ? (
        <EmptyState
          testId="empty-no-match"
          icon={SearchX}
          title="No fixes match"
          body="Nothing matches this search and these filters."
          action={isNarrowed(query) && <TextButton onClick={params.clearAll}>Clear search and filters</TextButton>}
        />
      ) : (
        <TableCard label="Fixes table">
          <Table className="stack-list fix-list" columns={COLUMNS}>
            {view.pageItems.map((item) => (
              <FixRow key={item.fix.id} item={item} />
            ))}
          </Table>
          <Pagination page={view.page} pageCount={view.pageCount} rows={query.rows} total={view.results.length} onPage={params.setPage} onRows={params.setRows} />
        </TableCard>
      )}
    </div>
  )
}

// ── Table ───────────────────────────────────────────────────────────────────

const COLUMNS = ['Fix', 'Repository', 'Findings', 'Status', 'Updated']

function FixRow({ item: { fix, findings, severities } }: { item: FixItem }) {
  const href = useAppHref()
  const top = severities[0]
  const breakdown = severities.map((s) => `${findings.filter((f) => f.severity.level === s).length} ${SEVERITY_LABEL[s]}`).join(', ')

  return (
    <Row>
      <Cell className="min-w-col-finding">
        <Link to={href(`/fixes/${fix.id}`)} className="font-medium text-fg hover:underline">
          {fix.title}
        </Link>
        <div className="mt-0.5 text-xs text-fg-subtle">
          {fix.summary} <span aria-hidden>·</span> <span className="font-mono whitespace-nowrap">{fix.id}</span>
        </div>
      </Cell>
      <Cell className="text-sm whitespace-nowrap text-fg-muted">{repositoryById(fix.repositoryId)?.fullName ?? fix.repositoryId}</Cell>
      <Cell>
        <span title={breakdown} className="flex items-center gap-2 whitespace-nowrap">
          {top && <SeverityBadge severity={top} />}
          <span className="text-sm text-fg-muted">{plural(findings.length, 'finding')}</span>
        </span>
      </Cell>
      <Cell>
        <div className="flex flex-col items-start gap-1">
          <FixStateBadge state={fix.status} />
          <StatusNote fix={fix} />
        </div>
      </Cell>
      <Cell data-label="Updated" className="text-sm whitespace-nowrap text-fg-muted tnum">
        <time dateTime={fix.updatedAt} title={formatFullDate(fix.updatedAt)}>
          {formatShortDate(fix.updatedAt)}
        </time>
      </Cell>
    </Row>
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

// ── Empty state ─────────────────────────────────────────────────────────────

function NoFixes({ scoped }: { scoped: boolean }) {
  const href = useAppHref()
  return (
    <EmptyState
      testId="empty-no-fixes"
      icon={Wrench}
      title="No fixes yet"
      body={scoped ? 'No fixes have been reported for this repository.' : 'No fixes have been reported.'}
      action={<TextLink to={href('/findings')}>Go to findings</TextLink>}
    />
  )
}
