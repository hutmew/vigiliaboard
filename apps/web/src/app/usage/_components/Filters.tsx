import { CalendarDays } from 'lucide-react'
import { DropdownMenu, type MenuEntry } from '@/components/menu'
import { Button } from '@/components/ui/button'
import { METHODS } from '@/features/scans/model'
import {
  ENGINE_OPTIONS,
  PERIODS,
  engineLabel,
  isFiltered,
  methodLabel,
  periodLabel,
  type UsageParams,
  type UsageQuery,
} from '../_lib/model'

export function Filters({ query, params }: { query: UsageQuery; params: UsageParams }) {
  const period: MenuEntry[] = PERIODS.map((d) => ({ label: periodLabel(d), checked: d === query.days, onSelect: () => params.setDays(d) }))
  const method: MenuEntry[] = [
    { label: methodLabel(null), checked: query.method === null, onSelect: () => params.setMethod(null) },
    { separator: true },
    ...METHODS.map((m) => ({ label: methodLabel(m), checked: query.method === m, onSelect: () => params.setMethod(m) })),
  ]
  const engine: MenuEntry[] = [
    { label: engineLabel(null), checked: query.engine === null, onSelect: () => params.setEngine(null) },
    { separator: true },
    ...ENGINE_OPTIONS.map((e) => ({ label: e.name, checked: query.engine === e.id, onSelect: () => params.setEngine(e.id) })),
  ]
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Usage filters">
      <DropdownMenu label={periodLabel(query.days)} icon={CalendarDays} items={period} align="start" />
      <DropdownMenu label={methodLabel(query.method)} items={method} align="start" />
      <DropdownMenu label={engineLabel(query.engine)} items={engine} align="start" />
      {isFiltered(query) && (
        <Button variant="ghost" onClick={params.resetFilters}>
          Reset
        </Button>
      )}
    </div>
  )
}
