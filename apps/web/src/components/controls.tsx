import { Radio } from '@base-ui/react/radio'
import { Search } from 'lucide-react'
import { buttonVariants } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { RadioGroup } from './ui/radio-group'
import { cn } from '@/lib/utils'

/** A search box with a magnifier. Grows to fill its row up to a readable width unless `className` sets the width. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  className = 'max-w-md flex-1',
}: {
  value: string
  onChange: (value: string) => void
  /** Accessible name, e.g. "Search findings". */
  label: string
  placeholder?: string
  className?: string
}) {
  return (
    <Label className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-2.5 size-icon text-fg-subtle" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="pl-8"
      />
    </Label>
  )
}

export interface Option<V extends string> {
  value: V
  label: string
  count?: number
}

/** One choice of a few, side by side ("Open findings 19 | All 24"). */
export function Segmented<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly Option<V>[]
  value: V
  onChange: (value: V) => void
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next)}
      className="inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-muted p-0.5"
    >
      {options.map((o) => (
        <Radio.Root
          key={o.value}
          value={o.value}
          nativeButton
          render={<button type="button" />}
          className={buttonVariants({ variant: value === o.value ? 'outline' : 'ghost', size: 'sm' })}
        >
          {o.label}
          {o.count !== undefined && <span className="text-xs text-fg-subtle tnum">{o.count}</span>}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
