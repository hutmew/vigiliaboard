import type { ReactNode } from 'react'

/** One labelled row of a side rail. */
export function RailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 px-card py-3">
      <span className="label-caps">{label}</span>
      {children}
    </div>
  )
}
