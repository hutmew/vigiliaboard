import { useId, type ComponentProps, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

/** A one-line text box, drawn like SearchField's. An invalid one keeps its danger border while focused. */
export const inputClass = (invalid = false): string =>
  cn(
    'h-control w-full rounded-md border bg-raised px-2.5 text-sm text-fg placeholder:text-fg-subtle focus:outline-none',
    invalid ? 'border-danger' : 'border-line-strong focus:border-focus',
  )

/** Why a field's value cannot be used: the words in the text colour, the icon in the danger tone. */
export function ErrorText({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn('flex items-start gap-1.5 text-xs text-fg', className)}>
      <CircleAlert aria-hidden className="size-icon shrink-0 text-danger" />
      {children}
    </p>
  )
}

/**
 * A labelled field: a label-caps label, the control, and a hint or an error
 * under it. Give the control as a function of an id to tie the label to it (an
 * input, a select); give it as is when it names itself (a Segmented, a text).
 */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  children: ReactNode | ((id: string) => ReactNode)
}) {
  const id = useId()
  const labelled = typeof children === 'function'
  return (
    <div className="flex flex-col gap-1.5">
      {labelled ? (
        <label htmlFor={id} className="label-caps">
          {label}
        </label>
      ) : (
        <span className="label-caps">{label}</span>
      )}
      {labelled ? children(id) : children}
      {error ? <ErrorText>{error}</ErrorText> : hint && <p className="text-xs text-fg-subtle">{hint}</p>}
    </div>
  )
}

/** The note a person writes when closing findings: required, and shown in Activity. */
export function NoteField({ value, onChange, placeholder }: { value: string; onChange: (note: string) => void; placeholder: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2">
        <label htmlFor={id} className="text-xs font-medium text-fg">
          Note
        </label>
        <span className="text-xs text-fg-subtle">Required. Shown in Activity.</span>
      </div>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full resize-y rounded-md border border-line-strong bg-raised px-2.5 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-focus focus:outline-none"
      />
    </div>
  )
}

/** A labelled one-line text input. */
export function TextField({
  label,
  hint,
  error,
  mono = false,
  className,
  ...input
}: Omit<ComponentProps<'input'>, 'id'> & { label: string; hint?: ReactNode; error?: string | null; mono?: boolean }) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(id) => (
        <input
          id={id}
          type="text"
          aria-invalid={error ? true : undefined}
          className={cn(inputClass(!!error), mono && 'font-mono', className)}
          {...input}
        />
      )}
    </Field>
  )
}
