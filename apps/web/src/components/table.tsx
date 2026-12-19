import type { ComponentProps, ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from './ui'

// ── Data table ──────────────────────────────────────────────────────────────

export type SortDir = 'asc' | 'desc'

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

// ── Key–value table ─────────────────────────────────────────────────────────

/** Two columns: a label and its value per row (Reachability, Remediation, Validation). */
export function KeyValueTable({ rows, caption }: { rows: readonly { label: string; value: ReactNode }[]; caption?: string }) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      {caption && <caption className="sr-only">{caption}</caption>}
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-t border-line first:border-t-0">
            <th scope="row" className="w-1/3 py-cell-y pr-cell-x align-top font-medium text-fg-muted">
              {r.label}
            </th>
            <td className="py-cell-y align-top text-fg">{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ── Paging ──────────────────────────────────────────────────────────────────

export const ROWS_OPTIONS = [10, 25, 50] as const
export type Rows = (typeof ROWS_OPTIONS)[number]

/** `?rows=` → 10, 25 or 50 (default 10). */
export const parseRows = (value: string | null): Rows => ROWS_OPTIONS.find((r) => r === Number(value)) ?? 10

/** `?page=` → a page number from 1. */
export function parsePage(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : 1
}

/** One page of items. A page past the end shows the last page. */
export function paginate<T>(items: readonly T[], page: number, rows: Rows): { pageItems: T[]; page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(items.length / rows))
  const current = Math.min(page, pageCount)
  return { pageItems: items.slice((current - 1) * rows, current * rows), page: current, pageCount }
}

/** "1–10 of 19", Rows per page, Page 1 of 2, previous and next. Sits at the bottom of a TableCard. */
export function Pagination({
  page,
  pageCount,
  rows,
  total,
  onPage,
  onRows,
}: {
  page: number
  pageCount: number
  rows: Rows
  total: number
  onPage: (page: number) => void
  onRows: (rows: Rows) => void
}) {
  const first = (page - 1) * rows + 1
  const last = Math.min(page * rows, total)
  return (
    <div className="pagination flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-cell-x py-2.5 text-sm text-fg-muted">
      <span className="tnum" data-testid="range">
        {first}–{last} of {total}
      </span>
      <label className="ml-auto flex items-center gap-2">
        Rows per page
        <select
          value={rows}
          onChange={(e) => onRows(ROWS_OPTIONS[e.target.selectedIndex] ?? 10)}
          className="h-control rounded-md border border-line-strong bg-raised px-2 text-sm text-fg"
        >
          {ROWS_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <span className="tnum">
        Page {page} of {pageCount}
      </span>
      <div className="flex gap-1">
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-icon" />
        </IconButton>
        <IconButton label="Next page" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-icon" />
        </IconButton>
      </div>
    </div>
  )
}
