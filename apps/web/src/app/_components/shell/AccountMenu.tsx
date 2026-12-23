import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import { Power } from 'lucide-react'
import { useCurrentUser } from '@/data/profile'
import { cn } from '@/lib/utils'
import { useAppHref } from '@/lib/url'
import type { PageItem } from './navigation'
import { Avatar, useDismiss } from '@/components/ui'

const ACCOUNT_ACTION = cn(
  'flex h-control shrink-0 items-center gap-2.75 rounded-md px-2.5 text-md font-regular text-fg transition-colors',
  'hover:bg-hover focus-visible:bg-hover focus-visible:outline-1 focus-visible:-outline-offset-1',
)

const WORKSPACE = 'Acme workspace'

export function AccountMenu({ settings, close, onLogOut }: { settings: PageItem; close?: () => void; onLogOut: () => void }) {
  const currentUser = useCurrentUser()
  const href = useAppHref()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const collapse = useCallback(() => setExpanded(false), [])
  useDismiss(root, expanded, collapse)

  useEffect(() => {
    const dialog = root.current?.closest('dialog')
    dialog?.addEventListener('close', collapse)
    return () => dialog?.removeEventListener('close', collapse)
  }, [collapse])

  function select() {
    collapse()
    close?.()
  }

  return (
    <div
      ref={root}
      className="relative py-2.5"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) collapse()
      }}
      onKeyDown={(e) => {
        if (!expanded || e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation()
        collapse()
        trigger.current?.focus()
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label={`Account menu for ${currentUser.name}`}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((open) => !open)}
        className="vigiliaboard-account-trigger flex w-full items-center gap-2.5 px-2.5 py-2 text-left text-md font-regular text-fg outline-none transition-colors hover:bg-hover aria-expanded:bg-selected"
      >
        <Avatar user={currentUser} />
        <span className="truncate" title={currentUser.name}>{currentUser.name}</span>
      </button>
      <div
        id={id}
        role="group"
        aria-labelledby={`${id}-workspace`}
        inert={!expanded}
        className="vigiliaboard-account-panel absolute z-10 flex flex-col overflow-y-auto overscroll-contain border border-line-strong bg-overlay shadow-pop"
      >
        <div className="flex shrink-0 items-center gap-2.25 px-2.5 pt-2.5 pb-2.25 text-sm font-medium text-fg-muted">
          <span className="vigiliaboard-workspace-mark grid size-4.5 shrink-0 place-items-center rounded-sm text-label font-strong" aria-hidden>
            {WORKSPACE[0]}
          </span>
          <span id={`${id}-workspace`} className="truncate">{WORKSPACE}</span>
        </div>
        <hr className="mx-1.25 my-0.75 border-line" />
        <NavLink to={href(settings.to)} onClick={select} className={ACCOUNT_ACTION}>
          <settings.icon className="size-icon text-fg-subtle" strokeWidth={1.65} />
          {settings.label}
        </NavLink>
        <hr className="mx-1.25 my-0.75 border-line" />
        <button
          type="button"
          className={ACCOUNT_ACTION}
          onClick={() => {
            select()
            onLogOut()
          }}
        >
          <Power aria-hidden className="size-icon text-fg-subtle" strokeWidth={1.65} />
          Log out
        </button>
      </div>
    </div>
  )
}
