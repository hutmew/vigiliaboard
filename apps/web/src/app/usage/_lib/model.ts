/**
 * Usage page state. The URL holds the period, the scan type and engine
 * filters, the chart's grouping and the table's page; everything shown is a
 * pure function of the usage records, the repository scope and that query.
 */
import { engines, repositoryById } from '@/data/base'
import { SCAN_METHOD_LABEL } from '@/data/display'
import { USAGE_DATES, usageRecords } from '@/data/usage'
import { usageBy, usageTotals, type Cost, type UsageDimension, type UsageTotals } from '@/data/metrics'
import type { EngineId, Repository, ScanMethod, UsageRecord } from '@/data/types'
import { chartColor } from '@/components/charts/colors'
import { type StackSeries } from '@/app/usage/_components/StackedBarChart'
import { paginate, parsePage, parseRows, type Rows } from '@/lib/pagination'
import type { ParamPatch } from '@/lib/url'
import { METHODS } from '@/features/scans/model'

// ── Choices ─────────────────────────────────────────────────────────────────

export const PERIODS = [7, 14, 30] as const
export type Period = (typeof PERIODS)[number]
const DEFAULT_PERIOD: Period = 30

/** Engines a scan can run on here. */
export const ENGINE_OPTIONS = engines.filter((e) => e.installed)

/** What the cost chart can stack by. Billing is not one: the page splits it in the totals and the table. */
export const GROUP_BY = ['engine', 'model', 'repository', 'method'] as const satisfies readonly UsageDimension[]
export type GroupBy = (typeof GROUP_BY)[number]
const DEFAULT_GROUP_BY: GroupBy = 'engine'

const pick = <T extends string | number>(options: readonly T[], value: string | null): T | null =>
  options.find((o) => String(o) === value) ?? null

// ── Query (parsed from the URL) ─────────────────────────────────────────────

export interface UsageQuery {
  repo: string | null
  days: Period
  method: ScanMethod | null
  engine: EngineId | null
  by: GroupBy
  page: number
  rows: Rows
}

export function parseQuery(sp: URLSearchParams): UsageQuery {
  const repo = sp.get('repo')
  return {
    repo: repo && repositoryById(repo) ? repo : null,
    days: pick(PERIODS, sp.get('days')) ?? DEFAULT_PERIOD,
    method: pick(METHODS, sp.get('method')),
    engine: pick(
      ENGINE_OPTIONS.map((e) => e.id),
      sp.get('engine'),
    ),
    by: pick(GROUP_BY, sp.get('by')) ?? DEFAULT_GROUP_BY,
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

/** True when a filter narrows the records beyond the default period. */
export const isFiltered = (q: UsageQuery): boolean => q.days !== DEFAULT_PERIOD || q.method !== null || q.engine !== null

export interface UsageParams {
  setDays: (days: Period) => void
  setMethod: (method: ScanMethod | null) => void
  setEngine: (engine: EngineId | null) => void
  /** Back to the last 30 days, every scan type and engine. */
  resetFilters: () => void
  setBy: (by: GroupBy) => void
  setPage: (page: number) => void
  setRows: (rows: Rows) => void
}

/** The inverse of parseQuery: defaults leave the URL, and a filter change goes back to page 1. */
export function usageParams(update: (patch: ParamPatch) => void): UsageParams {
  return {
    setDays: (days) => update({ days: days === DEFAULT_PERIOD ? null : String(days), page: null }),
    setMethod: (method) => update({ method, page: null }),
    setEngine: (engine) => update({ engine, page: null }),
    resetFilters: () => update({ days: null, method: null, engine: null, page: null }),
    setBy: (by) => update({ by: by === DEFAULT_GROUP_BY ? null : by }),
    setPage: (page) => update({ page: page === 1 ? null : String(page) }),
    setRows: (rows) => update({ rows: rows === 10 ? null : String(rows), page: null }),
  }
}

export const periodLabel = (days: Period): string => `Last ${days} days`
export const methodLabel = (m: ScanMethod | null): string => (m ? SCAN_METHOD_LABEL[m] : 'All scan types')
export const engineLabel = (id: EngineId | null): string => (id ? (ENGINE_OPTIONS.find((e) => e.id === id)?.name ?? id) : 'All engines')

// ── View ────────────────────────────────────────────────────────────────────

/**
 * Each group's chart colour, taken from all thirty days of every repository,
 * so a filter or the scope never repaints the series that remain
 * (usageBy numbers colours among the groups it is given).
 */
const COLOR_INDEX: ReadonlyMap<GroupBy, ReadonlyMap<string, number | null>> = new Map(
  GROUP_BY.map((by) => [by, new Map(usageBy(usageRecords, by).map((g) => [g.key, g.colorIndex]))]),
)

/** A day's cost as a chart value: null (Pending) when nothing is final yet, never a false $0. */
const chartValue = (c: Cost): number | null => (c.pending > 0 && c.usd === 0 ? null : c.usd)

export interface RepositoryUsage {
  repo: Repository
  totals: UsageTotals
}

export interface UsageView {
  /** The dates in the period, oldest first. */
  dates: readonly string[]
  /** Records in the scope, the period and the filters. */
  records: UsageRecord[]
  totals: UsageTotals
  series: StackSeries[]
  /** Dates that hold a cost that is not final yet, and how many scans that is. */
  pendingDates: string[]
  pendingScans: number
  /** One row per repository with usage, highest cost first. */
  byRepository: RepositoryUsage[]
  pageItems: RepositoryUsage[]
  page: number
  pageCount: number
}

export function viewUsage(query: UsageQuery): UsageView {
  const dates = USAGE_DATES.slice(-query.days)
  const inDates = new Set(dates)
  const records = usageRecords.filter(
    (r) =>
      inDates.has(r.date) &&
      (!query.repo || r.repositoryId === query.repo) &&
      (!query.method || r.method === query.method) &&
      (!query.engine || r.engine === query.engine),
  )
  const pending = records.filter((r) => r.costUsd === null)

  const series = usageBy(records, query.by, dates).map((g) => ({
    key: g.key,
    label: g.label,
    color: chartColor(COLOR_INDEX.get(query.by)?.get(g.key) ?? null),
    values: g.byDate.map(chartValue),
  }))

  const repoIds = [...new Set(records.map((r) => r.repositoryId))]
  const byRepository = repoIds
    .flatMap((id) => {
      const repo = repositoryById(id)
      return repo ? [{ repo, totals: usageTotals(records.filter((r) => r.repositoryId === id)) }] : []
    })
    .sort((a, b) => b.totals.cost.usd - a.totals.cost.usd || b.totals.cost.pending - a.totals.cost.pending || a.repo.fullName.localeCompare(b.repo.fullName))

  return {
    dates,
    records,
    totals: usageTotals(records),
    series,
    pendingDates: dates.filter((d) => pending.some((r) => r.date === d)),
    pendingScans: pending.reduce((n, r) => n + r.scans, 0),
    byRepository,
    ...paginate(byRepository, query.page, query.rows),
  }
}
