import { Link, useSearchParams } from 'react-router'
import { ArrowDownUp, Plus, Radar, SearchX } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { SCAN_METHOD_LABEL, SCAN_STATUS } from '@/data/display'
import { useLiveScans } from '@/data/live'
import type { Scan } from '@/data/types'
import { SearchField, Segmented } from '@/components/controls'
import { FilterChips, FiltersButton } from '@/components/filters'
import { DropdownMenu } from '@/components/menu'
import { EmptyState, PageHeader } from '@/components/page'
import { Cell, Pagination, Row, Table, TableCard } from '@/components/table'
import { Button, TextButton } from '@/components/ui'
import { formatClock, formatDuration, plural } from '@/lib/format'
import { useAppHref, useNewScanPanel, useUpdateParams } from '@/lib/url'
import { FACET_LIST, METHODS, SORTS, activeFilterCount, durationAt, parseQuery, scansParams, startedOrQueued, statusGroup, viewScans, type ScansQuery } from './model'
import { DayClock, EngineText, Initiator, ScanState, ScopeText } from './parts'

/**
 * The /scans route: search, scan type, sort and filters over a table of
 * scans with paging. Running scans move on while the page is open.
 */
export function ScansPage() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const newScan = useNewScanPanel()
  const { scans, now } = useLiveScans()
  const query = parseQuery(sp)
  const view = viewScans(scans, query, now)
  const params = scansParams(query, update)
  const scopeName = query.repo ? (repositoryById(query.repo)?.fullName ?? query.repo) : `${repositories.length} repositories`
  const sort = SORTS.find((s) => s.value === query.sort) ?? SORTS[0]!

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title="Scans"
        actions={newScan && <Button kind="primary" onClick={() => newScan.show()}><Plus className="size-icon" />New scan</Button>}
        aside={<ActiveScans scans={view.scoped} onShow={params.showActive} />}
        description={
          <>
            {plural(view.scoped.length, 'scan')} of {scopeName}. {sort.label}.
            {!newScan && ' Sample activity only. Built-in scans are not supported.'}
          </>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="list-toolbar flex flex-wrap items-center gap-2">
          <SearchField value={query.q} onChange={params.setSearch} label="Search scans" placeholder="Search name, repository, commit or ID" />
          <Segmented
            label="Scan type"
            options={[
              { value: 'all', label: 'All scans', count: view.methodCounts.all },
              ...METHODS.map((m) => ({ value: m, label: SCAN_METHOD_LABEL[m], count: view.methodCounts[m] })),
            ]}
            value={query.method}
            onChange={params.setMethod}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <DropdownMenu
              label={sort.label}
              icon={ArrowDownUp}
              items={[{ heading: 'Sort' }, ...SORTS.map((s) => ({ label: s.label, checked: s.value === query.sort, onSelect: () => params.setSort(s.value) }))]}
            />
            <FiltersButton facets={FACET_LIST} selected={query.selected} counts={view.facetCounts} onToggle={params.toggleFacet} onClear={params.clearFilters} />
          </div>
        </div>
        <FilterChips facets={FACET_LIST} selected={query.selected} onToggle={params.toggleFacet} onClear={params.clearFilters} />
      </div>

      {view.results.length === 0 ? (
        <ScansEmpty query={query} scopeName={scopeName} scopedCount={view.scoped.length} onClear={params.clearAll} onNewScan={newScan && (() => newScan.show())} />
      ) : (
        <TableCard label="Scans table">
          <Table className="stack-list scan-list" columns={COLUMNS}>
            {view.pageItems.map((s) => (
              <ScanRow key={s.id} scan={s} now={now} />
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

/** "1 running, 1 queued" beside the title; lists just those. */
function ActiveScans({ scans, onShow }: { scans: readonly Scan[]; onShow: () => void }) {
  const running = scans.filter((s) => statusGroup(s) === 'running').length
  const queued = scans.filter((s) => s.status === 'queued').length
  if (running + queued === 0) return null
  return (
    <button type="button" onClick={onShow} className="inline-flex items-center gap-1 text-xs font-medium text-accent-fg hover:underline">
      <Radar className="size-icon" />
      {[running > 0 && `${running} running`, queued > 0 && `${queued} queued`].filter(Boolean).join(', ')}
    </button>
  )
}

// ── Table ───────────────────────────────────────────────────────────────────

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

function ScanRow({ scan: s, now }: { scan: Scan; now: number }) {
  const href = useAppHref()
  const repo = repositoryById(s.repositoryId)
  const duration = durationAt(s, now)
  const active = SCAN_STATUS[s.status].active

  return (
    <Row>
      <Cell className="text-sm text-fg-muted">
        <DayClock iso={startedOrQueued(s)} />
      </Cell>
      <Cell className="min-w-col-finding">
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
      </Cell>
      <Cell>
        <ScopeText scope={s.scope} />
      </Cell>
      <Cell>
        <EngineText scan={s} />
      </Cell>
      <Cell>
        <Initiator by={s.initiatedBy} />
      </Cell>
      <Cell>
        <ScanState scan={s} />
      </Cell>
      <Cell data-label="Findings" className="text-right text-sm tnum">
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
      </Cell>
      <Cell data-label="Duration" className="text-right text-sm whitespace-nowrap text-fg-muted tnum">
        {duration === null ? (
          <span className="text-fg-subtle" title={`Queued at ${formatClock(s.queuedAt)}`}>
            –
          </span>
        ) : (
          <span title={active ? 'Running' : undefined}>{formatDuration(duration)}</span>
        )}
      </Cell>
    </Row>
  )
}

// ── Empty states ────────────────────────────────────────────────────────────

function ScansEmpty({
  query,
  scopeName,
  scopedCount,
  onClear,
  onNewScan,
}: {
  query: ScansQuery
  scopeName: string
  scopedCount: number
  onClear: () => void
  onNewScan: (() => void) | null
}) {
  if (scopedCount === 0) {
    return (
      <EmptyState
        testId="empty-no-scans"
        icon={Radar}
        title="No scans yet"
        body={`Nothing has scanned ${scopeName} yet.`}
        action={onNewScan && <TextButton onClick={onNewScan}>Start a scan</TextButton>}
      />
    )
  }
  const narrowing = [
    query.q !== '' && 'this search',
    query.method !== 'all' && 'this scan type',
    activeFilterCount(query.selected) > 0 && 'these filters',
  ].filter((x) => typeof x === 'string')
  return (
    <EmptyState
      testId="empty-no-match"
      icon={SearchX}
      title="No scans match"
      body={`No scan in ${scopeName} matches ${narrowing.join(' and ') || 'this view'}.`}
      action={<TextButton onClick={onClear}>Clear search and filters</TextButton>}
    />
  )
}
