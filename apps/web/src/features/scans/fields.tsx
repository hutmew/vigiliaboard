import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

export function Choices<V extends string>({ legend, value, onChange, hint, children }: {
  legend: string
  value: V
  onChange: (value: V) => void
  hint?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="text-sm font-medium">{legend}</span>
      <RadioGroup aria-labelledby={id} value={value} onValueChange={onChange}>{children}</RadioGroup>
      {hint && <p className="text-xs text-fg-subtle">{hint}</p>}
    </div>
  )
}

export function RadioCard({
  value,
  disabled,
  title,
  detail,
  aside,
}: {
  value: string
  disabled?: boolean
  title: string
  detail?: ReactNode
  aside?: ReactNode
}) {
  const id = useId()
  return (
    <Label className="cursor-pointer items-start rounded-md border px-3 py-2 leading-normal hover:bg-hover has-data-checked:border-primary has-data-checked:bg-selected has-disabled:cursor-default has-disabled:opacity-40">
      <RadioGroupItem
        value={value}
        disabled={disabled}
        aria-labelledby={`${id}-title`}
        aria-describedby={detail ? `${id}-detail` : undefined}
        className="mt-0.5"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span id={`${id}-title`} className="text-sm font-medium text-fg">
            {title}
          </span>
          {aside && <span className="ml-auto">{aside}</span>}
        </span>
        {detail && (
          <span id={`${id}-detail`} className="text-xs font-normal text-fg-muted">
            {detail}
          </span>
        )}
      </span>
    </Label>
  )
}
