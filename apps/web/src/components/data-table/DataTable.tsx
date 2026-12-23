import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { SortDir } from '@/lib/pagination'

export interface Column {
  label: string
  /** Read by screen readers only (an action column). */
  srOnly?: boolean
  align?: 'left' | 'right'
  className?: string
  /** Makes the header a sort button. `dir` is the order of the column the rows are sorted by, null on the others. */
  sort?: { dir: SortDir | null; onSort: () => void }
}

export function DataTable({
  columns,
  caption,
  foot,
  className,
  children,
}: {
  columns: readonly (string | Column)[]
  caption?: string
  foot?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Table className={cn('text-left [&_td:not(.whitespace-nowrap)]:whitespace-normal', className)}>
      {caption && <caption className="sr-only">{caption}</caption>}
      <TableHeader>
        <TableRow className="bg-muted/60">
          {columns.map((column) => {
            const c: Column = typeof column === 'string' ? { label: column } : column
            const dir = c.sort?.dir ?? null
            return (
              <TableHead
                data-sortable={c.sort ? true : undefined}
                key={c.label}
                scope="col"
                aria-sort={dir === null ? undefined : dir === 'asc' ? 'ascending' : 'descending'}
                className={cn('text-xs text-muted-foreground', c.align === 'right' && 'text-right', c.className)}
              >
                {c.srOnly ? <span className="sr-only">{c.label}</span> : c.sort ? <SortButton label={c.label} dir={dir} onSort={c.sort.onSort} /> : c.label}
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
      {foot && (
        <TableFooter>
          <TableRow>{foot}</TableRow>
        </TableFooter>
      )}
    </Table>
  )
}

/** A header label that sorts by its column, with an arrow for the current order. */
function SortButton({ label, dir, onSort }: { label: string; dir: SortDir | null; onSort: () => void }) {
  const Icon = dir === null ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      onClick={onSort}
      className={cn('group -mx-1 inline-flex h-control items-center gap-1 rounded-sm px-1 hover:text-fg', dir !== null && 'text-fg-muted')}
    >
      {label}
      <Icon className={cn('size-3', dir === null && 'opacity-50 group-hover:opacity-100 group-focus-visible:opacity-100')} />
    </button>
  )
}

/** The card around a table (and its Pagination). Scrolls sideways when the table is wider than the page. */
export function TableCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card role="region" aria-label={label} className="table-frame min-w-0 gap-0 py-0">
      {children}
    </Card>
  )
}
