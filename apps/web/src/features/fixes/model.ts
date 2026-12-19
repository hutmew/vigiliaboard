/**
 * Fixes list state, and the fix facts both fixes screens read. The URL is the
 * only store for the list: parseQuery reads it once at the boundary,
 * fixesParams writes it back, and the view is a pure function of the query.
 */
import { repositoryById } from '@/data/base'
import { FIX_STATE, SEVERITIES, SEVERITY_LABEL, type Tone } from '@/data/display'
import type { Finding, Fix, FixCheck, FixState, Severity } from '@/data/types'
import type { Facet, FacetSelection } from '@/components/filters'
import { paginate, parsePage, parseRows, type Rows } from '@/components/table'
import { plural } from '@/lib/format'
import type { ParamPatch } from '@/lib/url'

// ── A fix with its findings ─────────────────────────────────────────────────

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Severity, number>

export interface FixItem {
  fix: Fix
  /** The findings it covers, highest severity first. */
  findings: Finding[]
  /** Their severities, highest first, each once. */
  severities: Severity[]
}

export function fixItem(fix: Fix, findingsById: ReadonlyMap<string, Finding>): FixItem {
  const findings = fix.findingIds
    .map((id) => findingsById.get(id))
    .filter((f): f is Finding => f !== undefined)
    .sort((a, b) => SEVERITY_RANK[a.severity.level] - SEVERITY_RANK[b.severity.level])
  return { fix, findings, severities: [...new Set(findings.map((f) => f.severity.level))] }
}

// ── Static verification checks ──────────────────────────────────────────────

export const CHECK_STATUS: Record<FixCheck['status'], { label: string; tone: Tone }> = {
  failed: { label: 'Failed', tone: 'danger' },
  passed: { label: 'Passed', tone: 'success' },
  skipped: { label: 'Skipped', tone: 'neutral' },
}

const CHECK_ORDER = Object.keys(CHECK_STATUS) as FixCheck['status'][]

export const failedChecks = (fix: Fix): FixCheck[] => fix.checks.filter((c) => c.status === 'failed')

/** "1 failed · 2 passed", bad news first. Empty when there are no checks. */
export function checksSummary(fix: Fix): string {
  if (fix.checks.length > 0 && fix.checks.every((c) => c.status === 'passed')) return `All ${plural(fix.checks.length, 'check')} passed`
  return CHECK_ORDER.map((s) => [s, fix.checks.filter((c) => c.status === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${CHECK_STATUS[s].label.toLowerCase()}`)
    .join(' · ')
}

// ── Facets ──────────────────────────────────────────────────────────────────

/** The list order: what waits for a person (review, retry) first, then work under way, then what ended. */
export const FIX_STATE_ORDER: readonly FixState[] = ['proposed', 'failed', 'preparing', 'pr_open', 'pr_merged', 'pr_closed']

const FACETS = {
  status: {
    label: 'Status',
    options: FIX_STATE_ORDER.map((s) => ({ value: s, label: FIX_STATE[s].label })),
    valuesOf: (i) => [i.fix.status],
  },
  severity: {
    label: 'Finding severity',
    options: SEVERITIES.map((s) => ({ value: s, label: SEVERITY_LABEL[s] })),
    valuesOf: (i) => i.severities,
  },
} satisfies Record<string, Omit<Facet<string>, 'key'> & { valuesOf: (i: FixItem) => readonly string[] }>

export type FacetKey = keyof typeof FACETS
const FACET_KEYS = Object.keys(FACETS) as FacetKey[]
export const FACET_LIST: Facet<FacetKey>[] = FACET_KEYS.map((key) => ({ key, label: FACETS[key].label, options: FACETS[key].options }))
export type Selection = FacetSelection<FacetKey>

function perFacet<V>(make: (key: FacetKey) => V): Record<FacetKey, V> {
  return Object.fromEntries(FACET_KEYS.map((key) => [key, make(key)])) as Record<FacetKey, V>
}

// ── Query (parsed from the URL) ─────────────────────────────────────────────

export interface FixesQuery {
  q: string
  repo: string | null
  selected: Selection
  page: number
  rows: Rows
}

export function parseQuery(sp: URLSearchParams): FixesQuery {
  const repo = sp.get('repo')
  return {
    q: sp.get('q') ?? '',
    repo: repo && repositoryById(repo) ? repo : null,
    selected: perFacet((key) => {
      const allowed = new Set<string>(FACETS[key].options.map((o) => o.value))
      return (sp.get(key)?.split(',') ?? []).filter((v) => allowed.has(v))
    }),
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

export const isNarrowed = (query: FixesQuery): boolean => query.q !== '' || FACET_KEYS.some((key) => query.selected[key].length > 0)

/** The URL writes the page makes. Each one that changes the result set goes back to page 1. */
export function fixesParams(query: FixesQuery, update: (patch: ParamPatch) => void) {
  const noFacets = perFacet<null>(() => null)
  return {
    setSearch: (q: string) => update({ q, page: null }),
    toggleFacet: (key: FacetKey, value: string) => {
      const current = query.selected[key]
      update({ [key]: (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]).join(','), page: null })
    },
    clearFilters: () => update({ ...noFacets, page: null }),
    clearAll: () => update({ ...noFacets, q: null, page: null }),
    setPage: (page: number) => update({ page: page === 1 ? null : String(page) }),
    setRows: (rows: Rows) => update({ rows: rows === 10 ? null : String(rows), page: null }),
  }
}

// ── Filtering and order ─────────────────────────────────────────────────────

function matchesSearch({ fix, findings }: FixItem, q: string): boolean {
  if (!q) return true
  const needle = q.toLowerCase()
  return [
    fix.id,
    fix.title,
    fix.summary,
    fix.branch,
    repositoryById(fix.repositoryId)?.fullName ?? '',
    ...fix.files.map((f) => f.path),
    ...findings.flatMap((f) => [f.id, f.title]),
  ].some((s) => s.toLowerCase().includes(needle))
}

function matchesFacets(item: FixItem, sel: Selection, except?: FacetKey): boolean {
  return FACET_KEYS.every((key) => key === except || sel[key].length === 0 || FACETS[key].valuesOf(item).some((v) => sel[key].includes(v)))
}

const STATE_RANK = Object.fromEntries(FIX_STATE_ORDER.map((s, i) => [s, i])) as Record<FixState, number>

const byStatus = (a: FixItem, b: FixItem): number =>
  STATE_RANK[a.fix.status] - STATE_RANK[b.fix.status] || b.fix.updatedAt.localeCompare(a.fix.updatedAt)

export interface FixesView {
  /** Fixes in the repository scope, before search and filters. */
  scoped: FixItem[]
  /** Scope + search + filters, in list order. */
  results: FixItem[]
  pageItems: FixItem[]
  page: number
  pageCount: number
  /** For each facet option: the results it would give with the other facets applied. */
  facetCounts: Record<FacetKey, Record<string, number>>
}

export function viewFixes(fixes: readonly Fix[], findings: readonly Finding[], query: FixesQuery): FixesView {
  const byId = new Map(findings.map((f) => [f.id, f]))
  const scoped = fixes.filter((x) => !query.repo || x.repositoryId === query.repo).map((x) => fixItem(x, byId))
  const searched = scoped.filter((i) => matchesSearch(i, query.q))
  const results = searched.filter((i) => matchesFacets(i, query.selected)).sort(byStatus)
  const facetCounts = perFacet((key) => {
    const counts: Record<string, number> = {}
    for (const i of searched.filter((i) => matchesFacets(i, query.selected, key))) {
      for (const v of FACETS[key].valuesOf(i)) counts[v] = (counts[v] ?? 0) + 1
    }
    return counts
  })
  return { scoped, results, ...paginate(results, query.page, query.rows), facetCounts }
}
