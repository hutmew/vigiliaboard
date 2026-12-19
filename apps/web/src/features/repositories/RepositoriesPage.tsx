import { Link, useSearchParams } from 'react-router'
import { GitBranch, SearchX } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { SEVERITIES, SEVERITY_LABEL } from '@/data/display'
import { useLiveScans } from '@/data/live'
import { useUsers } from '@/data/profile'
import { useFindings } from '@/data/store'
import { ScanStatusBadge, SeverityGlyph } from '@/components/badges'
import { SearchField } from '@/components/controls'
import { FilterChips, FiltersButton, withOwners } from '@/components/filters'
import { EmptyState, PageHeader } from '@/components/page'
import { Cell, Pagination, Row, Table, TableCard } from '@/components/table'
import { Avatar, TextButton } from '@/components/ui'
import { formatAgo, formatFullDate, plural } from '@/lib/format'
import { useAppHref, useUpdateParams } from '@/lib/url'
import {
  FACET_LIST,
  activeFilterCount,
  buildRows,
  describeSort,
  parseQuery,
  repositoriesParams,
  viewRepositories,
  type RepoRow,
  type SortKey,
} from './model'

/**
 * The /repositories route: every connected repository as a table row with its
 * open findings by severity, how it is monitored, and when it was last
 * scanned. Search, filters, sortable columns and paging keep it usable at a
 * hundred repositories; a row's name opens its findings.
 */
export function RepositoriesPage() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const query = parseQuery(sp)
  const users = useUsers()
  const facets = withOwners(FACET_LIST, users)
  // Scans as they are now, as on Scans and Overview: a running scan's badge moves on with theirs.
  const view = viewRepositories(buildRows(repositories, useFindings(), useLiveScans().scans, users), query)
  const params = repositoriesParams(query, update)
  const scoped = query.repo ? repositoryById(query.repo) : undefined

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title="Repositories"
        description={
          scoped ? (
            <>
              Showing {scoped.fullName}, the repository picked in the top bar.{' '}
              <TextButton onClick={() => update({ repo: null, page: null })}>Show all repositories</TextButton>
            </>
          ) : (
            <>
              {plural(view.scoped.length, 'repository', 'repositories')} connected. {describeSort(query.sort, query.dir)}
            </>
          )
        }
      />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <SearchField value={query.q} onChange={params.setSearch} label="Search repositories" placeholder="Search name, branch, language or owner" />
          <div className="ml-auto">
            <FiltersButton facets={facets} selected={query.selected} counts={view.facetCounts} onToggle={params.toggleFacet} onClear={params.clearFilters} />
          </div>
        </div>
        <FilterChips facets={facets} selected={query.selected} onToggle={params.toggleFacet} onClear={params.clearFilters} />
      </div>

      {view.results.length === 0 ? (
        <EmptyState
          testId="empty-no-match"
          icon={SearchX}
          title="No repositories match"
          body={
            query.q || activeFilterCount(query.selected) > 0 ? 'Nothing matches this search and these filters.' : 'No repository is connected yet.'
          }
          action={(query.q || activeFilterCount(query.selected) > 0) && <TextButton onClick={params.clearAll}>Clear search and filters</TextButton>}
        />
      ) : (
        <TableCard label="Repositories table">
          <Table
            className="stack-list repo-list"
            columns={COLUMNS.map(({ sort, ...c }) => ({
              ...c,
              sort: sort && { dir: sort === query.sort ? query.dir : null, onSort: () => params.sortBy(sort) },
            }))}
          >
            {view.pageItems.map((r) => (
              <RepositoryRow key={r.repo.id} row={r} />
            ))}
          </Table>
          <Pagination
            page={view.page}
            pageCount={view.pageCount}
            rows={query.rows}
            total={view.results.length}
            onPage={params.setPage}
            onRows={params.setRows}
          />
        </TableCard>
      )}
    </div>
  )
}

// ── Head ────────────────────────────────────────────────────────────────────

/** Fixed widths except Repository (the table lays out fixed), so the columns stay put from page to page and while searching. */
const COLUMNS: readonly { label: string; sort?: SortKey; className?: string }[] = [
  { label: 'Repository', sort: 'name' },
  { label: 'Open findings', sort: 'open', className: 'w-60' },
  { label: 'Continuous', className: 'w-52' },
  { label: 'Schedule', className: 'w-40' },
  { label: 'Last scanned', sort: 'scanned', className: 'w-36' },
  { label: 'Owner', className: 'w-40' },
]

// ── Row ─────────────────────────────────────────────────────────────────────

function RepositoryRow({ row: r }: { row: RepoRow }) {
  const href = useAppHref()
  return (
    <Row>
      <Cell>
        <Link to={href(`/findings?repo=${r.repo.id}`)} className="font-medium break-words text-fg hover:underline">
          {r.repo.fullName}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <span className="inline-flex items-center gap-1 font-mono">
            <GitBranch className="size-3" />
            {r.repo.defaultBranch}
          </span>
          <span aria-hidden>·</span>
          <span>{r.repo.language}</span>
        </div>
      </Cell>
      <Cell>
        <OpenFindings row={r} />
      </Cell>
      <Cell data-label="Continuous" className="whitespace-nowrap">
        {r.repo.prReviews === 'enabled' ? (
          <span className="flex items-center gap-2 text-sm">
            <span className="size-2 shrink-0 rounded-full bg-success" />
            On
          </span>
        ) : (
          <span className="flex items-center gap-2 text-sm text-fg-subtle">
            <span className="size-2 shrink-0 rounded-full bg-status-closed" />
            Off
          </span>
        )}
      </Cell>
      <Cell data-label="Schedule" className="text-sm">{r.repo.schedule ?? <span className="text-fg-subtle">None</span>}</Cell>
      <Cell data-label="Last scanned" className="whitespace-nowrap">
        <LastScanned row={r} />
      </Cell>
      <Cell>
        {r.owner ? (
          <span className="flex min-w-0 items-center gap-2" title={r.owner.name}>
            <Avatar user={r.owner} />
            <span className="truncate text-sm">{r.owner.name}</span>
          </span>
        ) : (
          <span className="text-sm text-fg-subtle">Unassigned</span>
        )}
      </Cell>
    </Row>
  )
}

/** The open total, then one fixed slot per severity so counts line up down the column. Each count opens those findings. */
function OpenFindings({ row: r }: { row: RepoRow }) {
  const href = useAppHref()
  if (r.openTotal === 0) return <span className="text-sm text-fg-subtle">None open</span>
  return (
    <div className="flex items-center gap-2">
      <span className="w-6 text-right text-sm font-strong tnum">{r.openTotal}</span>
      <div className="flex items-center">
        {SEVERITIES.map((s) => {
          const n = r.open[s]
          if (n === 0) return <span key={s} aria-hidden className="w-9" />
          const what = `${plural(n, `open ${SEVERITY_LABEL[s].toLowerCase()} finding`)} in ${r.repo.fullName}`
          return (
            <Link
              key={s}
              to={href(`/findings?repo=${r.repo.id}&severity=${s}`)}
              aria-label={what}
              title={what}
              className="inline-flex min-h-6 w-9 items-center gap-1 rounded-sm px-1 py-0.5 text-xs text-fg tnum hover:bg-hover"
            >
              <SeverityGlyph severity={s} />
              {n}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/** When the last scan completed, and below it the newest scan when that one is running, queued, or ended without completing. */
function LastScanned({ row: r }: { row: RepoRow }) {
  const href = useAppHref()
  const done = r.lastCompleted
  return (
    <div className="flex flex-col items-start gap-1">
      {done?.finishedAt ? (
        <Link to={href(`/scans/${done.id}`)} title={`${done.name} · ${formatFullDate(done.finishedAt)}`} className="text-sm text-fg-muted tnum hover:text-fg hover:underline">
          {formatAgo(done.finishedAt)}
        </Link>
      ) : (
        <span className="text-sm text-fg-subtle">Never</span>
      )}
      {r.latestOther && (
        <Link to={href(`/scans/${r.latestOther.id}`)} title={r.latestOther.name} className="hover:opacity-80">
          <ScanStatusBadge status={r.latestOther.status} />
        </Link>
      )}
    </div>
  )
}
