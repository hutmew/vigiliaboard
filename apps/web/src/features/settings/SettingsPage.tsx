import { Building2, CircleOff, UserRound } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { Tabs } from '@/components/controls'
import { NotFound, PageHeader } from '@/components/page'
import { builtInEnginesSupported } from '@/data/base'
import { useAppHref } from '@/lib/url'
import { BudgetsSection } from './BudgetsSection'
import { EnginesSection } from './EnginesSection'
import { ExclusionsSection } from './ExclusionsSection'
import { GeneralSection } from './GeneralSection'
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

export const defaultSettingsPath = `/settings/${SECTIONS[0].value}`

export function SettingsPage() {
  const { section = '' } = useParams()
  const navigate = useNavigate()
  const href = useAppHref()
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
        <Tabs label="Settings sections" tabs={SECTIONS} value={section} onChange={(v) => navigate(href(`/settings/${v}`))} />
      </div>
      {current ? <current.View /> : <NotFound what="This settings section" />}
    </div>
  )
}
