import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useMatches, useLocation, type Params } from 'react-router'
import {
  BookMarked, ChartNoAxesColumn, FolderGit2, LayoutDashboard, Menu, Moon, PanelLeft, Radar,
  Settings, ShieldAlert, Sun, Wrench, X,
} from 'lucide-react'
import type { Db } from '@/data/actions'
import { currentUser, repositories } from '@/data/base'
import { isOpen } from '@/data/metrics'
import { useProfile } from '@/data/profile'
import { useDb } from '@/data/store'
import { DEFAULT_REVIEW, useReviewDefaults } from '@/features/findings/defaults'
import { NewScanPanel } from '@/features/scans/NewScanPanel'
import { cn } from '@/lib/cn'
import { inScope, useRepoScope } from '@/lib/scope'
import { ThemeProvider, useTheme } from '@/lib/theme'
import { useLeaveGuard } from '@/lib/unsaved'
import { useFindingHref, useAppHref, useNewScanPanel } from '@/lib/url'
import { AccountMenu } from './AccountMenu'
import { NavigationSearch, type PageItem } from './NavigationSearch'
import { ConfirmDialog } from './overlays'
import { ScopeSwitcher, usePickScope } from './ScopeSwitcher'
import { Button } from './ui'
import './shell.css'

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

const SETTINGS: PageItem = { to: '/settings', label: 'Settings', icon: Settings }
const LOGGED_OUT = 'vigiliaboard.demo.loggedOut'

function useWorkspacePages() {
  const { queue, order, rows } = useReviewDefaults()
  const owner = queue === 'mine' ? currentUser.id : queue === 'unassigned' ? 'unassigned' : null
  const params = new URLSearchParams()
  if (queue === 'all') params.set('view', 'all')
  if (owner) params.set('owner', owner)
  if (order !== DEFAULT_REVIEW.order) params.set('order', order)
  if (rows !== DEFAULT_REVIEW.rows) params.set('rows', String(rows))
  const findingsTo = params.size ? '/findings?' + params : '/findings'
  const pages: PageItem[] = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: findingsTo, label: 'Findings', icon: ShieldAlert },
    { to: '/fixes', label: 'Fixes', icon: Wrench },
    { to: '/scans', label: 'Scans', icon: Radar },
    { to: '/repositories', label: 'Repositories', icon: FolderGit2 },
    { to: '/usage', label: 'Usage', icon: ChartNoAxesColumn },
  ]
  return { pages, findingsTo, queue, owner }
}

function readDemoLogout() {
  try {
    return sessionStorage.getItem(LOGGED_OUT) === 'true'
  } catch {
    return false
  }
}

export function AppShell() {
  const profile = useProfile()
  const [loggedOut, setLoggedOut] = useState(readDemoLogout)

  function changeDemoLogout(next: boolean) {
    setLoggedOut(next)
    try {
      if (next) sessionStorage.setItem(LOGGED_OUT, 'true')
      else sessionStorage.removeItem(LOGGED_OUT)
    } catch {
      // With tab storage blocked the demo session lasts until the next reload.
    }
  }

  return (
    <ThemeProvider>
      {loggedOut ? (
        <main className="grid min-h-dvh place-items-center bg-canvas p-page-x">
          <div className="surface-card flex w-full max-w-sm flex-col items-center gap-6 p-7 text-center">
            <Wordmark />
            <div>
              <h1 className="text-xl font-heading tracking-heading">You’re logged out</h1>
              <p className="mt-1 text-sm text-fg-muted">Acme workspace</p>
              <p className="mt-1 text-sm wrap-anywhere text-fg-subtle">{profile.email}</p>
            </div>
            <Button kind="primary" className="w-full" onClick={() => changeDemoLogout(false)}>
              <span className="truncate">Continue as {profile.name}</span>
            </Button>
          </div>
        </main>
      ) : <Workspace onLogOut={() => changeDemoLogout(true)} />}
    </ThemeProvider>
  )
}

function Workspace({ onLogOut }: { onLogOut: () => void }) {
  const panel = useNewScanPanel()
  const { setDraft, draft, logOut, confirmation } = useLeaveGuard(onLogOut)
  const { pages } = useWorkspacePages()
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const drawer = useRef<HTMLDialogElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const wide = matchMedia('(min-width: 64rem)')
    const close = () => drawer.current?.close()
    wide.addEventListener('change', close)
    return () => wide.removeEventListener('change', close)
  }, [])

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      {!collapsed && (
        <aside className="app-sidebar hidden w-sidebar shrink-0 bg-sidebar edge-sidebar lg:block">
          <div className="sticky top-0 h-dvh"><Sidebar onLogOut={logOut} /></div>
        </aside>
      )}
      <dialog
        ref={drawer}
        aria-label="Navigation"
        className="app-sidebar vigiliaboard-drawer h-dvh max-h-dvh w-sidebar bg-sidebar text-fg"
        onClick={(e) => { if (e.target === e.currentTarget) drawer.current?.close() }}
      >
        <Sidebar close={() => drawer.current?.close()} onLogOut={logOut} />
      </dialog>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-topbar shrink-0 items-center gap-2 bg-surface px-page-x edge-topbar md:gap-3">
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
            className="-ml-2 hidden size-9 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg lg:flex"
          >
            <PanelLeft className="size-4.5" />
          </button>
          <button
            type="button"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            onClick={() => drawer.current?.showModal()}
            className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <span className="hidden h-5 border-l border-line md:block" />
          <ScopeSwitcher />
          <Breadcrumbs />
          <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-3">
            <NavigationSearch pages={[...pages, SETTINGS]} />
            <ThemeToggle />
          </div>
        </header>
        <main key={pathname.startsWith('/settings/') ? '/settings' : pathname} className="min-w-0 flex-1 px-page-x py-page-y">
          <Outlet context={setDraft} />
        </main>
      </div>
      {panel?.open && <NewScanPanel onClose={panel.hide} />}
      {draft && confirmation && (
        <ConfirmDialog title={`Discard ${draft} changes?`} confirmLabel="Discard changes" {...confirmation}>
          Your unsaved changes will be lost.
        </ConfirmDialog>
      )}
    </div>
  )
}

function Wordmark() {
  return (
    <span className="brand-wordmark flex items-center gap-2.5 whitespace-nowrap">
      <img src="/vigiliaboard.svg" alt="" width="32" height="32" />
      Vigilia Board
    </span>
  )
}

function Sidebar({ close, onLogOut }: { close?: () => void; onLogOut: () => void }) {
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
                <BookMarked className={cn('size-icon shrink-0', selected ? 'text-accent' : 'text-fg-subtle')} strokeWidth={1.75} />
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

function Breadcrumbs() {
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

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} mode`
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid size-9 place-items-center rounded-md text-fg-muted hover:bg-hover hover:text-fg"
      onClick={() => setTheme(next)}
    >
      {next === 'light' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
    </button>
  )
}
