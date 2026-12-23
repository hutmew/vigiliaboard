import { Fragment, useEffect, type ComponentProps, type RefObject } from 'react'
import { Link } from 'react-router'
import type { User } from '@/data/types'
import { cn } from '@/lib/utils'

// ── Buttons ─────────────────────────────────────────────────────────────────

export type ButtonKind = 'primary' | 'secondary' | 'quiet'

const BUTTON_KIND: Record<ButtonKind, string> = {
  primary: 'bg-primary text-fg-on-accent hover:bg-accent-hover font-strong disabled:opacity-40 disabled:hover:bg-primary',
  secondary: 'bg-raised text-fg border border-line-strong hover:bg-selected font-medium disabled:opacity-40 disabled:hover:bg-raised',
  quiet: 'text-fg-muted hover:bg-hover hover:text-fg font-medium disabled:opacity-40 disabled:hover:bg-transparent',
}

const buttonClass = (kind: ButtonKind, className?: string) =>
  cn(
    'ui-button inline-flex h-control shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap transition-colors',
    BUTTON_KIND[kind],
    className,
  )

export function Button({ kind = 'secondary', className, ...props }: ComponentProps<'button'> & { kind?: ButtonKind }) {
  return <button type="button" className={buttonClass(kind, className)} {...props} />
}

export function ButtonLink({ kind = 'secondary', className, ...props }: ComponentProps<typeof Link> & { kind?: ButtonKind }) {
  return <Link className={buttonClass(kind, className)} {...props} />
}

const ICON_BUTTON = {
  /** Bordered, control height: pagination, toolbars. */
  secondary:
    'size-control border border-line-strong bg-raised text-fg-muted hover:bg-selected hover:text-fg disabled:opacity-40 disabled:hover:bg-raised',
  /** No border: the top bar, panel headers. */
  quiet: 'size-7 text-fg-muted hover:bg-hover hover:text-fg',
} as const

/** A square button holding one icon. `label` is its accessible name. */
export function IconButton({
  label,
  kind = 'secondary',
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'aria-label'> & { label: string; kind?: keyof typeof ICON_BUTTON }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn('inline-flex items-center justify-center rounded-md', ICON_BUTTON[kind], className)}
      {...props}
    />
  )
}

const TEXT_ACTION = 'font-medium text-accent-fg hover:underline'

/** An action that reads as a link: "View all findings", "Clear search and filters". */
export function TextButton({ className, ...props }: ComponentProps<'button'>) {
  return <button type="button" className={cn(TEXT_ACTION, className)} {...props} />
}

/** An in-app link in the accent colour. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn(TEXT_ACTION, className)} {...props} />
}

// ── Text ────────────────────────────────────────────────────────────────────

/** A file path or URL that may wrap after a slash but never inside a name. */
export function PathText({ path }: { path: string }) {
  const parts = path.split('/')
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && (
        <>
          /<wbr />
        </>
      )}
    </Fragment>
  ))
}

// ── People ──────────────────────────────────────────────────────────────────

export function Avatar({ user }: { user: User }) {
  return (
    <span aria-hidden data-avatar={user.id} title={user.name} className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-label font-strong">
      {user.photo ? <img src={user.photo} alt="" className="size-full rounded-full object-cover" /> : user.initials}
    </span>
  )
}

// ── Popovers ───────────────────────────────────────────────────────────────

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
