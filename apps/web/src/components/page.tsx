import { useId, type ComponentType, type ReactNode } from 'react'
import { SearchX } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The page title row: title, an optional note beside it, a line of description, and actions on the right. */
export function PageHeader({
  title,
  aside,
  description,
  actions,
}: {
  title: ReactNode
  /** Small content beside the title, such as "2 fixes to review". */
  aside?: ReactNode
  description?: ReactNode
  /** Buttons on the right (Mark as, Review, Create PR). */
  actions?: ReactNode
}) {
  return (
    <header className="page-heading flex flex-wrap items-center gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-heading tracking-heading">{title}</h1>
          {aside}
        </div>
        {description && <p className="text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/**
 * A section of a page: a card with a title row, drawn like Collapsible's but
 * always open. The row holds the title, a short fact beside it (a count, a
 * badge), a line of description under it, and at the right a note, a link or
 * controls. The body is padded unless `flush` (a table, a diff, a list that
 * pads its own rows).
 */
export function SectionCard({
  title,
  meta,
  description,
  aside,
  flush = false,
  children,
}: {
  title: string
  meta?: ReactNode
  description?: ReactNode
  aside?: ReactNode
  flush?: boolean
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col overflow-hidden surface-card">
      <header className="section-heading flex min-h-head flex-wrap items-center gap-3 border-b border-line px-card py-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 id={id} className="text-lg font-heading tracking-heading">
              {title}
            </h2>
            {meta !== undefined && <span className="text-xs text-fg-subtle tnum">{meta}</span>}
          </div>
          {description && <p className="text-xs text-fg-muted">{description}</p>}
        </div>
        {aside && <div className="flex max-w-full flex-wrap items-center gap-2 text-xs text-fg-subtle tnum">{aside}</div>}
      </header>
      <div className={cn('section-content', !flush && 'p-card')}>{children}</div>
    </section>
  )
}

/** A card that says why a list is empty and what to do about it. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  testId,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  body: ReactNode
  /** Usually a TextButton or TextLink. */
  action?: ReactNode
  testId?: string
}) {
  return (
    <section data-testid={testId} className="flex flex-col items-center gap-2 surface-card px-card py-16 text-center">
      <span className="mb-1 inline-flex size-12 items-center justify-center rounded-pill bg-raised text-fg-subtle">
        <Icon className="size-6" />
      </span>
      <h2 className="text-lg font-heading tracking-heading">{title}</h2>
      <p className="max-w-sm text-sm text-fg-muted">{body}</p>
      {action && <div className="mt-2 text-sm">{action}</div>}
    </section>
  )
}

/** For an id that matches nothing, and for unknown paths. */
export function NotFound({ what }: { what: string }) {
  return <EmptyState icon={SearchX} title="Not found" body={`${what} does not exist in this mock.`} />
}

/** Stand-in for a screen that is not built yet. */
export function NotImplemented({ name }: { name: string }) {
  return <p className="text-sm text-fg-muted">{name} is not implemented yet.</p>
}
