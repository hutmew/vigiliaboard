import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, FolderGit2, Search } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { inputClass } from '@/components/form'
import { useDismiss } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatAgo } from '@/lib/format'

/**
 * Picks the repository to scan from a searchable list, in the look of the
 * top bar's scope picker. The list scrolls, so it holds any number of
 * repositories. Escape closes the list and leaves the panel open.
 */
export function RepoPicker({ id, value, onChange }: { id: string; value: string | null; onChange: (repositoryId: string) => void }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }, [])
  useDismiss(ref, open, close)

  const current = value ? repositoryById(value) : undefined
  const needle = query.trim().toLowerCase()
  const options = repositories.filter((r) => r.fullName.toLowerCase().includes(needle))
  const pick = (repositoryId: string) => {
    onChange(repositoryId)
    close()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      // The side panel also closes on Escape; this one is the list's.
      e.preventDefault()
      e.stopPropagation()
      close()
      ref.current?.querySelector('button')?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && options[active]) {
      e.preventDefault()
      pick(options[active].id)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Repository: ${current?.fullName ?? 'none chosen'}`}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(inputClass(), 'flex items-center gap-2 text-left')}
      >
        <FolderGit2 aria-hidden className="size-icon shrink-0 text-fg-muted" />
        <span className={cn('flex-1 truncate', !current && 'text-fg-subtle')}>{current?.fullName ?? 'Choose a repository'}</span>
        {current && <span className="font-mono text-xs text-fg-subtle">{current.defaultBranch}</span>}
        <ChevronDown aria-hidden className="size-icon shrink-0 text-fg-subtle" />
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-40 mt-1 surface-pop">
          <label className="flex h-control items-center gap-2 border-b border-line px-2.5">
            <Search aria-hidden className="size-icon shrink-0 text-fg-subtle" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder="Find a repository"
              aria-label="Find a repository"
              role="combobox"
              aria-expanded
              aria-controls={`${id}-options`}
              className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
            />
          </label>
          <ul id={`${id}-options`} role="listbox" aria-label="Repositories" className="max-h-60 overflow-y-auto p-1">
            {options.map((r, i) => (
              <li key={r.id} role="option" aria-selected={r.id === value}>
                <button
                  type="button"
                  tabIndex={-1}
                  ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(r.id)}
                  className={cn('flex h-control w-full items-center gap-2 rounded-sm px-2 text-left text-sm', i === active && 'bg-hover')}
                >
                  <Check aria-hidden className={cn('size-icon shrink-0', r.id === value ? 'text-fg' : 'invisible')} />
                  <span className="flex-1 truncate">{r.fullName}</span>
                  <span className="text-xs text-fg-subtle">{r.lastScannedAt ? `Scanned ${formatAgo(r.lastScannedAt)}` : 'Never scanned'}</span>
                </button>
              </li>
            ))}
            {options.length === 0 && <li className="px-2 py-3 text-sm text-fg-muted">No repository matches “{query.trim()}”.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
