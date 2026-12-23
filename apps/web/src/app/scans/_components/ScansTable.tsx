import { Link } from 'react-router'
import { engineById, modelLabel, repositoryById } from '@/data/base'
import { EFFORT_LABEL, SCAN_STATUS } from '@/data/display'
import type { Scan } from '@/data/types'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { Pagination } from '@/components/data-table/Pagination'
import { formatClock, formatDuration, plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import { DayClock, Initiator, ScanState } from '@/features/scans/parts'
import { durationAt, startedOrQueued } from '@/features/scans/model'
import type { ScansParams, ScansQuery, ScansView } from '../_lib/model'

const COLUMNS = [
  'Started',
  'Scan',
  'Scope',
  'Engine',
  'Initiated by',
  'Status',
  { label: 'Findings', align: 'right' as const },
  { label: 'Duration', align: 'right' as const },
]

export function ScansTable({ query, view, params, now }: {
  query: ScansQuery
  view: ScansView
  params: ScansParams
  now: number
}) {
  return (
    <TableCard label="Scans table">
      <DataTable className="stack-list scan-list" columns={COLUMNS}>
        {view.pageItems.map((s) => (
          <ScanRow key={s.id} scan={s} now={now} />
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

function ScanRow({ scan: s, now }: { scan: Scan; now: number }) {
  const href = useAppHref()
  const repo = repositoryById(s.repositoryId)
  const duration = durationAt(s, now)
  const active = SCAN_STATUS[s.status].active

  return (
    <TableRow>
      <TableCell className="whitespace-normal text-sm text-fg-muted">
        <DayClock iso={startedOrQueued(s)} />
      </TableCell>
      <TableCell className="whitespace-normal min-w-col-finding">
        <Link to={href(`/scans/${s.id}`)} className="font-medium text-fg hover:underline">
          {s.name}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <span>{repo?.fullName ?? s.repositoryId}</span>
          <span aria-hidden>·</span>
          <span className="font-mono" title={`Commit ${s.commitSha} on ${s.branch}`}>
            {s.branch}@{s.commitSha}
          </span>
          <span aria-hidden>·</span>
          <span className="font-mono">{s.id}</span>
        </div>
      </TableCell>
      <TableCell className="whitespace-normal">
        <ScopeText scope={s.scope} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <EngineText scan={s} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <Initiator by={s.initiatedBy} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <ScanState scan={s} />
      </TableCell>
      <TableCell data-label="Findings" className="text-right text-sm tnum">
        {s.findingsCount === null ? (
          <span
            className="text-fg-subtle"
            title={active ? `Counted when the scan finishes. ${plural(s.candidatesCount, 'candidate')} so far.` : 'Not counted'}
          >
            –
          </span>
        ) : (
          s.findingsCount
        )}
      </TableCell>
      <TableCell data-label="Duration" className="text-right text-sm whitespace-nowrap text-fg-muted tnum">
        {duration === null ? (
          <span className="text-fg-subtle" title={`Queued at ${formatClock(s.queuedAt)}`}>
            –
          </span>
        ) : (
          <span title={active ? 'Running' : undefined}>{formatDuration(duration)}</span>
        )}
      </TableCell>
    </TableRow>
  )
}

/** "Full repository", or the first path and how many more. */
function ScopeText({ scope }: { scope: Scan['scope'] }) {
  if (scope.kind === 'full') return <span className="text-sm whitespace-nowrap text-fg-muted">Full repository</span>
  return (
    <span className="flex items-center text-xs" title={scope.paths.join('\n')}>
      <span className="max-w-40 truncate font-mono text-fg-muted">{scope.paths[0]}</span>
      {scope.paths.length > 1 && <span className="ml-1 text-fg-subtle tnum">+{scope.paths.length - 1}</span>}
    </span>
  )
}

function EngineText({ scan }: { scan: Scan }) {
  return (
    <span className="text-xs text-fg-muted">
      <span className="whitespace-nowrap">{engineById(scan.engine)?.name ?? scan.engine} ·</span>{' '}
      <span className="whitespace-nowrap">
        {modelLabel(scan.engine, scan.model)} <span className="text-fg-subtle">{EFFORT_LABEL[scan.effort]}</span>
      </span>
    </span>
  )
}
