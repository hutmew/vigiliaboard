import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { User } from '@/data/types'
import { cn } from '@/lib/utils'
import { Avatar, Button, IconButton, type ButtonKind } from './ui'

type Icon = ComponentType<{ className?: string }>

export interface MenuItem {
  label: string
  onSelect: () => void
  icon?: Icon
  avatar?: User
  /** Marks the current choice in a pick-one menu (Mark as). */
  checked?: boolean
  disabled?: boolean
  /** A second line under the label. */
  hint?: string
}

/** An item, a divider, or a small heading over the items that follow. */
export type MenuEntry = MenuItem | { separator: true } | { heading: string }

/**
 * A button that opens a menu of actions ("Mark as", "…"). With `icon` and
 * `iconOnly`, the trigger is an icon button named `label`. Escape or a click
 * outside closes it; arrow keys move between items.
 */
export function DropdownMenu({
  label,
  items,
  kind = 'secondary',
  icon: TriggerIcon,
  iconOnly = false,
  align = 'end',
}: {
  label: string
  items: readonly MenuEntry[]
  kind?: ButtonKind
  icon?: Icon
  iconOnly?: boolean
  /** Which edge of the trigger the menu lines up with. */
  align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointer)
    menuRef.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus()
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open, close])

  useLayoutEffect(() => {
    if (!open) return
    const menu = menuRef.current!
    const anchor = ref.current!
    const fit = () => {
      menu.style.translate = ''
      const rect = menu.getBoundingClientRect()
      const trigger = anchor.getBoundingClientRect()
      const below = window.innerHeight - trigger.bottom - 16
      const above = trigger.top - 16
      const flip = below < menu.scrollHeight && above > below
      menu.style.maxHeight = Math.max(0, flip ? above : below) + 'px'
      const x = Math.max(12 - rect.left, Math.min(0, window.innerWidth - 12 - rect.right))
      const y = flip ? trigger.top - rect.top - menu.offsetHeight - 4 : 0
      menu.style.translate = `${x}px ${y}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close()
      ref.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const enabled = [...(menuRef.current?.querySelectorAll<HTMLElement>('button:enabled') ?? [])]
    const at = enabled.indexOf(document.activeElement as HTMLElement)
    enabled.at((at + (e.key === 'ArrowDown' ? 1 : -1)) % enabled.length)?.focus()
  }

  const trigger = { 'aria-haspopup': 'menu' as const, 'aria-expanded': open, onClick: () => setOpen((o) => !o) }
  const hasChecks = items.some((x) => 'checked' in x && x.checked !== undefined)

  return (
    <div ref={ref} className="relative min-w-0" onKeyDown={onKeyDown}>
      {iconOnly && TriggerIcon ? (
        <IconButton label={label} {...trigger}>
          <TriggerIcon className="size-icon" />
        </IconButton>
      ) : (
        <Button kind={kind} {...trigger} className={cn('max-w-full', open && 'bg-selected')}>
          {TriggerIcon && <TriggerIcon className="size-icon" />}
          <span className="truncate" title={label}>{label}</span>
          <ChevronDown className="size-icon shrink-0 text-fg-subtle" />
        </Button>
      )}
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className={cn('absolute top-full z-40 mt-1 min-w-48 overflow-y-auto surface-pop p-1', align === 'end' ? 'right-0' : 'left-0')}
        >
          {items.map((entry, i) => {
            if ('separator' in entry) return <div key={`sep-${i}`} role="separator" className="my-1 border-t border-line" />
            if ('heading' in entry)
              return (
                <div key={`h-${entry.heading}`} className="px-2 pt-1.5 pb-1 label-caps">
                  {entry.heading}
                </div>
              )
            const ItemIcon = entry.icon
            return (
              <button
                key={entry.avatar?.id ?? entry.label}
                type="button"
                role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
                aria-checked={entry.checked}
                disabled={entry.disabled}
                onClick={() => {
                  close()
                  ref.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus()
                  entry.onSelect()
                }}
                className="flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-fg hover:bg-hover focus:bg-hover focus:outline-none disabled:text-fg-subtle disabled:hover:bg-transparent"
              >
                {hasChecks && <Check className={cn('size-icon shrink-0', entry.avatar ? 'self-center' : 'mt-0.5', entry.checked ? 'text-fg' : 'invisible')} />}
                {ItemIcon && <ItemIcon className="mt-0.5 size-icon shrink-0 text-fg-muted" />}
                {entry.avatar && <Avatar user={entry.avatar} />}
                <span className="flex min-w-0 flex-col self-center">
                  <span className={entry.avatar ? 'max-w-48 truncate' : 'whitespace-nowrap'} title={entry.avatar?.name}>{entry.label}</span>
                  {entry.hint && <span className="text-xs text-fg-subtle">{entry.hint}</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
