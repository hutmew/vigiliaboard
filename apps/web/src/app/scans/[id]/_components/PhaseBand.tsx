import { Check, X } from 'lucide-react'
import { SCAN_PHASES, SCAN_PHASE_LABEL, SCAN_STATUS, type Tone } from '@/data/display'
import type { Scan, ScanPhaseSpan, ScanStatus } from '@/data/types'
import { cn } from '@/lib/utils'
import { formatClock, formatDuration, formatFullDate } from '@/lib/format'

/** Where a phase stands: finished, going on now, where the scan stopped, or not reached. */
type StepState = 'done' | 'current' | 'stopped' | 'pending'

const STOPPED_WORD: Partial<Record<ScanStatus, string>> = { failed: 'Failed', cancelled: 'Cancelled', budget_exhausted: 'Budget reached' }

const BAR: Record<StepState, string> = {
  done: 'bg-primary',
  current: 'bg-primary animate-pulse',
  stopped: '',
  pending: 'bg-line-strong',
}

const TONE_BAR: Record<Tone, string> = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  neutral: 'bg-neutral',
  success: 'bg-success',
  accent: 'bg-primary',
}

const TONE_TEXT: Record<Tone, string> = {
  danger: 'text-danger',
  warning: 'text-warning',
  neutral: 'text-fg-muted',
  success: 'text-success',
  accent: 'text-accent-fg',
}

function stateOf(scan: Scan, span: ScanPhaseSpan, lastReached: string | undefined): StepState {
  if (!span.startedAt) return 'pending'
  if (STOPPED_WORD[scan.status] && span.phase === lastReached) return 'stopped'
  return span.finishedAt ? 'done' : 'current'
}

const seconds = (from: string, to: string | number): number => Math.max(0, ((typeof to === 'number' ? to : Date.parse(to)) - Date.parse(from)) / 1000)

/**
 * Queued → Preparing → Discovering → Analyzing k/N → Finalizing → Done, with
 * the time each phase took (or has taken so far). No percentage: a scan's
 * length depends on what it finds.
 */
export function PhaseBand({ scan, now }: { scan: Scan; now: number }) {
  const lastReached = scan.phases.findLast((p) => p.startedAt)?.phase
  const tone = SCAN_STATUS[scan.status].tone
  return (
    <ol aria-label="Phases" className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 md:grid-cols-6">
      {SCAN_PHASES.map((phase) => {
        const span = scan.phases.find((p) => p.phase === phase) ?? { phase, startedAt: null, finishedAt: null }
        const state = stateOf(scan, span, lastReached)
        const time =
          state === 'pending' || !span.startedAt
            ? '–'
            : state === 'current'
              ? `${formatDuration(seconds(span.startedAt, now))} so far`
              : state === 'stopped'
                ? `${STOPPED_WORD[scan.status]} · ${formatDuration(seconds(span.startedAt, span.finishedAt ?? now))}`
                : phase === 'done'
                  ? `at ${formatClock(span.startedAt)}`
                  : formatDuration(seconds(span.startedAt, span.finishedAt ?? now))
        const title = span.startedAt ? `Started ${formatFullDate(span.startedAt)}${span.finishedAt ? `\nEnded ${formatFullDate(span.finishedAt)}` : ''}` : 'Not reached'
        return (
          <li key={phase} title={title} aria-current={state === 'current' ? 'step' : undefined} className="flex min-w-0 flex-col gap-1.5">
            <span className={cn('h-1 rounded-pill', state === 'stopped' ? TONE_BAR[tone] : BAR[state])} />
            <span className={cn('flex flex-wrap items-center gap-1.5 text-sm', state === 'pending' ? 'text-fg-subtle' : state === 'current' ? 'font-strong text-fg' : 'font-medium text-fg')}>
              <StepIcon state={state} tone={tone} />
              {SCAN_PHASE_LABEL[phase]}
              {phase === 'analyzing' && state !== 'pending' && scan.analyzeTotal > 0 && (
                <span className="font-regular text-fg-muted tnum">
                  {scan.analyzed}/{scan.analyzeTotal}
                </span>
              )}
            </span>
            <span className={cn('truncate text-xs tnum', state === 'stopped' ? TONE_TEXT[tone] : 'text-fg-subtle')}>{time}</span>
          </li>
        )
      })}
    </ol>
  )
}

function StepIcon({ state, tone }: { state: StepState; tone: Tone }) {
  switch (state) {
    case 'done':
      return <Check aria-hidden className="size-icon shrink-0 text-accent-fg" />
    case 'current':
      return (
        <span aria-hidden className="inline-flex size-icon shrink-0 items-center justify-center">
          <span className="size-2 animate-pulse rounded-full bg-primary" />
        </span>
      )
    case 'stopped':
      return <X aria-hidden className={cn('size-icon shrink-0', TONE_TEXT[tone])} />
    case 'pending':
      return (
        <span aria-hidden className="inline-flex size-icon shrink-0 items-center justify-center">
          <span className="size-2 rounded-full border border-line-strong" />
        </span>
      )
  }
}
