import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, FolderGit2, Search } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDismiss } from '@/lib/useDismiss'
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
      <Button
        variant="outline"
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Repository: ${current?.fullName ?? 'none chosen'}`}
        onClick={() => (open ? close() : setOpen(true))}
        className="w-full text-left"
      >
        <FolderGit2 aria-hidden className="size-icon shrink-0 text-fg-muted" />
        <span className={cn('flex-1 truncate', !current && 'text-fg-subtle')}>{current?.fullName ?? 'Choose a repository'}</span>
        {current && <span className="font-mono text-xs text-fg-subtle">{current.defaultBranch}</span>}
        <ChevronDown aria-hidden className="size-icon shrink-0 text-fg-subtle" />
      </Button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-40 mt-1 surface-pop">
          <Label className="relative m-1">
            <Search aria-hidden className="pointer-events-none absolute left-2.5 size-icon text-fg-subtle" />
            <Input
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
              className="pl-8"
            />
          </Label>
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
