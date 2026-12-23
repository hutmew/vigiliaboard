import type { ComponentType } from 'react'
import { ChevronDown } from 'lucide-react'
import type { User } from '@/data/types'
import { UserAvatar } from '@/components/UserAvatar'
import { Button } from './ui/button'
import {
  DropdownMenu as Menu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'

type Icon = ComponentType<{ className?: string }>

export interface MenuItem {
  label: string
  onSelect: () => void
  icon?: Icon
  avatar?: User
  checked?: boolean
  disabled?: boolean
  hint?: string
}

export type MenuEntry = MenuItem | { separator: true } | { heading: string }

// A heading starts an independent choice, e.g. the metric after the date range.
function groups(items: readonly MenuEntry[]) {
  type Section = { heading?: string; entries: (MenuItem | { separator: true })[] }
  const sections: Section[] = []
  let current: Section | undefined
  for (const item of items) {
    if (!current || 'heading' in item) {
      current = { heading: 'heading' in item ? item.heading : undefined, entries: [] }
      sections.push(current)
    }
    if (!('heading' in item)) current.entries.push(item)
  }
  return sections
}

export function DropdownMenu({
  label,
  items,
  icon: TriggerIcon,
  align = 'end',
}: {
  label: string
  items: readonly MenuEntry[]
  icon?: Icon
  align?: 'start' | 'end'
}) {
  return (
    <Menu modal={false}>
      <DropdownMenuTrigger render={<Button variant="outline" className="min-w-0 max-w-full shrink" />}>
        {TriggerIcon && <TriggerIcon className="size-icon" />}
        <span className="truncate" title={label}>{label}</span>
        <ChevronDown className="size-icon text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className="w-max min-w-48 max-w-(--available-width)"
        onFocus={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.querySelector<HTMLElement>('[role^="menuitem"]:not([data-disabled])')?.focus()
          }
        }}
      >
        {groups(items).map(({ heading, entries }) => (
          <DropdownMenuRadioGroup key={heading ?? label} value={entries.findIndex((entry) => 'checked' in entry && entry.checked)}>
            {heading && <DropdownMenuLabel>{heading}</DropdownMenuLabel>}
            {entries.map((entry, i) => {
              if ('separator' in entry) return <DropdownMenuSeparator key={i} />
              const ItemIcon = entry.icon
              const content = (
                <>
                  {ItemIcon && <ItemIcon className="text-muted-foreground" />}
                  {entry.avatar && <UserAvatar user={entry.avatar} />}
                  <span className="flex min-w-0 flex-col">
                    <span className="max-w-48 truncate" title={entry.avatar?.name}>{entry.label}</span>
                    {entry.hint && <span className="text-xs text-muted-foreground">{entry.hint}</span>}
                  </span>
                </>
              )
              const key = entry.avatar?.id ?? entry.label
              return entry.checked === undefined ? (
                <DropdownMenuItem key={key} disabled={entry.disabled} onClick={entry.onSelect}>{content}</DropdownMenuItem>
              ) : (
                <DropdownMenuRadioItem key={key} value={i} disabled={entry.disabled} closeOnClick onClick={entry.onSelect}>
                  {content}
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        ))}
      </DropdownMenuContent>
    </Menu>
  )
}
