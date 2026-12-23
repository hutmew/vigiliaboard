import { useState } from 'react'
import { NavLink } from 'react-router'
import { Power } from 'lucide-react'
import { UserAvatar } from '@/components/UserAvatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { useCurrentUser } from '@/data/profile'
import { useAppHref } from '@/lib/url'
import type { PageItem } from './navigation'

const WORKSPACE = 'Acme workspace'

export function AccountMenu({ settings, close, onLogOut }: { settings: PageItem; close?: () => void; onLogOut: () => void }) {
  const currentUser = useCurrentUser()
  const href = useAppHref()
  const [open, setOpen] = useState(false)

  function select() {
    setOpen(false)
    close?.()
  }

  return (
    <div className="py-2.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<Button variant="ghost" />}
          aria-label={`Account menu for ${currentUser.name}`}
          className="vigiliaboard-account-trigger h-11 w-full justify-start gap-2.5 text-fg"
        >
          <UserAvatar user={currentUser} />
          <span className="truncate" title={currentUser.name}>{currentUser.name}</span>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          className="vigiliaboard-account-panel max-h-(--available-height) w-(--anchor-width) gap-1 overflow-y-auto p-1"
        >
          <PopoverTitle className="flex items-center gap-2 px-2.5 py-2">
            <span className="vigiliaboard-workspace-mark grid size-5 place-items-center rounded-sm text-xs" aria-hidden>
              {WORKSPACE[0]}
            </span>
            <span className="truncate">{WORKSPACE}</span>
          </PopoverTitle>
          <hr className="border-border" />
          <NavLink to={href(settings.to)} onClick={select} className={buttonVariants({ variant: 'ghost', className: 'justify-start' })}>
            <settings.icon />
            {settings.label}
          </NavLink>
          <hr className="border-border" />
          <Button
            variant="ghost"
            className="justify-start"
            onClick={() => {
              select()
              onLogOut()
            }}
          >
            <Power />
            Log out
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  )
}
