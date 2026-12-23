import { paginate, parsePage, parseRows, type Rows } from '@/lib/pagination'
import type { ExclusionKind, ExclusionRule } from '@/data/settings'
import { appliesIn, excludedIn } from './rules'

type KindFilter = 'all' | ExclusionKind
type Sort = 'newest' | 'excluded'

export const SORT_LABEL: Record<Sort, string> = { newest: 'Newest', excluded: 'Most excluded' }

interface Query {
  q: string
  kind: KindFilter
  sort: Sort
  page: number
  rows: Rows
}

function parseQuery(sp: URLSearchParams): Query {
  const kind = sp.get('type')
  return {
    q: sp.get('q') ?? '',
    kind: kind === 'path' || kind === 'rule' ? kind : 'all',
    sort: sp.get('sort') === 'excluded' ? 'excluded' : 'newest',
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

const matches = (r: ExclusionRule, q: string): boolean => {
  const needle = q.trim().toLowerCase()
  return !needle || r.pattern.toLowerCase().includes(needle) || r.reason.toLowerCase().includes(needle)
}

/** Newest first; or most excluded first, with rules no scan has applied yet last. */
function sortRules(rules: readonly ExclusionRule[], sort: Sort, scope: string | null): ExclusionRule[] {
  const newest = (a: ExclusionRule, b: ExclusionRule) => b.addedAt.localeCompare(a.addedAt)
  if (sort === 'newest') return [...rules].sort(newest)
  return [...rules].sort((a, b) => (excludedIn(b, scope) ?? -1) - (excludedIn(a, scope) ?? -1) || newest(a, b))
}

/** Files or candidates the rules removed under the scope, by kind. */
function totals(rules: readonly ExclusionRule[], scope: string | null): Record<ExclusionKind, number> {
  const sum = (kind: ExclusionKind) => rules.filter((r) => r.kind === kind).reduce((n, r) => n + (excludedIn(r, scope) ?? 0), 0)
  return { path: sum('path'), rule: sum('rule') }
}

export function queryRules(rules: readonly ExclusionRule[], scope: string | null, sp: URLSearchParams) {
  const query = parseQuery(sp)
  const scoped = rules.filter((r) => appliesIn(r, scope))
  const searched = scoped.filter((r) => matches(r, query.q))
  const results = sortRules(
    searched.filter((r) => query.kind === 'all' || r.kind === query.kind),
    query.sort,
    scope,
  )
  const view = paginate(results, query.page, query.rows)
  const sum = totals(scoped, scope)
  return { query, scoped, searched, results, view, sum }
}
