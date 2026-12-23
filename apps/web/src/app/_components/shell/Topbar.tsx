import { Menu, Moon, PanelLeft, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { Breadcrumbs } from './Breadcrumbs'
import { SETTINGS, useWorkspacePages } from './navigation'
import { NavigationSearch } from './NavigationSearch'
import { ScopeSwitcher } from './ScopeSwitcher'

export function Topbar({ collapsed, onToggleSidebar, onOpenDrawer }: {
  collapsed: boolean
  onToggleSidebar: () => void
  onOpenDrawer: () => void
}) {
  const { pages } = useWorkspacePages()
  return (
    <header className="sticky top-0 z-30 flex h-topbar shrink-0 items-center gap-2 bg-surface px-page-x edge-topbar md:gap-3">
      <button
        type="button"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        onClick={onToggleSidebar}
        className="-ml-2 hidden size-9 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg lg:flex"
      >
        <PanelLeft className="size-4.5" />
      </button>
      <button
        type="button"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        onClick={onOpenDrawer}
        className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover lg:hidden"
      >
        <Menu className="size-5" />
      </button>
      <span className="hidden h-5 border-l border-line md:block" />
      <ScopeSwitcher />
      <Breadcrumbs />
      <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-3">
        <NavigationSearch pages={[...pages, SETTINGS]} />
        <ThemeToggle />
      </div>
    </header>
  )
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} mode`
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid size-9 place-items-center rounded-md text-fg-muted hover:bg-hover hover:text-fg"
      onClick={() => setTheme(next)}
    >
      {next === 'light' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
    </button>
  )
}
