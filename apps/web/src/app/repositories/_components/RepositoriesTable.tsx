import { Link } from 'react-router'
import { GitBranch } from 'lucide-react'
import { SEVERITIES, SEVERITY_LABEL } from '@/data/display'
import { ScanStatusBadge, SeverityGlyph } from '@/components/badges'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { Pagination } from '@/components/data-table/Pagination'
import { UserAvatar } from '@/components/UserAvatar'
import { formatAgo, formatFullDate, plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import type { RepositoriesParams, RepositoriesQuery, RepositoriesView, RepoRow, SortKey } from '../_lib/model'

/** Fixed widths except Repository (the table lays out fixed), so the columns stay put from page to page and while searching. */
const COLUMNS: readonly { label: string; sort?: SortKey; className?: string }[] = [
  { label: 'Repository', sort: 'name' },
  { label: 'Open findings', sort: 'open', className: 'w-60' },
  { label: 'Continuous', className: 'w-52' },
  { label: 'Schedule', className: 'w-40' },
  { label: 'Last scanned', sort: 'scanned', className: 'w-36' },
  { label: 'Owner', className: 'w-40' },
]

export function RepositoriesTable({ query, view, params }: {
  query: RepositoriesQuery
  view: RepositoriesView
  params: RepositoriesParams
}) {
  return (
    <TableCard label="Repositories table">
      <DataTable
        className="stack-list repo-list"
        columns={COLUMNS.map(({ sort, ...c }) => ({
          ...c,
          sort: sort && { dir: sort === query.sort ? query.dir : null, onSort: () => params.sortBy(sort) },
        }))}
      >
        {view.pageItems.map((r) => (
          <RepositoryRow key={r.repo.id} row={r} />
        ))}
      </DataTable>
      <Pagination
        page={view.page}
        pageCount={view.pageCount}
        rows={query.rows}
        total={view.results.length}
        onPage={params.setPage}
        onRows={params.setRows}
      />
    </TableCard>
  )
}

function RepositoryRow({ row: r }: { row: RepoRow }) {
  const href = useAppHref()
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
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
      </TableCell>
      <TableCell className="whitespace-normal">
        <OpenFindings row={r} />
      </TableCell>
      <TableCell data-label="Continuous" className="whitespace-nowrap">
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
      </TableCell>
      <TableCell data-label="Schedule" className="whitespace-normal text-sm">{r.repo.schedule ?? <span className="text-fg-subtle">None</span>}</TableCell>
      <TableCell data-label="Last scanned" className="whitespace-nowrap">
        <LastScanned row={r} />
      </TableCell>
      <TableCell className="whitespace-normal">
        {r.owner ? (
          <span className="flex min-w-0 items-center gap-2" title={r.owner.name}>
            <UserAvatar user={r.owner} />
            <span className="truncate text-sm">{r.owner.name}</span>
          </span>
        ) : (
          <span className="text-sm text-fg-subtle">Unassigned</span>
        )}
      </TableCell>
    </TableRow>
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
