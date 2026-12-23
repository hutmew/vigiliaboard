import type { ComponentType } from 'react'
import { ChartNoAxesColumn, FolderGit2, LayoutDashboard, Radar, Settings, ShieldAlert, Wrench } from 'lucide-react'
import { currentUser } from '@/data/base'
import { DEFAULT_REVIEW, useReviewDefaults } from '@/features/findings/defaults'

export interface PageItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
}

export const SETTINGS: PageItem = { to: '/settings', label: 'Settings', icon: Settings }

export function useWorkspacePages() {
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
