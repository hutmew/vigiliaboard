import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router'
import { CornerDownLeft, Search, SearchX, X } from 'lucide-react'
import { useFindings } from '@/data/store'
import type { Finding } from '@/data/types'
import { cn } from '@/lib/cn'
import { inScope, useRepoScope } from '@/lib/scope'
import { useAppHref } from '@/lib/url'
import { SeverityBadge } from './badges'

export interface PageItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
}

type Result = ({ kind: 'page' } & PageItem) | { kind: 'finding'; finding: Finding; to: string }

export function NavigationSearch({ pages }: { pages: PageItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const href = useAppHref()
  const navigate = useNavigate()
  const findings = inScope(useFindings(), useRepoScope())
  const needle = query.trim().toLowerCase()
  const results: Result[] = [
    ...pages.filter((p) => p.label.toLowerCase().includes(needle)).map((p) => ({ kind: 'page' as const, ...p })),
    ...findings
      .filter((f) => [f.title, f.id, f.repositoryId, f.ruleId].some((s) => s.toLowerCase().includes(needle)))
      .map((finding) => ({ kind: 'finding' as const, finding, to: '/findings/' + finding.id })),
  ]
  const current = results[active]

  function show() {
    dialog.current?.showModal()
    input.current?.focus()
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (dialog.current?.open) dialog.current.close()
      else if (!document.querySelector('[aria-modal="true"],dialog[open]')) show()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  function select(item: Result) {
    dialog.current?.close()
    navigate(href(item.to))
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="Search pages and findings"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        className="flex size-9 items-center justify-center gap-2 rounded-md text-sm text-fg-subtle hover:text-fg md:h-control md:w-56 md:border md:border-line md:bg-canvas md:pr-2 md:pl-3 md:hover:border-line-strong xl:w-64"
      >
        <Search className="size-4.5 md:size-icon" />
        <span className="hidden flex-1 text-left md:block">Search…</span>
        <kbd className="hidden rounded-sm border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-medium md:block">
          {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}
        </kbd>
      </button>
      <dialog
        aria-label="Search pages and findings"
        ref={dialog}
        onClick={(e) => { if (e.currentTarget === e.target) dialog.current?.close() }}
        onClose={() => {
          setQuery('')
          setActive(0)
        }}
        className="vigiliaboard-search mx-auto rounded-lg border border-line bg-surface text-fg shadow-pop"
      >
        <div className="flex max-h-full flex-col">
          <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
            <Search aria-hidden className="size-5 text-fg-subtle" />
            <input
              ref={input}
              value={query}
              placeholder="Search pages and findings…"
              aria-label="Search pages and findings"
              role="combobox"
              aria-expanded
              aria-autocomplete="list"
              aria-controls="vigiliaboard-results"
              aria-activedescendant={current ? 'search-result-' + active : undefined}
              className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-fg-subtle"
              onChange={(e) => {
                setActive(0)
                setQuery(e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || !results.length) return
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  const step = e.key === 'ArrowDown' ? 1 : -1
                  setActive((i) => (i + step + results.length) % results.length)
                } else if (e.key === 'Enter' && current) select(current)
              }}
            />
            <button type="button" aria-label="Close search" className="grid size-8 place-items-center rounded-sm text-fg-muted hover:bg-hover" onClick={() => dialog.current?.close()}>
              <X className="size-4.5" />
            </button>
          </div>
          <div id="vigiliaboard-results" role="listbox" aria-label="Search results" className="min-h-0 overflow-y-auto overscroll-contain p-2">
            {results.map((item, i) => (
              <div key={item.to} role="presentation">
                {item.kind !== results[i - 1]?.kind && (
                  <div className="label-caps px-3 pt-3 pb-2">{item.kind === 'page' ? 'Pages' : 'Findings'}</div>
                )}
                <div
                  role="option"
                  id={'search-result-' + i}
                  aria-selected={i === active}
                  ref={i === active ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                  className={cn('flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-md', active === i && 'bg-selected')}
                  onPointerMove={() => setActive(i)}
                  onClick={() => select(item)}
                >
                  {item.kind === 'page' ? (
                    <>
                      <item.icon className="size-icon text-fg-muted" />
                      <span className="flex-1">{item.label}</span>
                    </>
                  ) : (
                    <>
                      <SeverityBadge severity={item.finding.severity.level} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{item.finding.title}</div>
                        <div className="mt-1 text-xs text-fg-muted">{item.finding.repositoryId} · {item.finding.id}</div>
                      </div>
                    </>
                  )}
                  {active === i && <CornerDownLeft className="size-icon shrink-0 text-accent-fg" />}
                </div>
              </div>
            ))}
          </div>
          {!results.length && (
            <p role="status" className="flex flex-col items-center gap-3 px-4 pt-5 pb-10 text-fg-muted">
              <SearchX className="size-6" />
              No matching pages or findings
            </p>
          )}
          <footer className="hidden shrink-0 gap-5 border-t border-line px-5 py-3 text-xs text-fg-muted md:flex">
            <span>↑ ↓ Navigate</span><span>↵ Open</span><span>Esc Close</span>
          </footer>
        </div>
      </dialog>
    </>
  )
}
