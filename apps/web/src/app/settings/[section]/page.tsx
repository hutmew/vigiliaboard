import { Building2, CircleOff, UserRound } from 'lucide-react'
import { Navigate, NavLink, useParams } from 'react-router'
import { NotFound, PageHeader } from '@/components/page'
import { builtInEnginesSupported } from '@/data/base'
import { cn } from '@/lib/utils'
import { useAppHref } from '@/lib/url'
import { BudgetsSection } from '../_components/budgets/BudgetsSection'
import { EnginesSection } from '../_components/engines/EnginesSection'
import { ExclusionsSection } from '../_components/exclusions/ExclusionsSection'
import { GeneralSection } from '../_components/general/GeneralSection'
import './settings.css'

const SECTIONS = [
  { value: 'general', label: 'General', View: GeneralSection },
  { value: 'exclusions', label: 'Exclusions', View: ExclusionsSection },
  { value: 'budgets', label: 'Budgets', View: BudgetsSection },
  {
    value: 'engines',
    label: 'Engines',
    View: EnginesSection,
    suffix: !builtInEnginesSupported && (
      <span className="inline-flex items-center gap-1 rounded-pill text-xs font-medium text-fg-subtle sm:bg-neutral-soft sm:px-2 sm:py-0.5">
        <CircleOff className="size-3.5" aria-hidden />
        <span className="sr-only sm:not-sr-only">Not supported</span>
      </span>
    ),
  },
] as const

export default function SettingsPage() {
  const { section = '' } = useParams()
  const href = useAppHref()
  if (!section) return <Navigate to={href(`/settings/${SECTIONS[0].value}`)} replace />
  const current = SECTIONS.find((s) => s.value === section)

  return (
    <div className="settings-page flex min-w-0 flex-col gap-section">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <PageHeader title="Settings" />
          {current && (
            <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
              {section === 'general'
                ? <><UserRound aria-hidden className="size-4" /> Personal · This browser only</>
                : <><Building2 aria-hidden className="size-4" /> Acme workspace</>}
            </span>
          )}
        </div>
        <nav aria-label="Settings sections" className="settings-sections flex flex-wrap gap-x-3 border-b border-line sm:gap-x-5">
          {SECTIONS.map((item) => (
            <NavLink
              key={item.value}
              to={href(`/settings/${item.value}`)}
              className={({ isActive }) => cn(
                '-mb-px inline-flex h-control items-center gap-1.5 border-b-2 px-0.5 text-sm',
                isActive ? 'border-primary font-strong text-fg' : 'border-transparent font-medium text-fg-muted hover:text-fg',
              )}
            >
              {item.label}
              {'suffix' in item && item.suffix}
            </NavLink>
          ))}
        </nav>
      </div>
      {current ? <current.View /> : <NotFound what="This settings section" />}
    </div>
  )
}
