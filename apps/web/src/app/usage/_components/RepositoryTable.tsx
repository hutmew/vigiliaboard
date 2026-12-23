import { Link, useSearchParams } from 'react-router'
import type { Cost, UsageTotals } from '@/data/metrics'
import { SectionCard } from '@/components/page'
import { DataTable, type Column } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { Pagination } from '@/components/data-table/Pagination'
import { cn } from '@/lib/utils'
import { formatCompact, plural } from '@/lib/format'
import type { RepositoryUsage, UsageQuery, UsageView } from '../_lib/model'
import { QUOTA_NOTE, money } from '../_lib/money'

const COLUMNS = ['Repository', 'Scans', 'Input tokens', 'Output tokens', 'API key', 'Subscription', 'Estimated cost'].map(
  (label, i): Column => ({ label, align: i > 0 ? 'right' : 'left' }),
)

export function RepositoryTable({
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
        <DataTable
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
        </DataTable>
      </div>
      <Pagination page={view.page} pageCount={view.pageCount} rows={query.rows} total={view.byRepository.length} onPage={onPage} onRows={onRows} />
    </SectionCard>
  )
}

function UsageRow({ row: r, href, scoped }: { row: RepositoryUsage; href: string; scoped: boolean }) {
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        {scoped ? (
          <span className="font-medium">{r.repo.fullName}</span>
        ) : (
          <Link to={href} title={`Show usage for ${r.repo.fullName} only`} className="font-medium text-fg hover:underline">
            {r.repo.fullName}
          </Link>
        )}
      </TableCell>
      <TotalsCells totals={r.totals} />
    </TableRow>
  )
}

/** Scans, tokens and the three amounts, right-aligned. */
function TotalsCells({ totals: t }: { totals: UsageTotals }) {
  return (
    <>
      <TableCell className="text-right tnum">{t.scans.toLocaleString('en-US')}</TableCell>
      <TableCell className="text-right text-fg-muted tnum">{formatCompact(t.inputTokens)}</TableCell>
      <TableCell className="text-right text-fg-muted tnum">{formatCompact(t.outputTokens)}</TableCell>
      <TableCell className="text-right tnum">
        <CostCell cost={t.byBilling.key_owner} />
      </TableCell>
      <TableCell className="text-right tnum">
        <CostCell cost={t.byBilling.subscription_quota} title={QUOTA_NOTE} />
      </TableCell>
      <TableCell className="text-right tnum">
        <CostCell cost={t.cost} strong />
      </TableCell>
    </>
  )
}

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
