import { Input } from '@/components/ui/input'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CornerDownLeft, Search, SearchX, X } from 'lucide-react'
import { useFindings } from '@/data/store'
import type { Finding } from '@/data/types'
import { cn } from '@/lib/utils'
import { inScope, useRepoScope } from '@/lib/scope'
import { useAppHref } from '@/lib/url'
import { SeverityBadge } from '@/components/badges'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { PageItem } from './navigation'

type Result = ({ kind: 'page' } & PageItem) | { kind: 'finding'; finding: Finding; to: string }

export function NavigationSearch({ pages }: { pages: PageItem[] }) {
  const [open, setOpen] = useState(false)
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (open) setOpen(false)
      else if (!document.querySelector('[aria-modal="true"]')) setOpen(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  function select(item: Result) {
    setOpen(false)
    navigate(href(item.to))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(shown) => {
        if (!shown) {
          setQuery('')
          setActive(0)
        }
      }}
    >
      <DialogTrigger
        aria-label="Search pages and findings"
        aria-keyshortcuts="Meta+K Control+K"
        className="flex size-9 items-center justify-center gap-2 rounded-md text-sm text-fg-subtle hover:text-fg md:h-control md:w-56 md:border md:border-line md:bg-canvas md:pr-2 md:pl-3 md:hover:border-line-strong xl:w-64"
      >
        <Search className="size-4.5 md:size-icon" />
        <span className="hidden flex-1 text-left md:block">Search…</span>
        <kbd className="hidden rounded-sm border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-medium md:block">
          {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}
        </kbd>
      </DialogTrigger>
      <DialogContent
        aria-modal
        initialFocus={input}
        showCloseButton={false}
        className="top-[3dvh] flex max-h-[90dvh] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-xl md:top-[13dvh] md:max-h-[74dvh]"
      >
        <DialogTitle className="sr-only">Search pages and findings</DialogTitle>
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
          <Search aria-hidden className="size-5 text-fg-subtle" />
          <Input
            ref={input}
            value={query}
            placeholder="Search pages and findings…"
            aria-label="Search pages and findings"
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls="vigiliaboard-results"
            aria-activedescendant={current ? 'search-result-' + active : undefined}
            className="flex-1 truncate"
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
          <DialogClose aria-label="Close search" render={<Button variant="ghost" size="icon" />}>
            <X className="size-4.5" />
          </DialogClose>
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
      </DialogContent>
    </Dialog>
  )
}
