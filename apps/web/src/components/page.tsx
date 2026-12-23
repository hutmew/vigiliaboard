import { useId, type ComponentType, type ReactNode } from 'react'
import { SearchX } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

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
    <Card role="region" aria-labelledby={id} className="min-w-0 gap-0 py-0">
      <CardHeader className="section-heading flex flex-wrap items-center gap-3 border-b py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <CardTitle><h2 id={id}>{title}</h2></CardTitle>
            {meta !== undefined && <span className="text-xs text-muted-foreground tnum">{meta}</span>}
          </div>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {aside && <div className="flex max-w-full flex-wrap items-center gap-2 text-xs text-muted-foreground tnum">{aside}</div>}
      </CardHeader>
      <CardContent className={flush ? 'section-content px-0' : 'section-content py-4'}>{children}</CardContent>
    </Card>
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
  action?: ReactNode
  testId?: string
}) {
  return (
    <Card data-testid={testId} className="items-center gap-2 px-card py-16 text-center">
      <span className="mb-1 inline-flex size-12 items-center justify-center rounded-pill bg-raised text-fg-subtle">
        <Icon className="size-6" />
      </span>
      <h2 className="text-lg font-heading tracking-heading">{title}</h2>
      <p className="max-w-sm text-sm text-fg-muted">{body}</p>
      {action && <div className="mt-2 text-sm">{action}</div>}
    </Card>
  )
}

/** For an id that matches nothing, and for unknown paths. */
export function NotFound({ what }: { what: string }) {
  return <EmptyState icon={SearchX} title="Not found" body={`${what} does not exist in this mock.`} />
}
