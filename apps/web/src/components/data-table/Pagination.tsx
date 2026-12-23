import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ROWS_OPTIONS, type Rows } from '@/lib/pagination'
import { Button } from '@/components/ui/button'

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
      <Label className="ml-auto">
        Rows per page
        <NativeSelect
          value={rows}
          onChange={(e) => onRows(ROWS_OPTIONS[e.target.selectedIndex] ?? 10)}
        >
          {ROWS_OPTIONS.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {r}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Label>
      <span className="tnum">
        Page {page} of {pageCount}
      </span>
      <div className="flex gap-1">
        <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-icon" />
        </Button>
        <Button variant="outline" size="icon" aria-label="Next page" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-icon" />
        </Button>
      </div>
    </div>
  )
}
