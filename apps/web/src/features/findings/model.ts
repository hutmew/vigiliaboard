/**
 * Findings list state. The URL is the only store for the list: parseQuery
 * reads it once at the boundary, findingsParams writes it back, and
 * everything else is a pure function of the parsed query.
 */
import { engines, repositoryById, users } from '@/data/base'
import { DETECTION_LABEL, SEVERITIES, SEVERITY_LABEL, STAGES, STAGE_LABEL, VALIDATION_LABEL } from '@/data/display'
import { isOpen, stageOf } from '@/data/metrics'
import type { Finding, Severity } from '@/data/types'
import type { Facet, FacetSelection } from '@/components/filters'
import { paginate, parsePage, parseRows, type Rows } from '@/components/table'
import type { ParamPatch } from '@/lib/url'

// ── Facets ──────────────────────────────────────────────────────────────────

const engineIds = (f: Finding): string[] => [...new Set(f.observations.map((o) => o.engine))]

/** Each facet's options, and the values a finding carries for it (several for engines). */
const FACETS = {
  severity: {
    label: 'Severity',
    options: SEVERITIES.map((s) => ({ value: s, label: SEVERITY_LABEL[s] })),
    valuesOf: (f) => [f.severity.level],
  },
  status: {
    label: 'Status',
    options: STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] })),
    valuesOf: (f) => [stageOf(f)],
  },
  detection: {
    label: 'Detection',
    options: (['new', 'persisting', 'reopened', 'not_observed', 'unknown'] as const).map((d) => ({ value: d, label: DETECTION_LABEL[d] })),
    valuesOf: (f) => [f.state.detection],
  },
  validation: {
    label: 'Validation',
    options: (['confirmed', 'inconclusive', 'unvalidated'] as const).map((v) => ({ value: v, label: VALIDATION_LABEL[v] })),
    valuesOf: (f) => [f.validation.status],
  },
  owner: {
    label: 'Owner',
    options: [{ value: 'unassigned', label: 'Unassigned' }, ...users.map((u) => ({ value: u.id, label: u.name }))],
    valuesOf: (f) => [f.state.ownerId ?? 'unassigned'],
  },
  engine: {
    label: 'Observed by',
    options: engines.filter((e) => e.installed).map((e) => ({ value: e.id, label: e.name })),
    valuesOf: engineIds,
  },
} satisfies Record<string, Omit<Facet<string>, 'key'> & { valuesOf: (f: Finding) => readonly string[] }>

export type FacetKey = keyof typeof FACETS
export const FACET_KEYS = Object.keys(FACETS) as FacetKey[]
/** The facets as the Filters popover and the chips take them. */
export const FACET_LIST: Facet<FacetKey>[] = FACET_KEYS.map((key) => ({ key, label: FACETS[key].label, options: FACETS[key].options }))
export type Selection = FacetSelection<FacetKey>

// ── Query (parsed from the URL) ─────────────────────────────────────────────

export type View = 'open' | 'all'

export const ORDER_OPTIONS = [
  { value: 'severity', label: 'Severity' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title' },
] as const
type Order = (typeof ORDER_OPTIONS)[number]['value']

export interface FindingsQuery {
  order: Order
  q: string
  view: View
  repo: string | null
  selected: Selection
  page: number
  rows: Rows
}

/** Builds a record with one entry per facet. */
function perFacet<V>(make: (key: FacetKey) => V): Record<FacetKey, V> {
  return Object.fromEntries(FACET_KEYS.map((key) => [key, make(key)])) as Record<FacetKey, V>
}

export function parseQuery(sp: URLSearchParams): FindingsQuery {
  const selected = perFacet((key) => {
    const allowed = new Set<string>(FACETS[key].options.map((o) => o.value))
    return (sp.get(key)?.split(',') ?? []).filter((v) => allowed.has(v))
  })
  const repo = sp.get('repo')
  return {
    order: ORDER_OPTIONS.find((o) => o.value === sp.get('order'))?.value ?? 'severity',
    q: sp.get('q') ?? '',
    view: sp.get('view') === 'all' ? 'all' : 'open',
    repo: repo && repositoryById(repo) ? repo : null,
    selected,
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

export const activeFilterCount = (sel: Selection): number => FACET_KEYS.reduce((n, key) => n + sel[key].length, 0)

/** The URL writes the page can make. Each one that changes the result set goes back to page 1. */
export interface FindingsParams {
  setOrder: (order: Order) => void
  setSearch: (q: string) => void
  setView: (view: View) => void
  toggleFacet: (key: FacetKey, value: string) => void
  /** Clears every facet, keeps the search. */
  clearFilters: () => void
  /** Clears every facet and the search. */
  clearAll: () => void
  setPage: (page: number) => void
  setRows: (rows: Rows) => void
}

/** The inverse of parseQuery: defaults leave the URL. */
export function findingsParams(query: FindingsQuery, update: (patch: ParamPatch) => void): FindingsParams {
  const noFacets = perFacet<null>(() => null)
  return {
    setOrder: (order) => update({ order: order === 'severity' ? null : order, page: null }),
    setSearch: (q) => update({ q, page: null }),
    setView: (view) => update({ view: view === 'open' ? null : view, page: null }),
    toggleFacet: (key, value) => {
      const current = query.selected[key]
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
      update({ [key]: next.join(','), page: null })
    },
    clearFilters: () => update({ ...noFacets, page: null }),
    clearAll: () => update({ ...noFacets, q: null, page: null }),
    setPage: (page) => update({ page: page === 1 ? null : String(page) }),
    setRows: (rows) => update({ rows: rows === 10 ? null : String(rows), page: null }),
  }
}

// ── Filtering ───────────────────────────────────────────────────────────────

function matchesSearch(f: Finding, q: string): boolean {
  if (!q) return true
  const needle = q.toLowerCase()
  const repo = repositoryById(f.repositoryId)?.fullName ?? ''
  return [f.title, f.id, f.ruleId, f.category, repo, ...f.cwe, ...f.locations.map((l) => l.path)].some((s) =>
    s.toLowerCase().includes(needle),
  )
}

function matchesFacets(f: Finding, sel: Selection, except?: FacetKey): boolean {
  return FACET_KEYS.every((key) => {
    if (key === except || sel[key].length === 0) return true
    return FACETS[key].valuesOf(f).some((v) => sel[key].includes(v))
  })
}

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Severity, number>

/** Highest severity first, then most recently seen. */
const byPriority = (a: Finding, b: Finding): number =>
  SEVERITY_RANK[a.severity.level] - SEVERITY_RANK[b.severity.level] || b.lastSeenAt.localeCompare(a.lastSeenAt)

const compare: Record<Order, (a: Finding, b: Finding) => number> = {
  severity: byPriority,
  newest: (a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt),
  oldest: (a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt),
  title: (a, b) => a.title.localeCompare(b.title),
}

export interface FindingsView {
  /** Findings in the repository scope, before view, search and filters. */
  scoped: Finding[]
  /** Scope + search + filters, per view. */
  openCount: number
  allCount: number
  /** Scope + view + search + filters, sorted. */
  results: Finding[]
  /** The current page of results. */
  pageItems: Finding[]
  page: number
  pageCount: number
  /** For each facet option: results it would give with the other facets applied. */
  facetCounts: Record<FacetKey, Record<string, number>>
}

export function viewFindings(all: readonly Finding[], query: FindingsQuery): FindingsView {
  const scoped = all.filter((f) => !query.repo || f.repositoryId === query.repo)
  const searched = scoped.filter((f) => matchesSearch(f, query.q))
  const filtered = searched.filter((f) => matchesFacets(f, query.selected))
  const inView = (f: Finding) => query.view === 'all' || isOpen(f)

  const results = filtered.filter(inView).sort(compare[query.order])
  const base = searched.filter(inView)
  const facetCounts = perFacet((key) => {
    const counts: Record<string, number> = {}
    for (const f of base.filter((f) => matchesFacets(f, query.selected, key))) {
      for (const v of FACETS[key].valuesOf(f)) counts[v] = (counts[v] ?? 0) + 1
    }
    return counts
  })

  return {
    scoped,
    openCount: filtered.filter(isOpen).length,
    allCount: filtered.length,
    results,
    ...paginate(results, query.page, query.rows),
    facetCounts,
  }
}
