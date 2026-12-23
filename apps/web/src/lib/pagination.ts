export type SortDir = 'asc' | 'desc'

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
