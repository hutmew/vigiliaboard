import type { ReactNode } from 'react'
import { Navigate, createBrowserRouter, type RouteObject } from 'react-router'
import type { Crumb, RouteHandle } from '@/app/_components/shell/Breadcrumbs'
import { AppShell } from '@/app/layout'
import { defaultSettingsPath, SettingsPage } from '@/app/settings/[section]/page'
import { FindingDetailPage } from '@/app/findings/[id]/page'
import { RawObservationPage } from '@/app/findings/[id]/raw/[observationId]/page'
import { FindingsPage } from '@/app/findings/page'
import { FixDetailPage } from '@/app/fixes/[id]/page'
import { FixesPage } from '@/app/fixes/page'
import { OverviewPage } from '@/app/page'
import { RepositoriesPage } from '@/app/repositories/page'
import { ScanDetailPage } from '@/app/scans/[id]/page'
import { ScansPage } from '@/app/scans/page'
import { UsagePage } from '@/app/usage/page'
import { NotFound } from '@/components/page'
import { useAppHref } from '@/lib/url'

const route = (path: string, element: ReactNode, crumbs: RouteHandle['crumbs']): RouteObject => ({
  path,
  element,
  handle: { crumbs } satisfies RouteHandle,
})

/** Redirects and keeps the repository scope. */
function Redirect({ to }: { to: string }) {
  return <Navigate to={useAppHref()(to)} replace />
}

const FINDINGS: Crumb = { label: 'Findings', to: '/findings' }
const NOT_FOUND = 'Not found'

/** "engines" → "Engines", "exclusion-rules" → "Exclusion rules" */
const sectionLabel = (section = ''): string => section.charAt(0).toUpperCase() + section.slice(1).replaceAll('-', ' ')

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      route('/', <OverviewPage />, () => [{ label: 'Overview' }]),
      route('/findings', <FindingsPage />, () => [{ label: 'Findings' }]),
      route('/findings/:id', <FindingDetailPage />, (p, db) => [FINDINGS, { label: db.findings.find((f) => f.id === p.id)?.title ?? NOT_FOUND }]),
      route('/findings/:id/raw/:observationId', <RawObservationPage />, (p, db) => [
        FINDINGS,
        { label: db.findings.find((f) => f.id === p.id)?.title ?? NOT_FOUND, to: `/findings/${p.id}` },
        { label: 'Raw report' },
      ]),
      route('/fixes', <FixesPage />, () => [{ label: 'Fixes' }]),
      route('/fixes/:id', <FixDetailPage />, (p, db) => [{ label: 'Fixes', to: '/fixes' }, { label: db.fixes.find((f) => f.id === p.id)?.title ?? NOT_FOUND }]),
      route('/scans', <ScansPage />, () => [{ label: 'Scans' }]),
      route('/scans/:id', <ScanDetailPage />, (p, db) => [{ label: 'Scans', to: '/scans' }, { label: db.scans.find((s) => s.id === p.id)?.name ?? NOT_FOUND }]),
      route('/repositories', <RepositoriesPage />, () => [{ label: 'Repositories' }]),
      route('/usage', <UsagePage />, () => [{ label: 'Usage' }]),
      { path: '/settings', element: <Redirect to={defaultSettingsPath} /> },
      route('/settings/:section', <SettingsPage />, (p) => [{ label: 'Settings', to: '/settings' }, { label: sectionLabel(p.section) }]),
      route('*', <NotFound what="This page" />, () => [{ label: NOT_FOUND }]),
    ],
  },
])
