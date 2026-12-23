import { Button } from '@/components/ui/button'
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
      <Button
        variant="ghost" size="icon"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        onClick={onToggleSidebar}
        className="-ml-2 hidden size-9 text-muted-foreground lg:flex"
      >
        <PanelLeft className="size-4.5" />
      </Button>
      <Button
        variant="ghost" size="icon"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        onClick={onOpenDrawer}
        className="-ml-2 flex size-10 text-muted-foreground lg:hidden"
      >
        <Menu className="size-5" />
      </Button>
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
    <Button
      variant="ghost" size="icon"
      title={label}
      aria-label={label}
      className="size-9 text-muted-foreground"
      onClick={() => setTheme(next)}
    >
      {next === 'light' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
    </Button>
  )
}
