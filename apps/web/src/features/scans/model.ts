/**
 * Scans list state, as on Findings: the URL is the only store for the list.
 * parseQuery reads it once, scansParams writes it back, and everything else is
 * a pure function of the parsed query and the scans as they are now.
 */
import { engineModelLabel, engines, repositoryById } from '@/data/base'
import { SCAN_STATUS } from '@/data/display'
import type { Scan, ScanMethod } from '@/data/types'
import type { Facet, FacetSelection } from '@/components/filters'
import { paginate, parsePage, parseRows, type Rows } from '@/components/table'
import type { ParamPatch } from '@/lib/url'

// ── Time ────────────────────────────────────────────────────────────────────

/** When the scan started, or entered the queue if it has not started. */
export const startedOrQueued = (s: Scan): string => s.startedAt ?? s.queuedAt

/** Seconds a running scan has run, at `now` (epoch ms). */
export const elapsedSec = (s: Scan, now: number): number => (s.startedAt ? Math.max(0, (now - Date.parse(s.startedAt)) / 1000) : 0)

/** How long the scan took, or has taken so far. null while queued. */
export function durationAt(s: Scan, now: number): number | null {
  if (s.durationSec !== null) return s.durationSec
  return SCAN_STATUS[s.status].active && s.startedAt ? elapsedSec(s, now) : null
}

// ── Facets ──────────────────────────────────────────────────────────────────

/** A scan's status as the list groups it: every running phase is Running. */
export type StatusGroup = 'queued' | 'running' | 'completed' | 'failed' | 'budget_exhausted' | 'cancelled'

export function statusGroup(s: Scan): StatusGroup {
  switch (s.status) {
    case 'queued':
      return 'queued'
    case 'preparing':
    case 'discovering':
    case 'analyzing':
    case 'finalizing':
      return 'running'
    default:
      return s.status
  }
}

const STATUS_GROUP_LABEL: Record<StatusGroup, string> = {
  queued: 'Queued',
  running: 'Running',
  completed: 'Scanned',
  failed: 'Failed',
  budget_exhausted: 'Hit budget',
  cancelled: 'Cancelled',
}

const INITIATOR_LABEL: Record<Scan['initiatedBy']['type'], string> = { user: 'A person', schedule: 'Schedule', commit: 'New commit' }

const FACETS = {
  status: {
    label: 'Status',
    options: (Object.keys(STATUS_GROUP_LABEL) as StatusGroup[]).map((g) => ({ value: g, label: STATUS_GROUP_LABEL[g] })),
    valueOf: statusGroup,
  },
  engine: {
    label: 'Engine',
    options: engines.filter((e) => e.installed).map((e) => ({ value: e.id, label: e.name })),
    valueOf: (s) => s.engine,
  },
  initiator: {
    label: 'Initiated by',
    options: (Object.keys(INITIATOR_LABEL) as Scan['initiatedBy']['type'][]).map((t) => ({ value: t, label: INITIATOR_LABEL[t] })),
    valueOf: (s) => s.initiatedBy.type,
  },
} satisfies Record<string, Omit<Facet<string>, 'key'> & { valueOf: (s: Scan) => string }>

export type FacetKey = keyof typeof FACETS
export const FACET_KEYS = Object.keys(FACETS) as FacetKey[]
export const FACET_LIST: Facet<FacetKey>[] = FACET_KEYS.map((key) => ({ key, label: FACETS[key].label, options: FACETS[key].options }))
export type Selection = FacetSelection<FacetKey>

// ── Query (parsed from the URL) ─────────────────────────────────────────────

export const METHODS: readonly ScanMethod[] = ['repository', 'continuous', 'scheduled']
export type MethodView = ScanMethod | 'all'

export type Sort = 'newest' | 'oldest' | 'longest' | 'findings'
export const SORTS: readonly { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'longest', label: 'Longest first' },
  { value: 'findings', label: 'Most findings first' },
]

export interface ScansQuery {
  q: string
  method: MethodView
  sort: Sort
  repo: string | null
  selected: Selection
  page: number
  rows: Rows
}

function perFacet<V>(make: (key: FacetKey) => V): Record<FacetKey, V> {
  return Object.fromEntries(FACET_KEYS.map((key) => [key, make(key)])) as Record<FacetKey, V>
}

export function parseQuery(sp: URLSearchParams): ScansQuery {
  const selected = perFacet((key) => {
    const allowed = new Set<string>(FACETS[key].options.map((o) => o.value))
    return (sp.get(key)?.split(',') ?? []).filter((v) => allowed.has(v))
  })
  const repo = sp.get('repo')
  return {
    q: sp.get('q') ?? '',
    method: METHODS.find((m) => m === sp.get('method')) ?? 'all',
    sort: SORTS.find((s) => s.value === sp.get('sort'))?.value ?? 'newest',
    repo: repo && repositoryById(repo) ? repo : null,
    selected,
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

export const activeFilterCount = (sel: Selection): number => FACET_KEYS.reduce((n, key) => n + sel[key].length, 0)

/** The URL writes the page can make. Each one that changes the result set goes back to page 1. */
export interface ScansParams {
  setSearch: (q: string) => void
  setMethod: (method: MethodView) => void
  setSort: (sort: Sort) => void
  toggleFacet: (key: FacetKey, value: string) => void
  /** Shows all running and queued scans in the current repository scope. */
  showActive: () => void
  /** Clears every facet, keeps the search and the scan type. */
  clearFilters: () => void
  /** Clears every facet, the search and the scan type. */
  clearAll: () => void
  setPage: (page: number) => void
  setRows: (rows: Rows) => void
}

export function scansParams(query: ScansQuery, update: (patch: ParamPatch) => void): ScansParams {
  const noFacets = perFacet<null>(() => null)
  const cleared = { ...noFacets, q: null, method: null, page: null }
  return {
    setSearch: (q) => update({ q, page: null }),
    setMethod: (method) => update({ method: method === 'all' ? null : method, page: null }),
    setSort: (sort) => update({ sort: sort === 'newest' ? null : sort, page: null }),
    toggleFacet: (key, value) => {
      const current = query.selected[key]
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
      update({ [key]: next.join(','), page: null })
    },
    showActive: () => update({ ...cleared, status: 'running,queued' }),
    clearFilters: () => update({ ...noFacets, page: null }),
    clearAll: () => update(cleared),
    setPage: (page) => update({ page: page === 1 ? null : String(page) }),
    setRows: (rows) => update({ rows: rows === 10 ? null : String(rows), page: null }),
  }
}

// ── Filtering and sorting ───────────────────────────────────────────────────

function matchesSearch(s: Scan, q: string): boolean {
  if (!q) return true
  const needle = q.toLowerCase()
  const fields = [
    s.name,
    s.id,
    repositoryById(s.repositoryId)?.fullName ?? '',
    s.branch,
    s.commitSha,
    engineModelLabel(s.engine, s.model),
    s.initiatedBy.label,
    ...(s.scope.kind === 'paths' ? s.scope.paths : []),
  ]
  return fields.some((f) => f.toLowerCase().includes(needle))
}

function matchesFacets(s: Scan, sel: Selection, except?: FacetKey): boolean {
  return FACET_KEYS.every((key) => key === except || sel[key].length === 0 || sel[key].includes(FACETS[key].valueOf(s)))
}

const newest = (a: Scan, b: Scan): number => startedOrQueued(b).localeCompare(startedOrQueued(a))

/** Each sort's order at `now`. A scan with no figure yet (queued, running) goes last. */
const ORDER: Record<Sort, (now: number) => (a: Scan, b: Scan) => number> = {
  newest: () => newest,
  oldest: () => (a, b) => newest(b, a),
  longest: (now) => (a, b) => (durationAt(b, now) ?? -1) - (durationAt(a, now) ?? -1) || newest(a, b),
  findings: () => (a, b) => (b.findingsCount ?? -1) - (a.findingsCount ?? -1) || newest(a, b),
}

export interface ScansView {
  /** Scans in the repository scope, before search, type and filters. */
  scoped: Scan[]
  /** Scope + search + filters, per scan type (and all). */
  methodCounts: Record<MethodView, number>
  /** Scope + search + type + filters, sorted. */
  results: Scan[]
  pageItems: Scan[]
  page: number
  pageCount: number
  /** For each facet option: results it would give with the other facets applied. */
  facetCounts: Record<FacetKey, Record<string, number>>
}

export function viewScans(all: readonly Scan[], query: ScansQuery, now: number): ScansView {
  const scoped = all.filter((s) => !query.repo || s.repositoryId === query.repo)
  const searched = scoped.filter((s) => matchesSearch(s, query.q))
  const filtered = searched.filter((s) => matchesFacets(s, query.selected))
  const inMethod = (s: Scan) => query.method === 'all' || s.method === query.method

  const results = filtered.filter(inMethod).sort(ORDER[query.sort](now))
  const base = searched.filter(inMethod)
  const facetCounts = perFacet((key) => {
    const counts: Record<string, number> = {}
    for (const s of base.filter((s) => matchesFacets(s, query.selected, key))) {
      const v = FACETS[key].valueOf(s)
      counts[v] = (counts[v] ?? 0) + 1
    }
    return counts
  })
  const methodCounts = { all: filtered.length } as Record<MethodView, number>
  for (const m of METHODS) methodCounts[m] = filtered.filter((s) => s.method === m).length

  return { scoped, methodCounts, results, ...paginate(results, query.page, query.rows), facetCounts }
}
