import type { ReactNode } from 'react'

/** A muted line for a section with nothing to list. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-sm text-fg-muted">{children}</p>
}
