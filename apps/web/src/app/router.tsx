import type { ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import type { Crumb, RouteHandle } from '@/app/_components/shell/Breadcrumbs'
import { AppShell } from '@/app/layout'
import { NotFound } from '@/components/page'

const route = (path: string, load: () => Promise<{ default: ComponentType }>, crumbs: RouteHandle['crumbs']): RouteObject => ({
  path,
  lazy: { Component: async () => (await load()).default },
  handle: { crumbs } satisfies RouteHandle,
})

const FINDINGS: Crumb = { label: 'Findings', to: '/findings' }
const NOT_FOUND = 'Not found'

/** "engines" → "Engines", "exclusion-rules" → "Exclusion rules" */
const sectionLabel = (section = ''): string => section.charAt(0).toUpperCase() + section.slice(1).replaceAll('-', ' ')

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    hydrateFallbackElement: <div role="status" className="p-6 text-muted-foreground">Loading…</div>,
    children: [
      route('/', () => import('./page'), () => [{ label: 'Overview' }]),
      route('/findings', () => import('./findings/page'), () => [{ label: 'Findings' }]),
      route('/findings/:id', () => import('./findings/[id]/page'), (p, db) => [
        FINDINGS,
        { label: db.findings.find((f) => f.id === p.id)?.title ?? NOT_FOUND },
      ]),
      route('/findings/:id/raw/:observationId', () => import('./findings/[id]/raw/[observationId]/page'), (p, db) => [
        FINDINGS,
        { label: db.findings.find((f) => f.id === p.id)?.title ?? NOT_FOUND, to: `/findings/${p.id}` },
        { label: 'Raw report' },
      ]),
      route('/fixes', () => import('./fixes/page'), () => [{ label: 'Fixes' }]),
      route('/fixes/:id', () => import('./fixes/[id]/page'), (p, db) => [
        { label: 'Fixes', to: '/fixes' },
        { label: db.fixes.find((f) => f.id === p.id)?.title ?? NOT_FOUND },
      ]),
      route('/scans', () => import('./scans/page'), () => [{ label: 'Scans' }]),
      route('/scans/:id', () => import('./scans/[id]/page'), (p, db) => [
        { label: 'Scans', to: '/scans' },
        { label: db.scans.find((s) => s.id === p.id)?.name ?? NOT_FOUND },
      ]),
      route('/repositories', () => import('./repositories/page'), () => [{ label: 'Repositories' }]),
      route('/usage', () => import('./usage/page'), () => [{ label: 'Usage' }]),
      route('/settings/:section?', () => import('./settings/[section]/page'), (p) => [
        { label: 'Settings', to: '/settings' },
        { label: sectionLabel(p.section) },
      ]),
      {
        path: '*',
        element: <NotFound what="This page" />,
        handle: { crumbs: () => [{ label: NOT_FOUND }] } satisfies RouteHandle,
      },
    ],
  },
])
