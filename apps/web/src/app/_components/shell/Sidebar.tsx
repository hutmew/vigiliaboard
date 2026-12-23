import { Link, NavLink } from 'react-router'
import { BookMarked, X } from 'lucide-react'
import { repositories } from '@/data/base'
import { isOpen } from '@/data/metrics'
import { useDb } from '@/data/store'
import { cn } from '@/lib/utils'
import { inScope, useRepoScope } from '@/lib/scope'
import { useAppHref } from '@/lib/url'
import { AccountMenu } from './AccountMenu'
import { SETTINGS, useWorkspacePages, type PageItem } from './navigation'
import { usePickScope } from './ScopeSwitcher'
import { Wordmark } from './Wordmark'

export function Sidebar({ close, onLogOut }: { close?: () => void; onLogOut: () => void }) {
  const db = useDb()
  const scope = useRepoScope()
  const pick = usePickScope()
  const href = useAppHref()
  const { pages, findingsTo, queue, owner } = useWorkspacePages()
  const open = db.findings.filter(isOpen)
  const scoped = inScope(queue === 'all' ? db.findings : open, scope)
  const counts: Partial<Record<string, number>> = {
    [findingsTo]: owner ? scoped.filter((f) => (f.state.ownerId ?? 'unassigned') === owner).length : scoped.length,
    '/fixes': inScope(db.fixes, scope).filter((f) => f.status === 'proposed').length,
  }

  const link = ({ to, label, icon: Icon }: PageItem) => (
    <NavLink
      key={to}
      to={href(to)}
      onClick={close}
      end={to === '/'}
      className={({ isActive }) => cn('vigiliaboard-nav-link', isActive ? 'bg-nav-active text-nav-active-fg' : 'text-fg-muted hover:bg-hover hover:text-fg')}
    >
      <Icon className="size-4.5 shrink-0" strokeWidth={1.8} />
      <span className="flex-1">{label}</span>
      {(to === findingsTo || !!counts[to]) && <span className="vigiliaboard-nav-total text-xs tnum">{counts[to]}</span>}
    </NavLink>
  )

  return (
    <div className="flex h-full flex-col text-fg">
      <div className="flex h-topbar shrink-0 items-center justify-between pr-3.5 pl-6">
        <Link to={href('/')} onClick={close}>
          <Wordmark />
        </Link>
        {close && (
          <button type="button" className="grid size-9 place-items-center rounded-md hover:bg-hover" aria-label="Close navigation" onClick={close}>
            <X className="size-5" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5">
        <nav className="mt-5 flex flex-col gap-1" aria-label="Main">
          <h2 className="vigiliaboard-nav-label">Workspace</h2>
          {pages.map(link)}
        </nav>
        <section aria-label="Filter by repository" className="mt-6 flex flex-col gap-0.5 border-t border-line pt-6 pb-7">
          <h2 className="vigiliaboard-nav-label">Repositories</h2>
          {repositories.map((repo) => {
            const selected = scope === repo.id
            const count = open.filter((f) => f.repositoryId === repo.id).length
            return (
              <button
                type="button"
                aria-pressed={selected}
                key={repo.id}
                title={selected ? 'Show all repositories' : repo.fullName}
                className={cn('vigiliaboard-nav-link', selected ? 'bg-selected text-fg' : 'text-fg-muted hover:bg-hover hover:text-fg')}
                onClick={() => {
                  pick(selected ? null : repo.id)
                  close?.()
                }}
              >
                <BookMarked className={cn('size-icon shrink-0', selected ? 'text-primary' : 'text-fg-subtle')} strokeWidth={1.75} />
                <span className="flex-1 truncate text-left text-sm">{repo.name}</span>
                <span className="pr-1 text-xs text-fg-subtle tnum" aria-label={count + ' open findings'}>{count}</span>
              </button>
            )
          })}
        </section>
      </div>
      <div className="shrink-0 px-3.5">
        <AccountMenu settings={SETTINGS} close={close} onLogOut={onLogOut} />
      </div>
    </div>
  )
}
