import { useLayoutEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button, IconButton } from './ui'

function useOverlay() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.focus()
    return () => dialog.close()
  }, [])
  return ref
}

/**
 * A panel that slides over the page from the right (New scan). Escape, the
 * close button or a click on the dimmed page closes it. `footer` holds the
 * actions and stays at the bottom while the body scrolls.
 */
export function SidePanel({
  title,
  description,
  onClose,
  footer,
  children,
}: {
  title: string
  description?: ReactNode
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  const ref = useOverlay()
  const titleId = useId()
  return (
    <dialog
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      ref={ref}
      role="dialog"
      aria-modal
      aria-labelledby={titleId}
      tabIndex={-1}
      className="side-panel fixed inset-y-0 right-0 ml-auto h-dvh max-h-dvh w-panel max-w-full flex-col text-fg open:flex border-l border-line-strong bg-surface shadow-pop outline-none"
    >
      <header className="flex items-start gap-3 border-b border-line px-card py-3">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-heading tracking-heading">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
        </div>
        <IconButton kind="quiet" label="Close" onClick={onClose}>
          <X className="size-icon" />
        </IconButton>
      </header>
      <div className="flex-1 overflow-y-auto p-card">{children}</div>
      {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-card py-3">{footer}</footer>}
    </dialog>
  )
}

/**
 * A centred dialog that asks before a change. Put extra inputs (a close
 * reason, a note) in `children` and keep Confirm disabled until they are valid.
 */
export function ConfirmDialog({
  title,
  confirmLabel,
  onConfirm,
  onCancel,
  confirmDisabled = false,
  children,
}: {
  title: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  confirmDisabled?: boolean
  children?: ReactNode
}) {
  const ref = useOverlay()
  const titleId = useId()
  return (
    <dialog
      onCancel={(e) => { e.preventDefault(); onCancel() }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
      ref={ref}
      role="alertdialog"
      aria-modal
      aria-labelledby={titleId}
      tabIndex={-1}
      className="confirm-dialog fixed inset-0 m-auto w-dialog flex-col overflow-y-auto surface-pop text-fg outline-none open:flex"
    >
      <h2 id={titleId} className="px-card pt-card text-lg font-heading tracking-heading">
        {title}
      </h2>
      {children && <div className="flex flex-col gap-3 px-card pt-2 pb-card text-sm text-fg-muted">{children}</div>}
      <footer className="flex justify-end gap-2 border-t border-line px-card py-3">
        <Button onClick={onCancel}>Cancel</Button>
        <Button kind="primary" disabled={confirmDisabled} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </footer>
    </dialog>
  )
}
