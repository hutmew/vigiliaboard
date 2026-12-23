import { useCallback, useRef, useState } from 'react'
import { Check, SlidersHorizontal, X } from 'lucide-react'
import type { User } from '@/data/types'
import { cn } from '@/lib/utils'
import { CountBadge } from './badges'
import { Avatar, Button, useDismiss } from './ui'

/** One filter group: its options and their labels. */
export interface Facet<K extends string> {
  key: K
  label: string
  options: readonly { value: string; label: string; avatar?: User }[]
}

export function withOwners<K extends string>(facets: readonly Facet<K>[], users: readonly User[]): Facet<K>[] {
  return facets.map((facet) => {
    if (facet.key !== 'owner') return facet
    const options = facet.options.map((option) => {
      const user = users.find((u) => u.id === option.value)
      return user ? { value: user.id, label: user.name, avatar: user } : option
    })
    return { ...facet, options }
  })
}

export type FacetSelection<K extends string> = Record<K, readonly string[]>

interface FiltersProps<K extends string> {
  facets: readonly Facet<K>[]
  selected: FacetSelection<K>
  onToggle: (key: K, value: string) => void
  onClear: () => void
}

export const selectedCount = <K extends string>(facets: readonly Facet<K>[], selected: FacetSelection<K>): number =>
  facets.reduce((n, f) => n + selected[f.key].length, 0)

const COLUMNS = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3'] as const

/** The Filters button and its popover of checkbox groups, with a count per option. */
export function FiltersButton<K extends string>({
  facets,
  selected,
  counts,
  onToggle,
  onClear,
}: FiltersProps<K> & {
  /** For each option: the results it would give with the other filters applied. */
  counts: Record<K, Record<string, number>>
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const done = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const finish = useCallback(() => {
    close()
    trigger.current?.focus()
  }, [close])
  useDismiss(ref, open, close, finish)
  const active = selectedCount(facets, selected)

  function clearAll() {
    done.current?.focus()
    onClear()
  }

  return (
    <div
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close()
      }}
    >
      <Button ref={trigger} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} className={cn(open && 'bg-selected')}>
        <SlidersHorizontal className="size-icon" />
        Filters
        {active > 0 && <CountBadge accent>{active}</CountBadge>}
      </Button>
      {open && (
        <div role="dialog" aria-label="Filters" className="filter-picker absolute top-full right-0 z-40 mt-2 w-max surface-pop">
          <div className={cn('grid gap-x-6 gap-y-4 p-4', COLUMNS[Math.min(facets.length, 3) - 1])}>
            {facets.map((facet) => (
              <fieldset key={facet.key} className="flex min-w-40 flex-col gap-0.5">
                <legend className="mb-1.5 label-caps">{facet.label}</legend>
                {facet.options.map((o) => {
                  const checked = selected[facet.key].includes(o.value)
                  const count = counts[facet.key][o.value] ?? 0
                  return (
                    <label
                      key={o.value}
                      className={cn(
                        'flex h-control cursor-pointer items-center gap-2 rounded-sm px-1.5 text-sm hover:bg-hover',
                        count === 0 && !checked && 'text-fg-subtle',
                      )}
                    >
                      <input type="checkbox" className="peer sr-only" checked={checked} onChange={() => onToggle(facet.key, o.value)} />
                      <span
                        className={cn(
                          'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border peer-focus-visible:outline-2 peer-focus-visible:outline-focus',
                          checked ? 'border-primary bg-primary text-fg-on-accent' : 'border-line-strong',
                        )}
                      >
                        {checked && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      {o.avatar && <Avatar user={o.avatar} />}
                      <span className={cn('flex-1', o.avatar && 'max-w-32 truncate')} title={o.avatar?.name}>{o.label}</span>
                      <span className="text-xs text-fg-subtle tnum">{count}</span>
                    </label>
                  )
                })}
              </fieldset>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5">
            <span className="text-xs text-fg-subtle">Counts reflect the other filters.</span>
            <div className="flex gap-2">
              <Button kind="quiet" onClick={clearAll} disabled={active === 0}>
                Clear all
              </Button>
              <Button ref={done} kind="primary" onClick={finish}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** The active filters as removable chips, and Clear all. Renders nothing when no filter is set. */
export function FilterChips<K extends string>({ facets, selected, onToggle, onClear }: FiltersProps<K>) {
  if (selectedCount(facets, selected) === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {facets.flatMap((facet) =>
        selected[facet.key].map((value) => (
          <button
            key={`${facet.key}:${value}`}
            type="button"
            onClick={() => onToggle(facet.key, value)}
            className="inline-flex items-center gap-1 rounded-pill border border-line-strong bg-raised py-0.5 pr-1.5 pl-2 text-xs hover:bg-selected"
            aria-label={`Remove filter ${facet.label}: ${value}`}
          >
            <span className="text-fg-subtle">{facet.label}:</span>
            <span className="max-w-40 truncate font-medium">{facet.options.find((o) => o.value === value)?.label ?? value}</span>
            <X className="size-3 text-fg-subtle" />
          </button>
        )),
      )}
      <button type="button" onClick={onClear} className="px-1.5 text-xs font-medium text-fg-muted hover:text-fg">
        Clear all
      </button>
    </div>
  )
}
