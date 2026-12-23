import type { ComponentProps, ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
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

/**
 * A table with a label-caps header row. Put Rows of Cells in it, inside a
 * TableCard. `foot` is the cells of a totals row under the rows.
 */
export function Table({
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
    <table className={cn('w-full border-collapse text-left', className)}>
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead>
        <tr className="table-head">
          {columns.map((column) => {
            const c: Column = typeof column === 'string' ? { label: column } : column
            const dir = c.sort?.dir ?? null
            return (
              <th
                data-sortable={c.sort ? true : undefined}
                key={c.label}
                scope="col"
                aria-sort={dir === null ? undefined : dir === 'asc' ? 'ascending' : 'descending'}
                className={cn('px-cell-x align-middle whitespace-nowrap label-caps', c.align === 'right' && 'text-right', c.className)}
              >
                {c.srOnly ? <span className="sr-only">{c.label}</span> : c.sort ? <SortButton label={c.label} dir={dir} onSort={c.sort.onSort} /> : c.label}
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody>{children}</tbody>
      {foot && (
        <tfoot>
          <tr className="border-t border-line-strong">{foot}</tr>
        </tfoot>
      )}
    </table>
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

/** A body row: hairline divider and hover. */
export function Row({ className, ...props }: ComponentProps<'tr'>) {
  return <tr className={cn('table-row', className)} {...props} />
}

/** A body cell with the table's padding. */
export function Cell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('px-cell-x py-cell-y align-middle', className)} {...props} />
}

/** The card around a table (and its Pagination). Scrolls sideways when the table is wider than the page. */
export function TableCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="table-frame surface-card overflow-x-auto" aria-label={label}>
      {children}
    </section>
  )
}
