import { useSearchParams } from 'react-router'
import { ChartColumn } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { EmptyState, PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { useUpdateParams } from '@/lib/url'
import { ENGINE_OPTIONS, isFiltered, parseQuery, periodLabel, usageParams, viewUsage } from './_lib/model'
import { CostChart } from './_components/CostChart'
import { Filters } from './_components/Filters'
import { RepositoryTable } from './_components/RepositoryTable'
import { Totals } from './_components/Totals'

const REPORTING = ENGINE_OPTIONS.filter((e) => e.capabilities.costReporting === 'yes').map((e) => e.name)
const ESTIMATED = ENGINE_OPTIONS.filter((e) => e.capabilities.costReporting !== 'yes').map((e) => e.name)

export default function UsagePage() {
  const [sp] = useSearchParams()
  const query = parseQuery(sp)
  const params = usageParams(useUpdateParams())
  const view = viewUsage(query)
  const scopeName = query.repo ? (repositoryById(query.repo)?.fullName ?? query.repo) : plural(repositories.length, 'repository', 'repositories')

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title="Usage"
        description={
          <>
            Estimated cost of the scans run on {scopeName}, in USD. {REPORTING.join(' and ')} {REPORTING.length === 1 ? 'reports its' : 'report their'} own
            cost; Vigilia Board estimates the cost of {ESTIMATED.join(' and ')} from token counts.
          </>
        }
      />

      <Filters query={query} params={params} />

      {view.records.length === 0 ? (
        <EmptyState
          testId="empty-no-usage"
          icon={ChartColumn}
          title="No usage in this period"
          body={isFiltered(query) ? `No scan ran on ${scopeName} with these filters.` : `No scan ran on ${scopeName} in the ${periodLabel(query.days).toLowerCase()}.`}
          action={isFiltered(query) && <Button variant="link" onClick={params.resetFilters}>Reset filters</Button>}
        />
      ) : (
        <>
          <Totals totals={view.totals} days={query.days} />
          <CostChart query={query} view={view} onBy={params.setBy} />
          <RepositoryTable query={query} view={view} onPage={params.setPage} onRows={params.setRows} />
        </>
      )}
    </div>
  )
}
