import type { KeyboardEvent } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

/** A search box with a magnifier. Grows to fill its row up to a readable width unless `className` sets the width. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  className = 'max-w-md flex-1',
}: {
  value: string
  onChange: (value: string) => void
  /** Accessible name, e.g. "Search findings". */
  label: string
  placeholder?: string
  className?: string
}) {
  return (
    <label className={cn('relative flex items-center', className)}>
      <Search className="pointer-events-none absolute left-2.5 size-icon text-fg-subtle" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-control w-full rounded-md border border-line-strong bg-raised pr-2.5 pl-8 text-sm text-fg placeholder:text-fg-subtle focus:border-focus focus:outline-none"
      />
    </label>
  )
}

export interface Option<V extends string> {
  value: V
  label: string
  count?: number
}

/** One choice of a few, side by side ("Open findings 19 | All 24"). */
export function Segmented<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly Option<V>[]
  value: V
  onChange: (value: V) => void
}) {
  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown'
    if (!forward && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const next = (index + (forward ? 1 : -1) + options.length) % options.length
    e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
    onChange(options[next]!.value)
  }

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex min-h-control max-w-full flex-wrap items-center rounded-md border border-line bg-canvas p-0.5">
      {options.map((o, index) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value ? 0 : -1}
          onKeyDown={(e) => move(e, index)}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex min-h-7 items-center gap-1.5 rounded-sm px-2.5 text-sm',
            value === o.value ? 'bg-surface font-strong text-fg shadow-card' : 'font-medium text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="text-xs text-fg-subtle tnum">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
