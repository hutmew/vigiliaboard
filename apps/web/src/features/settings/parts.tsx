/** Small parts only the Settings sections use: a count label, a dollar input for a table cell, a meter. */
import type { ComponentProps } from 'react'
import { inputClass } from '@/components/form'
import { cn } from '@/lib/cn'

/** "41,870 files", "1 candidate" */
export const countLabel = (n: number, unit: string): string => `${n.toLocaleString('en-US')} ${n === 1 ? unit : `${unit}s`}`

/** A dollar amount input for a table cell. `label` is its accessible name. */
export function MoneyInput({ label, error, ...input }: Omit<ComponentProps<'input'>, 'aria-label'> & { label: string; error?: boolean }) {
  return (
    <span className="relative flex w-32 items-center">
      <span aria-hidden className="pointer-events-none absolute left-2.5 text-sm text-fg-subtle">
        $
      </span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        aria-invalid={error || undefined}
        className={cn(inputClass(!!error), 'pl-6 text-right tnum')}
        {...input}
      />
    </span>
  )
}

/** How much of a limit is used: a thin bar that turns warning at `alertAt` and danger at the limit. */
export function Meter({ ratio, alertAt, label }: { ratio: number; alertAt: number; label: string }) {
  const tone = ratio >= 1 ? 'bg-danger' : ratio >= alertAt ? 'bg-warning' : 'bg-accent'
  const percent = Math.round(ratio * 100)
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, percent)}
      aria-valuetext={`${percent}%`}
      className="block h-1.5 w-full overflow-hidden rounded-pill bg-line"
    >
      <span className={cn('block h-full rounded-pill', tone)} style={{ width: `${Math.min(1, ratio) * 100}%` }} />
    </span>
  )
}
