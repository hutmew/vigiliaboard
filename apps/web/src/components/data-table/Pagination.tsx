import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ROWS_OPTIONS, type Rows } from '@/lib/pagination'
import { IconButton } from '@/components/ui'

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
