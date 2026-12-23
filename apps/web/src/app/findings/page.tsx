import { Card } from '@/components/ui/card'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowDownWideNarrow, GitPullRequestArrow, Grid2X2 } from 'lucide-react'
import { useUsers } from '@/data/profile'
import { useFindings, useFixes } from '@/data/store'
import { CountBadge } from '@/components/badges'
import { SearchField, Segmented } from '@/components/controls'
import { FilterChips, FiltersButton, withOwners } from '@/components/filters'
import { DropdownMenu } from '@/components/menu'
import { PageHeader } from '@/components/page'
import { Pagination } from '@/components/data-table/Pagination'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useAppHref, useUpdateParams } from '@/lib/url'
import { FACET_LIST, ORDER_OPTIONS, findingsParams, parseQuery, viewFindings } from '@/features/findings/model'
import { detailLink } from '@/features/findings/navigation'
import { buildMatrix, pickPatch } from './_lib/matrix'
import { FindingPreview } from './_components/FindingPreview'
import { FindingRow } from './_components/FindingRow'
import { FindingsEmpty } from './_components/FindingsEmpty'
import { SeverityStatusMatrix } from './_components/SeverityStatusMatrix'
import './findings.css'

export default function FindingsPage() {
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

  return (
    <div className="findings-list flex flex-col gap-section">
      <PageHeader
        title="Findings"
        aside={<CountBadge>{view.results.length}</CountBadge>}
        actions={
          <>
            <FixesToReview repo={query.repo} />
            <Button variant="outline" onClick={() => setBreakdown(!breakdown)} aria-expanded={breakdown}>
              <Grid2X2 className="size-icon" />
              Breakdown
            </Button>
          </>
        }
      />

      {breakdown && (
        <Card role="region" aria-label="Severity by status" className="overflow-x-auto gap-0 p-card">
          <div className="min-w-[740px]">
            <SeverityStatusMatrix
              matrix={buildMatrix(viewFindings(all, { ...query, view: 'all', selected: { ...query.selected, severity: [], status: [] } }).results, query.view)}
              selected={query.selected}
              onPick={(p) => update(pickPatch(query, p))}
            />
          </div>
        </Card>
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
          <DataTable columns={COLUMNS} className="findings-table">
            {view.pageItems.map((f) => (
              <FindingRow key={f.id} finding={f} link={detailLink(f.id, search, findingOrder)} onPreview={() => setPreviewId(f.id)} />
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
      )}

      {preview && (
        <FindingPreview
          finding={preview}
          link={detailLink(preview.id, search, findingOrder)}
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
