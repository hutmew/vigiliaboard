import { useEffect, useState } from 'react'
import { useBlocker, useOutletContext } from 'react-router'

type Draft = 'profile' | 'budget'

export function useUnsavedSettings(kind: Draft, dirty: boolean) {
  const setDraft = useOutletContext<(draft: Draft | null) => void>()
  useEffect(() => {
    if (!dirty) return
    setDraft(kind)
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', prevent)
    return () => {
      window.removeEventListener('beforeunload', prevent)
      setDraft(null)
    }
  }, [kind, dirty, setDraft])
}

export function useLeaveGuard(onLogOut: () => void) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [leaving, setLeaving] = useState(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !!draft && currentLocation.pathname !== nextLocation.pathname)

  const logOut = () => draft ? setLeaving(true) : onLogOut()
  const confirmation = leaving
    ? { onConfirm: onLogOut, onCancel: () => setLeaving(false) }
    : blocker.state === 'blocked' && { onConfirm: blocker.proceed, onCancel: blocker.reset }

  return { setDraft, draft, logOut, confirmation }
}
