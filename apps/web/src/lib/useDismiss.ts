import { useEffect, type RefObject } from 'react'

/** Only an Escape from inside the popover should return focus to its trigger. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void, onEscapeInside = onClose) {
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (ref.current?.contains(e.target as Node)) onEscapeInside()
      else onClose()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, open, onClose, onEscapeInside])
}
