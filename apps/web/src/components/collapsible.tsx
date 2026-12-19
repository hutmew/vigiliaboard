import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

/** A card whose body opens and closes from its title row (Technical analysis, Raw finding data, Source evidence). */
export function Collapsible({
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  /** Small text at the right of the title row, such as a count. */
  meta?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  return (
    <details open={defaultOpen} className="group surface-card">
      <summary className="flex min-h-head list-none rounded-lg py-3 items-center gap-2 px-card text-sm font-strong select-none hover:bg-hover">
        <ChevronRight className="size-icon shrink-0 text-fg-subtle transition-transform group-open:rotate-90" />
        {title}
        {meta && <span className="ml-auto text-right text-xs font-regular text-fg-subtle">{meta}</span>}
      </summary>
      <div className="border-t border-line p-card">{children}</div>
    </details>
  )
}
