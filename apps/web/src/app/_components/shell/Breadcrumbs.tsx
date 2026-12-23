import { Link, useMatches, type Params } from 'react-router'
import type { Db } from '@/data/actions'
import { useDb } from '@/data/store'
import { useAppHref, useFindingHref } from '@/lib/url'

export interface Crumb {
  label: string
  to?: string
}

export interface RouteHandle {
  crumbs: (params: Params, db: Db) => Crumb[]
}

export function useCrumbs(): Crumb[] {
  const db = useDb()
  const match = useMatches().at(-1)
  const handle = match?.handle as RouteHandle | undefined
  return match && handle ? handle.crumbs(match.params, db) : []
}

export function Breadcrumbs() {
  const href = useAppHref()
  const crumbs = useCrumbs()
  const findingHref = useFindingHref()
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-3 text-sm md:flex">
      {crumbs.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-3">
          <span className="text-fg-subtle" aria-hidden>/</span>
          {c.to && i < crumbs.length - 1 ? (
            <Link to={c.to.startsWith('/findings') ? findingHref(c.to) : href(c.to)} className="truncate text-fg-muted hover:text-fg">
              {c.label}
            </Link>
          ) : (
            <span className="truncate font-strong text-fg" aria-current="page">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
