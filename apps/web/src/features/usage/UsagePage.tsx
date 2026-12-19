import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CalendarDays, ChartColumn } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { USAGE_DIMENSION_LABEL, type Cost, type UsageTotals } from '@/data/metrics'
import { StackedBarChart } from '@/components/charts'
import { Segmented } from '@/components/controls'
import { DropdownMenu, type MenuEntry } from '@/components/menu'
import { EmptyState, PageHeader, SectionCard } from '@/components/page'
import { Cell, Pagination, Row, Table, type Column } from '@/components/table'
import { Button, TextButton } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatCompact, formatShortDate, formatUsd, plural } from '@/lib/format'
import { useUpdateParams } from '@/lib/url'
import {
  ENGINE_OPTIONS,
  GROUP_BY,
  METHODS,
  PERIODS,
  engineLabel,
  isFiltered,
  methodLabel,
  parseQuery,
  periodLabel,
  usageParams,
  viewUsage,
  type GroupBy,
  type RepositoryUsage,
  type UsageParams,
  type UsageQuery,
  type UsageView,
} from './model'

/** What the plan-quota amounts mean, wherever a subscription amount shows. */
const QUOTA_NOTE = 'Uses plan quota (USD is for reference)'

const REPORTING = ENGINE_OPTIONS.filter((e) => e.capabilities.costReporting === 'yes').map((e) => e.name)
const ESTIMATED = ENGINE_OPTIONS.filter((e) => e.capabilities.costReporting !== 'yes').map((e) => e.name)

/**
 * The /usage route: what scans cost. Period, scan type and engine filters
 * scope everything below them: the totals, the cost per day stacked by a
 * chosen grouping, and the cost per repository. Every amount is an estimate,
 * subscription amounts are plan quota, and a cost not final yet reads Pending.
 */
export function UsagePage() {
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
          action={isFiltered(query) && <TextButton onClick={params.resetFilters}>Reset filters</TextButton>}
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

// ── Filters ─────────────────────────────────────────────────────────────────

/** One row above everything it scopes: the period first, then scan type and engine. */
function Filters({ query, params }: { query: UsageQuery; params: UsageParams }) {
  const period: MenuEntry[] = PERIODS.map((d) => ({ label: periodLabel(d), checked: d === query.days, onSelect: () => params.setDays(d) }))
  const method: MenuEntry[] = [
    { label: methodLabel(null), checked: query.method === null, onSelect: () => params.setMethod(null) },
    { separator: true },
    ...METHODS.map((m) => ({ label: methodLabel(m), checked: query.method === m, onSelect: () => params.setMethod(m) })),
  ]
  const engine: MenuEntry[] = [
    { label: engineLabel(null), checked: query.engine === null, onSelect: () => params.setEngine(null) },
    { separator: true },
    ...ENGINE_OPTIONS.map((e) => ({ label: e.name, checked: query.engine === e.id, onSelect: () => params.setEngine(e.id) })),
  ]
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Usage filters">
      <DropdownMenu label={periodLabel(query.days)} icon={CalendarDays} items={period} align="start" />
      <DropdownMenu label={methodLabel(query.method)} items={method} align="start" />
      <DropdownMenu label={engineLabel(query.engine)} items={engine} align="start" />
      {isFiltered(query) && (
        <Button kind="quiet" onClick={params.resetFilters}>
          Reset
        </Button>
      )}
    </div>
  )
}

// ── Money ───────────────────────────────────────────────────────────────────

/** "$12.40", or "Pending" when nothing in it is final yet. Never a false $0. */
const money = (c: Cost): string => (c.pending > 0 && c.usd === 0 ? 'Pending' : formatUsd(c.usd))

/** Ticks and tooltips: "$10" on a round value, "$9.42" otherwise. */
const chartUsd = (n: number): string => (Number.isInteger(n) ? `$${n}` : formatUsd(n))

/** A table cell's amount: a dash when there is nothing, and a note when some of it is not final yet. */
function CostCell({ cost, strong = false, title }: { cost: Cost; strong?: boolean; title?: string }) {
  if (cost.usd === 0 && cost.pending === 0) return <span className="text-fg-subtle">–</span>
  return (
    <span title={title} className="inline-flex flex-col items-end">
      <span className={cn(cost.usd === 0 ? 'text-fg-muted' : strong && 'font-strong')}>{money(cost)}</span>
      {cost.pending > 0 && cost.usd > 0 && <span className="text-xs text-fg-subtle">+{cost.pending} pending</span>}
    </span>
  )
}

// ── Totals ──────────────────────────────────────────────────────────────────

function Totals({ totals, days }: { totals: UsageTotals; days: UsageQuery['days'] }) {
  const pendingNote = (c: Cost) => (c.pending > 0 && c.usd > 0 ? ` · ${c.pending} pending, not included` : '')
  return (
    <section aria-label="Totals" className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x surface-card">
      <Stat label="Estimated cost" value={money(totals.cost)} note={`${periodLabel(days)}${pendingNote(totals.cost)}`} />
      <Stat label="API key" value={money(totals.byBilling.key_owner)} note={`Estimated · billed to the key owner${pendingNote(totals.byBilling.key_owner)}`} />
      <Stat
        label="Subscription"
        value={money(totals.byBilling.subscription_quota)}
        note={`Estimated · ${QUOTA_NOTE.charAt(0).toLowerCase()}${QUOTA_NOTE.slice(1)}${pendingNote(totals.byBilling.subscription_quota)}`}
      />
      <Stat label="Scans" value={totals.scans.toLocaleString('en-US')} note={`${formatCompact(totals.inputTokens)} input · ${formatCompact(totals.outputTokens)} output tokens`} />
    </section>
  )
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-card py-3">
      <span className="label-caps">{label}</span>
      <span className="text-xl font-heading tracking-heading">{value}</span>
      <span className="text-xs text-fg-muted">{note}</span>
    </div>
  )
}

// ── Cost per day ────────────────────────────────────────────────────────────

function CostChart({ query, view, onBy }: { query: UsageQuery; view: UsageView; onBy: (by: GroupBy) => void }) {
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

// ── By repository ───────────────────────────────────────────────────────────

const COLUMNS = ['Repository', 'Scans', 'Input tokens', 'Output tokens', 'API key', 'Subscription', 'Estimated cost'].map(
  (label, i): Column => ({ label, align: i > 0 ? 'right' : 'left' }),
)

function RepositoryTable({
  query,
  view,
  onPage,
  onRows,
}: {
  query: UsageQuery
  view: UsageView
  onPage: (page: number) => void
  onRows: (rows: UsageQuery['rows']) => void
}) {
  const [sp] = useSearchParams()
  /** The same page, scoped to one repository. */
  const scopeTo = (id: string) => {
    const next = new URLSearchParams(sp)
    next.set('repo', id)
    next.delete('page')
    return `/usage?${next.toString()}`
  }
  return (
    <SectionCard
      title="By repository"
      description="Estimated, highest cost first."
      aside={`Subscription: ${QUOTA_NOTE.charAt(0).toLowerCase() + QUOTA_NOTE.slice(1)}.`}
      flush
    >
      <div className="overflow-x-auto">
        <Table
          columns={COLUMNS}
          caption="Usage by repository"
          className="text-sm"
          foot={
            view.byRepository.length > 1 && (
              <>
                <th scope="row" className="px-cell-x py-cell-y text-left text-xs font-medium text-fg-muted">
                  All {plural(view.byRepository.length, 'repository', 'repositories')}
                </th>
                <TotalsCells totals={view.totals} />
              </>
            )
          }
        >
          {view.pageItems.map((r) => (
            <UsageRow key={r.repo.id} row={r} href={scopeTo(r.repo.id)} scoped={query.repo !== null} />
          ))}
        </Table>
      </div>
      <Pagination page={view.page} pageCount={view.pageCount} rows={query.rows} total={view.byRepository.length} onPage={onPage} onRows={onRows} />
    </SectionCard>
  )
}

function UsageRow({ row: r, href, scoped }: { row: RepositoryUsage; href: string; scoped: boolean }) {
  return (
    <Row>
      <Cell>
        {scoped ? (
          <span className="font-medium">{r.repo.fullName}</span>
        ) : (
          <Link to={href} title={`Show usage for ${r.repo.fullName} only`} className="font-medium text-fg hover:underline">
            {r.repo.fullName}
          </Link>
        )}
      </Cell>
      <TotalsCells totals={r.totals} />
    </Row>
  )
}

/** Scans, tokens and the three amounts, right-aligned. */
function TotalsCells({ totals: t }: { totals: UsageTotals }) {
  return (
    <>
      <Cell className="text-right tnum">{t.scans.toLocaleString('en-US')}</Cell>
      <Cell className="text-right text-fg-muted tnum">{formatCompact(t.inputTokens)}</Cell>
      <Cell className="text-right text-fg-muted tnum">{formatCompact(t.outputTokens)}</Cell>
      <Cell className="text-right tnum">
        <CostCell cost={t.byBilling.key_owner} />
      </Cell>
      <Cell className="text-right tnum">
        <CostCell cost={t.byBilling.subscription_quota} title={QUOTA_NOTE} />
      </Cell>
      <Cell className="text-right tnum">
        <CostCell cost={t.cost} strong />
      </Cell>
    </>
  )
}
