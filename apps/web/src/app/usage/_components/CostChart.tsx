import { USAGE_DIMENSION_LABEL } from '@/data/metrics'
import { StackedBarChart } from '@/app/usage/_components/StackedBarChart'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { formatShortDate, formatUsd, plural } from '@/lib/format'
import { GROUP_BY, type GroupBy, type UsageQuery, type UsageView } from '../_lib/model'

/** Ticks and tooltips: "$10" on a round value, "$9.42" otherwise. */
const chartUsd = (n: number): string => (Number.isInteger(n) ? `$${n}` : formatUsd(n))

export function CostChart({ query, view, onBy }: { query: UsageQuery; view: UsageView; onBy: (by: GroupBy) => void }) {
  const dates = view.pendingDates.map(formatShortDate)
  return (
    <SectionCard
      title="Estimated cost per day"
      aside={
        <>
          Group by
          <Segmented label="Group by" options={GROUP_BY.map((by) => ({ value: by, label: USAGE_DIMENSION_LABEL[by] }))} value={query.by} onChange={onBy} />
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <StackedBarChart
          x={view.dates}
          series={view.series}
          pending={view.dates.map((d) => view.pendingDates.includes(d))}
          label={`Estimated cost per day by ${USAGE_DIMENSION_LABEL[query.by].toLowerCase()}`}
          formatX={formatShortDate}
          formatValue={chartUsd}
          height={220}
        />
        {view.pendingScans > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-fg-muted">
            <svg aria-hidden width="10" height="10" className="shrink-0">
              <circle cx="5" cy="5" r="3" fill="none" stroke="var(--ag-fg-subtle)" strokeWidth="1.5" />
            </svg>
            Pending: {plural(view.pendingScans, 'scan')} on {dates.join(' and ')} {view.pendingScans === 1 ? 'has' : 'have'} no final cost yet (still running, or
            not yet estimated). The bars and totals leave {view.pendingScans === 1 ? 'it' : 'them'} out until then.
          </p>
        )}
      </div>
    </SectionCard>
  )
}
