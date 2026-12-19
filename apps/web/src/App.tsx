import type { ReactNode } from 'react'
import { Navigate, createBrowserRouter, type RouteObject } from 'react-router'
import { AppShell, type Crumb, type RouteHandle } from '@/components/AppShell'
import { NotFound } from '@/components/page'
import { FindingDetailPage } from '@/features/finding-detail/FindingDetailPage'
import { RawObservationPage } from '@/features/finding-detail/RawObservationPage'
import { FindingsPage } from '@/features/findings/FindingsPage'
import { FixDetailPage } from '@/features/fixes/FixDetailPage'
import { FixesPage } from '@/features/fixes/FixesPage'
import { OverviewPage } from '@/features/overview/OverviewPage'
import { RepositoriesPage } from '@/features/repositories/RepositoriesPage'
import { ScanDetailPage } from '@/features/scans/ScanDetailPage'
import { ScansPage } from '@/features/scans/ScansPage'
import { defaultSettingsPath, SettingsPage } from '@/features/settings/SettingsPage'
import { UsagePage } from '@/features/usage/UsagePage'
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
