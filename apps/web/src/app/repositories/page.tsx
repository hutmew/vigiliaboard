import { useSearchParams } from 'react-router'
import { SearchX } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { useLiveScans } from '@/data/live'
import { useUsers } from '@/data/profile'
import { useFindings } from '@/data/store'
import { SearchField } from '@/components/controls'
import { FilterChips, FiltersButton, withOwners } from '@/components/filters'
import { EmptyState, PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useUpdateParams } from '@/lib/url'
import { FACET_LIST, activeFilterCount, buildRows, describeSort, parseQuery, repositoriesParams, viewRepositories } from './_lib/model'
import { RepositoriesTable } from './_components/RepositoriesTable'

export default function RepositoriesPage() {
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
              <Button variant="link" onClick={() => update({ repo: null, page: null })}>Show all repositories</Button>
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
          action={(query.q || activeFilterCount(query.selected) > 0) && <Button variant="link" onClick={params.clearAll}>Clear search and filters</Button>}
        />
      ) : (
        <RepositoriesTable query={query} view={view} params={params} />
      )}
    </div>
  )
}
