import { useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'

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
  const panel = useRef<HTMLDivElement>(null)
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent
        aria-modal
        ref={panel}
        initialFocus={panel}
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-4 max-sm:[&_nav]:flex-wrap max-sm:[&_[data-tone]]:whitespace-normal">
          {children}
        </div>
        {footer && <SheetFooter className="flex-row flex-wrap items-center justify-end border-t">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  )
}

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
  const dialog = useRef<HTMLDivElement>(null)
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel() }}>
      <DialogContent
        aria-modal
        ref={dialog}
        initialFocus={dialog}
        role="alertdialog"
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto wrap-break-word"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children && (
          <DialogDescription render={<div />} className="flex min-w-0 flex-col gap-3">
            {children}
          </DialogDescription>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button disabled={confirmDisabled} onClick={onConfirm}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
