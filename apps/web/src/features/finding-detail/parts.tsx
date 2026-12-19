import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** A small uppercase heading over a block inside a card. */
export function BlockHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-1.5 label-caps">{children}</h3>
}

/** One labelled row of a side rail. */
export function RailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 px-card py-3">
      <span className="label-caps">{label}</span>
      {children}
    </div>
  )
}

/** A bulleted list of plain sentences. */
export function Bullets({ items, ordered = false }: { items: readonly string[]; ordered?: boolean }) {
  const List = ordered ? 'ol' : 'ul'
  return (
    <List className={cn('flex flex-col gap-1 pl-5 marker:text-fg-subtle', ordered ? 'list-decimal' : 'list-disc')}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </List>
  )
}
