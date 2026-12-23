import { Fragment } from 'react'
import { Check, X } from 'lucide-react'
import { FIX_STATE, FIX_STEPS } from '@/data/display'
import type { FixState } from '@/data/types'
import { cn } from '@/lib/utils'

/** Where each step of Preparing → Proposed → PR open → Merged stands. `stopped` is where a fix ended off the happy path. */
type StepState = 'done' | 'current' | 'upcoming' | 'stopped'

const PROGRESS: Record<FixState, readonly StepState[]> = {
  preparing: ['current', 'upcoming', 'upcoming', 'upcoming'],
  proposed: ['done', 'current', 'upcoming', 'upcoming'],
  pr_open: ['done', 'done', 'current', 'upcoming'],
  pr_merged: ['done', 'done', 'done', 'done'],
  pr_closed: ['done', 'done', 'done', 'stopped'],
  failed: ['stopped', 'upcoming', 'upcoming', 'upcoming'],
}

const STOPPED_MARK = { danger: 'bg-danger text-fg-on-accent', neutral: 'bg-neutral text-fg-on-accent' } as const

/** The fix's steps in one row. A stopped step takes the fix's own label (Failed, PR closed) and tone. */
export function FixProgress({ status }: { status: FixState }) {
  const states = PROGRESS[status]
  const stoppedTone = FIX_STATE[status].tone === 'danger' ? 'danger' : 'neutral'
  return (
    <ol aria-label="Fix progress" className="grid grid-cols-2 items-center gap-3 sm:flex">
      {FIX_STEPS.map((step, i) => {
        const state = states[i] ?? 'upcoming'
        const label = state === 'stopped' ? FIX_STATE[status].label : FIX_STATE[step].label
        return (
          <Fragment key={step}>
            {i > 0 && <li aria-hidden className={cn('hidden h-px min-w-6 flex-1 sm:block', state === 'upcoming' ? 'bg-line-strong' : 'bg-primary')} />}
            <li aria-current={state === 'current' ? 'step' : undefined} className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  'inline-flex size-5 shrink-0 items-center justify-center rounded-full',
                  state === 'done' && 'bg-primary text-fg-on-accent',
                  state === 'current' && 'border-2 border-primary',
                  state === 'upcoming' && 'border border-line-strong',
                  state === 'stopped' && STOPPED_MARK[stoppedTone],
                )}
              >
                {state === 'done' && <Check className="size-3" strokeWidth={3} />}
                {state === 'current' && <span className="size-2 rounded-full bg-primary" />}
                {state === 'stopped' && <X className="size-3" strokeWidth={3} />}
              </span>
              <span
                className={cn(
                  'text-sm whitespace-nowrap',
                  state === 'current' || state === 'stopped' ? 'font-strong text-fg' : state === 'done' ? 'font-medium text-fg-muted' : 'text-fg-subtle',
                )}
              >
                {label}
                <span className="sr-only">{` (${state === 'stopped' ? 'ended here' : state})`}</span>
              </span>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
