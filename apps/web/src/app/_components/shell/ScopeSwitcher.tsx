import { useCallback, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Check, ChevronDown, FolderGit2, Search } from 'lucide-react'
import { repositories } from '@/data/base'
import { isOpen } from '@/data/metrics'
import { useFindings } from '@/data/store'
import { cn } from '@/lib/utils'
import { useRepoScope } from '@/lib/scope'
import { useUpdateParams } from '@/lib/url'
import { useDismiss } from '@/components/ui'

export function usePickScope() {
  const update = useUpdateParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const scope = useRepoScope()

  return (repo: string | null) => {
    if (repo === scope) return
    const list = pathname.match(/^\/(findings|scans|fixes)\//)?.[1]
    if (list && repo) navigate({ pathname: '/' + list, search: '?' + new URLSearchParams({ repo }) })
    else update({ repo, page: null })
  }
}

/** Picks the repository scope (`?repo=`) from a searchable list, with each option's open-finding count. */
export function ScopeSwitcher() {
  const scope = useRepoScope()
  const choose = usePickScope()
  const button = useRef<HTMLButtonElement>(null)
  const all = useFindings()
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

  const current = repositories.find((r) => r.id === scope)
  const openCount = (repoId: string | null) => all.filter((f) => isOpen(f) && (!repoId || f.repositoryId === repoId)).length
  const needle = query.trim().toLowerCase()
  const options = [{ id: null, label: 'All repositories' }, ...repositories.map((r) => ({ id: r.id, label: r.fullName }))].filter((o) =>
    o.label.toLowerCase().includes(needle),
  )
  const pick = (id: string | null) => {
    choose(id)
    close()
    button.current?.focus()
  }

  return (
    <div
      ref={ref}
      className="relative min-w-0 md:shrink-0"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close()
      }}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex h-control max-w-full items-center gap-2 rounded-md px-1 text-sm font-medium text-fg-muted hover:bg-hover hover:text-fg"
      >
        <FolderGit2 className="size-icon shrink-0" />
        <span className="truncate">{current?.fullName ?? 'All repositories'}</span>
        <ChevronDown className="size-3.5 shrink-0 text-fg-subtle" />
      </button>
      {open && (
        <div className="vigiliaboard-scope-options absolute top-full left-0 z-40 mt-2 w-80 surface-pop">
          <label className="flex h-11 items-center gap-2 border-b border-line px-3.5">
            <Search className="size-icon shrink-0 text-fg-subtle" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'Escape') {
                  button.current?.focus()
                } else if (e.key === 'ArrowDown' && options.length) {
                  e.preventDefault()
                  setActive((i) => Math.min(i + 1, options.length - 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((i) => Math.max(i - 1, 0))
                } else if (e.key === 'Enter' && options[active]) {
                  e.preventDefault()
                  pick(options[active].id)
                }
              }}
              placeholder="Find a repository"
              aria-label="Find a repository"
              role="combobox"
              aria-expanded
              aria-controls="scope-options"
              aria-activedescendant={options[active] ? 'scope-' + active : undefined}
              className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
            />
          </label>
          <ul id="scope-options" role="listbox" aria-label="Repository scope" className="max-h-80 overflow-y-auto p-1">
            {options.map((o, i) => {
              const selected = (current?.id ?? null) === o.id
              return (
                <li
                  key={o.label}
                  id={'scope-' + i}
                  role="option"
                  aria-selected={selected}
                  ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                  onPointerMove={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o.id)}
                  className={cn('flex h-10 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm', i === active && 'bg-selected')}
                >
                  <Check className={cn('size-icon', selected ? 'text-accent-fg' : 'invisible')} />
                  <span className="flex-1 truncate">{o.label}</span>
                  <span className="text-xs text-fg-subtle tnum">{openCount(o.id)} open</span>
                </li>
              )
            })}
            {options.length === 0 && <li className="px-2 py-3 text-sm text-fg-muted">No repository matches “{query.trim()}”.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
