import { useId, type ComponentProps, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { cn } from '@/lib/utils'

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
 * A labelled field: a label, the control, and a hint or an error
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
    <div className="flex min-w-0 flex-col gap-1.5">
      {labelled ? <Label htmlFor={id}>{label}</Label> : <span className="text-sm font-medium">{label}</span>}
      {labelled ? children(id) : children}
      {error ? (
        <div id={`${id}-error`} role="alert"><ErrorText>{error}</ErrorText></div>
      ) : hint && <p className="text-xs text-fg-subtle">{hint}</p>}
    </div>
  )
}

/** The note a person writes when closing findings: required, and shown in Activity. */
export function NoteField({ value, onChange, placeholder }: { value: string; onChange: (note: string) => void; placeholder: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2">
        <Label htmlFor={id}>Note</Label>
        <span className="text-xs text-fg-subtle">Required. Shown in Activity.</span>
      </div>
      <Textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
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
        <Input
          id={id}
          type="text"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(mono && 'font-mono', className)}
          {...input}
        />
      )}
    </Field>
  )
}
