/**
 * Repositories list state. The URL is the only store for the list:
 * parseQuery reads it once, repositoriesParams writes it back, and the rows
 * are a pure function of the repositories, the store's findings and scans,
 * and the parsed query.
 */
import { repositoryById, users } from '@/data/base'
import { SEVERITIES } from '@/data/display'
import { openBySeverity } from '@/data/metrics'
import type { Finding, Repository, Scan, Severity, User } from '@/data/types'
import type { Facet, FacetSelection } from '@/components/filters'
import { paginate, parsePage, parseRows, type Rows, type SortDir } from '@/components/table'
import type { ParamPatch } from '@/lib/url'

// ── Rows ────────────────────────────────────────────────────────────────────

export interface RepoRow {
  repo: Repository
  owner: User | undefined
  open: Record<Severity, number>
  openTotal: number
  /** The newest scan that completed: when the repository was last scanned. */
  lastCompleted: Scan | undefined
  /** The newest scan, when it is not lastCompleted: one running or queued now, or one that ended without completing. */
  latestOther: Scan | undefined
}

/** One row per repository, from the store's findings and scans (newest first). */
export function buildRows(repos: readonly Repository[], findings: readonly Finding[], scans: readonly Scan[], owners: readonly User[] = users): RepoRow[] {
  return repos.map((repo) => {
    const open = openBySeverity(findings.filter((f) => f.repositoryId === repo.id))
    const own = scans.filter((s) => s.repositoryId === repo.id)
    const lastCompleted = own
      .filter((s) => s.status === 'completed' && s.finishedAt)
      .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0]
    const latest = own[0]
    return {
      repo,
      owner: owners.find((u) => u.id === repo.ownerId),
      open,
      openTotal: SEVERITIES.reduce((n, s) => n + open[s], 0),
      lastCompleted,
      latestOther: latest && latest !== lastCompleted ? latest : undefined,
    }
  })
}

// ── Facets ──────────────────────────────────────────────────────────────────

const FACETS = {
  monitoring: {
    label: 'Continuous monitoring',
    options: [
      { value: 'on', label: 'On' },
      { value: 'off', label: 'Off' },
    ],
    valueOf: (r) => (r.repo.prReviews === 'enabled' ? 'on' : 'off'),
  },
  schedule: {
    label: 'Scheduled scans',
    options: [
      { value: 'scheduled', label: 'Scheduled' },
      { value: 'none', label: 'None' },
    ],
    valueOf: (r) => (r.repo.schedule ? 'scheduled' : 'none'),
  },
  owner: {
    label: 'Owner',
    options: [...users.map((u) => ({ value: u.id, label: u.name })), { value: 'none', label: 'Unassigned' }],
    valueOf: (r) => r.repo.ownerId ?? 'none',
  },
} satisfies Record<string, Omit<Facet<string>, 'key'> & { valueOf: (r: RepoRow) => string }>

export type FacetKey = keyof typeof FACETS
const FACET_KEYS = Object.keys(FACETS) as FacetKey[]
export const FACET_LIST: Facet<FacetKey>[] = FACET_KEYS.map((key) => ({ key, label: FACETS[key].label, options: FACETS[key].options }))
export type Selection = FacetSelection<FacetKey>

function perFacet<V>(make: (key: FacetKey) => V): Record<FacetKey, V> {
  return Object.fromEntries(FACET_KEYS.map((key) => [key, make(key)])) as Record<FacetKey, V>
}

export const activeFilterCount = (sel: Selection): number => FACET_KEYS.reduce((n, key) => n + sel[key].length, 0)

// ── Sorting ─────────────────────────────────────────────────────────────────

const scannedAt = (r: RepoRow): number | null => (r.lastCompleted?.finishedAt ? Date.parse(r.lastCompleted.finishedAt) : null)

/** Each sort: its first direction, how it reads in the page description, and an ascending comparison. */
const SORTS = {
  open: {
    first: 'desc',
    describe: { desc: 'open findings, most severe first', asc: 'open findings, fewest first' },
    // Critical counts decide, then High, and so on down; then the total.
    ascending: (a, b) => {
      for (const s of SEVERITIES) if (a.open[s] !== b.open[s]) return a.open[s] - b.open[s]
      return a.openTotal - b.openTotal
    },
  },
  name: {
    first: 'asc',
    describe: { asc: 'name, A to Z', desc: 'name, Z to A' },
    ascending: (a, b) => a.repo.fullName.localeCompare(b.repo.fullName),
  },
  scanned: {
    first: 'desc',
    describe: { desc: 'last scan, most recent first', asc: 'last scan, longest ago first' },
    // Never scanned counts as longest ago.
    ascending: (a, b) => {
      const x = scannedAt(a)
      const y = scannedAt(b)
      if (x === y) return 0
      if (x === null) return -1
      if (y === null) return 1
      return x - y
    },
  },
} satisfies Record<string, { first: SortDir; describe: Record<SortDir, string>; ascending: (a: RepoRow, b: RepoRow) => number }>

export type SortKey = keyof typeof SORTS
const isSortKey = (v: string | null): v is SortKey => v !== null && Object.hasOwn(SORTS, v)
const DEFAULT_SORT: SortKey = 'open'

export const describeSort = (sort: SortKey, dir: SortDir): string => `Sorted by ${SORTS[sort].describe[dir]}.`

// ── Query (parsed from the URL) ─────────────────────────────────────────────

export interface RepositoriesQuery {
  q: string
  /** The top-bar scope; the list shows that repository only. */
  repo: string | null
  selected: Selection
  sort: SortKey
  dir: SortDir
  page: number
  rows: Rows
}

export function parseQuery(sp: URLSearchParams): RepositoriesQuery {
  const sortParam = sp.get('sort')
  const sort = isSortKey(sortParam) ? sortParam : DEFAULT_SORT
  const dirParam = sp.get('dir')
  const repo = sp.get('repo')
  return {
    q: sp.get('q') ?? '',
    repo: repo && repositoryById(repo) ? repo : null,
    selected: perFacet((key) => {
      const allowed = new Set<string>(FACETS[key].options.map((o) => o.value))
      return (sp.get(key)?.split(',') ?? []).filter((v) => allowed.has(v))
    }),
    sort,
    dir: dirParam === 'asc' || dirParam === 'desc' ? dirParam : SORTS[sort].first,
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

export interface RepositoriesParams {
  setSearch: (q: string) => void
  toggleFacet: (key: FacetKey, value: string) => void
  clearFilters: () => void
  clearAll: () => void
  /** The same column again flips the direction; another column starts in its own first direction. */
  sortBy: (key: SortKey) => void
  setPage: (page: number) => void
  setRows: (rows: Rows) => void
}

/** The inverse of parseQuery: defaults leave the URL, and a change to the result set goes back to page 1. */
export function repositoriesParams(query: RepositoriesQuery, update: (patch: ParamPatch) => void): RepositoriesParams {
  const noFacets = perFacet<null>(() => null)
  return {
    setSearch: (q) => update({ q, page: null }),
    toggleFacet: (key, value) => {
      const current = query.selected[key]
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
      update({ [key]: next.join(','), page: null })
    },
    clearFilters: () => update({ ...noFacets, page: null }),
    clearAll: () => update({ ...noFacets, q: null, page: null }),
    sortBy: (key) => {
      const dir: SortDir = key === query.sort ? (query.dir === 'asc' ? 'desc' : 'asc') : SORTS[key].first
      update({ sort: key === DEFAULT_SORT ? null : key, dir: dir === SORTS[key].first ? null : dir, page: null })
    },
    setPage: (page) => update({ page: page === 1 ? null : String(page) }),
    setRows: (rows) => update({ rows: rows === 10 ? null : String(rows), page: null }),
  }
}

// ── Filtering ───────────────────────────────────────────────────────────────

function matchesSearch(r: RepoRow, q: string): boolean {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  return [r.repo.fullName, r.repo.defaultBranch, r.repo.language, r.owner?.name ?? 'Unassigned'].some((s) => s.toLowerCase().includes(needle))
}

const matchesFacets = (r: RepoRow, sel: Selection, except?: FacetKey): boolean =>
  FACET_KEYS.every((key) => key === except || sel[key].length === 0 || sel[key].includes(FACETS[key].valueOf(r)))

export interface RepositoriesView {
  /** Rows in the top-bar scope, before search and filters. */
  scoped: RepoRow[]
  /** Scope + search + filters, sorted. */
  results: RepoRow[]
  pageItems: RepoRow[]
  page: number
  pageCount: number
  /** For each facet option: results it would give with the other facets applied. */
  facetCounts: Record<FacetKey, Record<string, number>>
}

export function viewRepositories(rows: readonly RepoRow[], query: RepositoriesQuery): RepositoriesView {
  const scoped = rows.filter((r) => !query.repo || r.repo.id === query.repo)
  const searched = scoped.filter((r) => matchesSearch(r, query.q))
  const sort = SORTS[query.sort]
  const sign = query.dir === 'asc' ? 1 : -1
  const results = searched
    .filter((r) => matchesFacets(r, query.selected))
    .sort((a, b) => sign * sort.ascending(a, b) || a.repo.fullName.localeCompare(b.repo.fullName))
  const facetCounts = perFacet((key) => {
    const counts: Record<string, number> = {}
    for (const r of searched.filter((r) => matchesFacets(r, query.selected, key))) {
      const v = FACETS[key].valueOf(r)
      counts[v] = (counts[v] ?? 0) + 1
    }
    return counts
  })
  return { scoped, results, ...paginate(results, query.page, query.rows), facetCounts }
}
