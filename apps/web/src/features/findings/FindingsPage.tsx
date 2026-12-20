import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowDownWideNarrow, ArrowUpRight, ChevronLeft, ChevronRight, FileCode2, FolderGit2, GitPullRequestArrow, Grid2X2, Inbox, PanelRightOpen, SearchX, UserRound } from 'lucide-react'
import { engineById, engineModelLabel, repositoryById } from '@/data/base'
import { useUser, useUsers } from '@/data/profile'
import { useFindings, useFixes } from '@/data/store'
import type { Finding } from '@/data/types'
import { CountBadge, FindingStatus, SeverityBadge } from '@/components/badges'
import { SearchField, Segmented } from '@/components/controls'
import { FilterChips, FiltersButton, withOwners } from '@/components/filters'
import { FixAction } from '@/components/FixAction'
import { DropdownMenu } from '@/components/menu'
import { SidePanel } from '@/components/overlays'
import { EmptyState, PageHeader } from '@/components/page'
import { Cell, Pagination, Row, Table, TableCard } from '@/components/table'
import { Avatar, Button, ButtonLink, IconButton, TextButton } from '@/components/ui'
import { formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useAppHref, useUpdateParams } from '@/lib/url'
import { lineRange, neighbours } from '@/features/finding-detail/model'
import { buildMatrix, pickPatch } from './matrix'
import { FACET_LIST, ORDER_OPTIONS, activeFilterCount, findingsParams, parseQuery, viewFindings, type FindingsQuery } from './model'
import { SeverityStatusMatrix } from './SeverityStatusMatrix'
import './findings.css'

type DetailLink = { to: string; state: { findingOrder: string[] } }

export function FindingsPage() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const all = useFindings()
  const facets = withOwners(FACET_LIST, useUsers())
  const query = parseQuery(sp)
  const view = viewFindings(all, query)
  const params = findingsParams(query, update)
  const [breakdown, setBreakdown] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const preview = view.results.find((f) => f.id === previewId)
  const order = ORDER_OPTIONS.find((o) => o.value === query.order)!
  const search = new URLSearchParams(sp)
  search.set('view', query.view)
  const findingOrder = view.results.map((f) => f.id)
  const detailLink = (id: string): DetailLink => ({ to: `/findings/${id}?${search}`, state: { findingOrder } })

  return (
    <div className="findings-list flex flex-col gap-section">
      <PageHeader
        title="Findings"
        aside={<CountBadge>{view.results.length}</CountBadge>}
        actions={
          <>
            <FixesToReview repo={query.repo} />
            <Button onClick={() => setBreakdown(!breakdown)} aria-expanded={breakdown}>
              <Grid2X2 className="size-icon" />
              Breakdown
            </Button>
          </>
        }
      />

      {breakdown && (
        <section aria-label="Severity by status" className="overflow-x-auto surface-card p-card">
          <div className="min-w-[740px]">
            <SeverityStatusMatrix
              matrix={buildMatrix(viewFindings(all, { ...query, view: 'all', selected: { ...query.selected, severity: [], status: [] } }).results, query.view)}
              selected={query.selected}
              onPick={(p) => update(pickPatch(query, p))}
            />
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3">
        <div className="findings-toolbar flex flex-wrap items-center gap-2">
          <Segmented
            label="Findings to show"
            options={[
              { value: 'open', label: 'Open', count: view.openCount },
              { value: 'all', label: 'All', count: view.allCount },
            ]}
            value={query.view}
            onChange={params.setView}
          />
          <SearchField value={query.q} onChange={params.setSearch} label="Search findings" placeholder="Search findings…" className="findings-search ml-auto w-64" />
          <DropdownMenu
            label={order.label}
            icon={ArrowDownWideNarrow}
            items={ORDER_OPTIONS.map(({ value, label }) => ({ label, checked: value === query.order, onSelect: () => params.setOrder(value) }))}
          />
          <FiltersButton facets={facets} selected={query.selected} counts={view.facetCounts} onToggle={params.toggleFacet} onClear={params.clearFilters} />
        </div>
        <FilterChips facets={facets} selected={query.selected} onToggle={params.toggleFacet} onClear={params.clearFilters} />
      </div>

      {view.results.length === 0 ? (
        <FindingsEmpty query={query} allCount={view.allCount} onViewAll={() => params.setView('all')} onClear={params.clearAll} />
      ) : (
        <TableCard label="Findings table">
          <Table columns={COLUMNS} className="findings-table">
            {view.pageItems.map((f) => (
              <FindingRow key={f.id} finding={f} link={detailLink(f.id)} onPreview={() => setPreviewId(f.id)} />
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

      {preview && (
        <FindingPreview
          finding={preview}
          link={detailLink(preview.id)}
          results={view.results}
          onPick={setPreviewId}
          onClose={() => setPreviewId(null)}
        />
      )}
    </div>
  )
}

function FixesToReview({ repo }: { repo: string | null }) {
  const href = useAppHref()
  const waiting = useFixes().filter((f) => f.status === 'proposed' && (!repo || f.repositoryId === repo)).length
  if (waiting === 0) return null
  return (
    <Link to={href('/fixes?status=proposed')} className="mr-2 inline-flex items-center gap-1.5 text-sm font-medium text-accent-fg hover:underline">
      <GitPullRequestArrow className="size-icon" />
      {plural(waiting, 'fix', 'fixes')} to review
    </Link>
  )
}

const COLUMNS = ['Severity', 'Finding', 'Status', 'Owner', 'Reported by', 'First seen', { label: 'Preview', srOnly: true }]

function Owner({ finding }: { finding: Finding }) {
  const owner = useUser(finding.state.ownerId)
  return owner ? (
    <span className="flex items-center gap-2">
      <Avatar user={owner} />
      <span className="max-w-36 truncate" title={owner.name}>{owner.name}</span>
    </span>
  ) : (
    <span className="flex items-center gap-2 text-fg-subtle">
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-dashed border-line-strong">
        <UserRound className="size-3.5" />
      </span>
      Unassigned
    </span>
  )
}

function FindingRow({ finding: f, link, onPreview }: { finding: Finding; link: DetailLink; onPreview: () => void }) {
  const repo = repositoryById(f.repositoryId)
  const lead = f.observations.find((o) => o.id === f.representativeObservationId) ?? f.observations[0]
  const models = [...new Set(f.observations.map((o) => engineModelLabel(o.engine, o.model)))]

  return (
    <Row className="group relative">
      <Cell className="w-0">
        <SeverityBadge severity={f.severity.level} />
      </Cell>
      <Cell>
        <Link {...link} className="font-strong text-fg after:absolute after:inset-0 group-hover:text-accent-fg">
          {f.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <FolderGit2 className="size-3.5" />
          <span>{repo?.fullName}</span>
          <span aria-hidden>·</span>
          <span className="font-mono">{f.id}</span>
        </div>
      </Cell>
      <Cell><FindingStatus finding={f} /></Cell>
      <Cell><Owner finding={f} /></Cell>
      <Cell className="text-sm whitespace-nowrap text-fg-muted">
        {lead && (
          <span title={models.join('\n')}>
            {engineById(lead.engine)?.name ?? lead.engine}
            {models.length > 1 && <span className="ml-1 text-xs tnum">+{models.length - 1}</span>}
          </span>
        )}
      </Cell>
      <Cell className="whitespace-nowrap text-sm text-fg-muted tnum">
        <time dateTime={f.firstSeenAt} title={formatFullDate(f.firstSeenAt)}>
          {formatShortDate(f.firstSeenAt)}
        </time>
      </Cell>
      <Cell className="w-0 text-right">
        <IconButton className="relative" kind="quiet" label={`Preview ${f.title}`} title="Quick preview" onClick={onPreview}>
          <PanelRightOpen className="size-icon" />
        </IconButton>
      </Cell>
    </Row>
  )
}

function FindingPreview({ finding: f, link, results, onPick, onClose }: {
  finding: Finding
  link: DetailLink
  results: readonly Finding[]
  onPick: (id: string) => void
  onClose: () => void
}) {
  const at = neighbours(results, f.id)!
  useEffect(() => {
    function step(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
      const destination = e.key === 'ArrowLeft' ? at.prev : e.key === 'ArrowRight' ? at.next : null
      if (!destination) return
      e.preventDefault()
      onPick(destination.id)
    }
    document.addEventListener('keydown', step)
    return () => document.removeEventListener('keydown', step)
  }, [at.prev, at.next, onPick])
  const models = [...new Set(f.observations.map((o) => engineModelLabel(o.engine, o.model)))]
  return (
    <SidePanel
      title="Finding preview"
      onClose={onClose}
      footer={
        <>
          <FixAction finding={f} />
          <ButtonLink kind={f.state.fixStatus === 'proposed' ? 'secondary' : 'primary'} {...link}>Open finding <ArrowUpRight className="size-icon" /></ButtonLink>
        </>
      }
    >
      <div className="flex flex-col gap-section">
        <nav className="flex items-center gap-2" aria-label="Preview navigation">
          <SeverityBadge severity={f.severity.level} />
          <span className="font-mono text-xs text-fg-muted">{f.id}</span>
          <span className="ml-auto text-xs text-fg-muted tnum">{at.position} of {at.total}</span>
          <IconButton label="Previous finding" title="Previous finding (←)" aria-keyshortcuts="ArrowLeft" disabled={!at.prev} onClick={() => at.prev && onPick(at.prev.id)}><ChevronLeft className="size-icon" /></IconButton>
          <IconButton label="Next finding" title="Next finding (→)" aria-keyshortcuts="ArrowRight" disabled={!at.next} onClick={() => at.next && onPick(at.next.id)}><ChevronRight className="size-icon" /></IconButton>
        </nav>
        <h3 aria-live="polite" className="text-lg font-heading">{f.title}</h3>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-3 text-sm">
          <dt className="text-fg-muted">Status</dt>
          <dd><FindingStatus finding={f} /></dd>
          <dt className="text-fg-muted">Owner</dt>
          <dd><Owner finding={f} /></dd>
          <dt className="text-fg-muted">Repository</dt>
          <dd>{repositoryById(f.repositoryId)?.fullName}</dd>
          <dt className="text-fg-muted">Reported by</dt>
          <dd>{models.map((model) => <div key={model}>{model}</div>)}</dd>
        </dl>
        <div className="flex flex-col gap-3 border-t border-line pt-card text-md">
          {f.summary.map((p) => <p key={p}>{p}</p>)}
        </div>
        <ul className="flex flex-col gap-2 font-mono text-xs text-fg-muted">
          {f.locations.map((l) => (
            <li key={lineRange(l)} className="flex items-start gap-2 break-all">
              <FileCode2 className="size-icon shrink-0" />{lineRange(l)}
            </li>
          ))}
        </ul>
      </div>
    </SidePanel>
  )
}

function FindingsEmpty({
  query,
  allCount,
  onViewAll,
  onClear,
}: {
  query: FindingsQuery
  allCount: number
  onViewAll: () => void
  onClear: () => void
}) {
  const narrowed = query.q !== '' || activeFilterCount(query.selected) > 0
  if (query.view === 'open' && allCount > 0) {
    return (
      <EmptyState
        testId="empty-no-open"
        icon={Inbox}
        title="No open findings"
        body={
          narrowed
            ? `${plural(allCount, 'closed finding')} ${allCount === 1 ? 'matches' : 'match'} your search and filters.`
            : 'Every finding in this scope is closed.'
        }
        action={<TextButton onClick={onViewAll}>View all findings</TextButton>}
      />
    )
  }
  return (
    <EmptyState
      testId="empty-no-match"
      icon={SearchX}
      title="No findings match"
      body={narrowed ? 'Nothing matches this search and these filters.' : 'No scan has reported a finding in this scope yet.'}
      action={narrowed && <TextButton onClick={onClear}>Clear search and filters</TextButton>}
    />
  )
}
