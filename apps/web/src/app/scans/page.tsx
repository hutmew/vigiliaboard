import { useSearchParams } from 'react-router'
import { ArrowDownUp, Plus, Radar } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { SCAN_METHOD_LABEL } from '@/data/display'
import { useLiveScans } from '@/data/live'
import type { Scan } from '@/data/types'
import { SearchField, Segmented } from '@/components/controls'
import { FilterChips, FiltersButton } from '@/components/filters'
import { DropdownMenu } from '@/components/menu'
import { PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useNewScanPanel, useUpdateParams } from '@/lib/url'
import { METHODS } from '@/features/scans/model'
import { FACET_LIST, SORTS, parseQuery, scansParams, statusGroup, viewScans } from './_lib/model'
import { ScansTable } from './_components/ScansTable'
import { ScansEmpty } from './_components/ScansEmpty'

export default function ScansPage() {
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
        actions={newScan && <Button onClick={() => newScan.show()}><Plus className="size-icon" />New scan</Button>}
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
        <ScansTable query={query} view={view} params={params} now={now} />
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
