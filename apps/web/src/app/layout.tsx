import { Card } from '@/components/ui/card'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ConfirmDialog } from '@/components/overlays'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useProfile } from '@/data/profile'
import { NewScanPanel } from '@/features/scans/NewScanPanel'
import { ThemeProvider } from '@/lib/theme'
import { useLeaveGuard } from '@/lib/unsaved'
import { useNewScanPanel } from '@/lib/url'
import { Sidebar } from './_components/shell/Sidebar'
import { Topbar } from './_components/shell/Topbar'
import { Wordmark } from './_components/shell/Wordmark'
import './_components/shell/shell.css'

const LOGGED_OUT = 'vigiliaboard.demo.loggedOut'

function readDemoLogout() {
  try {
    return sessionStorage.getItem(LOGGED_OUT) === 'true'
  } catch {
    return false
  }
}

export function AppShell() {
  const profile = useProfile()
  const [loggedOut, setLoggedOut] = useState(readDemoLogout)

  function changeDemoLogout(next: boolean) {
    setLoggedOut(next)
    try {
      if (next) sessionStorage.setItem(LOGGED_OUT, 'true')
      else sessionStorage.removeItem(LOGGED_OUT)
    } catch {
      // With tab storage blocked the demo session lasts until the next reload.
    }
  }

  return (
    <ThemeProvider>
      {loggedOut ? (
        <main className="grid min-h-dvh place-items-center bg-canvas p-page-x">
          <Card className="w-full max-w-sm items-center gap-6 p-7 text-center">
            <Wordmark />
            <div>
              <h1 className="text-xl font-heading tracking-heading">You’re logged out</h1>
              <p className="mt-1 text-sm text-fg-muted">Acme workspace</p>
              <p className="mt-1 text-sm wrap-anywhere text-fg-subtle">{profile.email}</p>
            </div>
            <Button className="w-full" onClick={() => changeDemoLogout(false)}>
              <span className="truncate">Continue as {profile.name}</span>
            </Button>
          </Card>
        </main>
      ) : <Workspace onLogOut={() => changeDemoLogout(true)} />}
    </ThemeProvider>
  )
}

function Workspace({ onLogOut }: { onLogOut: () => void }) {
  const panel = useNewScanPanel()
  const { setDraft, draft, logOut, confirmation } = useLeaveGuard(onLogOut)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const wide = matchMedia('(min-width: 64rem)')
    const close = () => setDrawerOpen(false)
    wide.addEventListener('change', close)
    return () => wide.removeEventListener('change', close)
  }, [])

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      {!collapsed && (
        <aside className="app-sidebar hidden w-sidebar shrink-0 bg-sidebar edge-sidebar lg:block">
          <div className="sticky top-0 h-dvh"><Sidebar onLogOut={logOut} /></div>
        </aside>
      )}
      {drawerOpen && (
        <Sheet open onOpenChange={setDrawerOpen}>
          <SheetContent
            aria-modal
            side="left"
            showCloseButton={false}
            className="app-sidebar vigiliaboard-drawer bg-sidebar data-[side=left]:w-sidebar max-w-[90vw]"
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar close={() => setDrawerOpen(false)} onLogOut={logOut} />
          </SheetContent>
        </Sheet>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          collapsed={collapsed}
          onToggleSidebar={() => setCollapsed(!collapsed)}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
        <main key={pathname.startsWith('/settings/') ? '/settings' : pathname} className="min-w-0 flex-1 px-page-x py-page-y">
          <Outlet context={setDraft} />
        </main>
      </div>
      {panel?.open && <NewScanPanel onClose={panel.hide} />}
      {draft && confirmation && (
        <ConfirmDialog title={`Discard ${draft} changes?`} confirmLabel="Discard changes" {...confirmation}>
          Your unsaved changes will be lost.
        </ConfirmDialog>
      )}
    </div>
  )
}
