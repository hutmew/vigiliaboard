import { useSearchParams } from 'react-router'
import { SearchX, Wrench } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { useFindings, useFixes } from '@/data/store'
import { SearchField } from '@/components/controls'
import { FilterChips, FiltersButton } from '@/components/filters'
import { EmptyState, PageHeader } from '@/components/page'
import { Pagination } from '@/components/data-table/Pagination'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { TextLink } from '@/components/TextLink'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useAppHref, useUpdateParams } from '@/lib/url'
import { FixRow } from './_components/FixRow'
import { FACET_LIST, fixesParams, isNarrowed, parseQuery, viewFixes } from './_lib/query'

export default function FixesPage() {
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
          action={isNarrowed(query) && <Button variant="link" onClick={params.clearAll}>Clear search and filters</Button>}
        />
      ) : (
        <TableCard label="Fixes table">
          <DataTable className="stack-list fix-list" columns={COLUMNS}>
            {view.pageItems.map((item) => (
              <FixRow key={item.fix.id} item={item} />
            ))}
          </DataTable>
          <Pagination page={view.page} pageCount={view.pageCount} rows={query.rows} total={view.results.length} onPage={params.setPage} onRows={params.setRows} />
        </TableCard>
      )}
    </div>
  )
}

const COLUMNS = ['Fix', 'Repository', 'Findings', 'Status', 'Updated']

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
