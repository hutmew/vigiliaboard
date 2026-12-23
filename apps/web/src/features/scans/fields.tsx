import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A group of radio cards under a label-caps legend. */
export function Choices({ legend, hint, children }: { legend: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 label-caps">{legend}</legend>
      <div className="flex flex-col gap-1.5">{children}</div>
      {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
    </fieldset>
  )
}

/** One choice as a bordered row: a radio, its name, a line of detail, and something on the right (a badge). */
export function RadioCard({
  name,
  checked,
  disabled = false,
  onSelect,
  title,
  detail,
  aside,
}: {
  name: string
  checked: boolean
  disabled?: boolean
  onSelect: () => void
  title: string
  detail?: ReactNode
  aside?: ReactNode
}) {
  const id = useId()
  return (
    <label
      className={cn(
        'relative flex items-start gap-2.5 rounded-md border px-3 py-2',
        checked ? 'border-primary bg-selected' : 'border-line-strong',
        disabled && 'opacity-40',
        !checked && !disabled && 'hover:bg-hover',
      )}
    >
      {/* The real radio covers the card, transparent, so a click anywhere on it lands on the radio. */}
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        aria-labelledby={`${id}-title`}
        aria-describedby={detail ? `${id}-detail` : undefined}
        className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
      />
      <span
        aria-hidden
        className={cn(
          'mt-0.5 inline-flex size-3.5 shrink-0 items-center justify-center rounded-full border peer-focus-visible:outline-2 peer-focus-visible:outline-focus',
          checked ? 'border-primary' : 'border-line-strong',
        )}
      >
        {checked && <span className="size-1.5 rounded-full bg-primary" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span id={`${id}-title`} className="text-sm font-medium text-fg">
            {title}
          </span>
          {aside && <span className="ml-auto">{aside}</span>}
        </span>
        {detail && (
          <span id={`${id}-detail`} className="text-xs text-fg-muted">
            {detail}
          </span>
        )}
      </span>
    </label>
  )
}
