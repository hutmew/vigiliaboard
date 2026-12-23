import { CircleCheck, CircleDashed, CircleDot, CircleEllipsis, CirclePlay } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  CLOSE_REASON_LABEL,
  DETECTION_BADGE,
  FIX_STATE,
  SCAN_STATUS,
  SEVERITY_LABEL,
  WORKFLOW_LABEL,
  type Tone,
} from '@/data/display'
import type { Finding, FixState, ScanStatus, Severity, Workflow } from '@/data/types'
import { cn } from '@/lib/utils'

export function CountBadge({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-xs font-medium tnum',
        accent ? 'bg-primary text-fg-on-accent' : 'bg-selected text-fg-muted',
      )}
    >
      {children}
    </span>
  )
}

const TONE: Record<Tone, string> = {
  warning: 'bg-warning-soft text-fg',
  neutral: 'bg-neutral-soft text-fg-muted',
  success: 'bg-success-soft text-fg',
  danger: 'bg-danger-soft text-fg',
  accent: 'bg-accent-soft text-fg',
}

const TONE_DOT: Record<Tone, string> = {
  warning: 'bg-warning',
  neutral: 'bg-neutral',
  success: 'bg-success',
  danger: 'bg-danger',
  accent: 'bg-primary',
}

/** A small label with a coloured dot. The word carries the meaning; the tone only supports it. */
export function ToneBadge({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  return (
    <span
      data-tone={tone} title={title}
      className={cn('inline-flex items-center gap-1.5 rounded-pill px-2 py-1 text-xs font-medium whitespace-nowrap', TONE[tone])}
    >
      <span className={cn('size-1.5 rounded-full', TONE_DOT[tone])} />
      {children}
    </span>
  )
}

// ── Severity: colour + shape + word ─────────────────────────────────────────

const GLYPH: Record<Severity, ReactNode> = {
  critical: <path d="M5 0.3 9.7 5 5 9.7 0.3 5Z" />,
  high: <path d="M5 0.8 9.6 9.2H0.4Z" />,
  medium: <rect x="1" y="1" width="8" height="8" />,
  low: <circle cx="5" cy="5" r="4.1" />,
  info: <circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" />,
}

const SEV_TEXT: Record<Severity, string> = {
  critical: 'text-sev-critical',
  high: 'text-sev-high',
  medium: 'text-sev-medium',
  low: 'text-sev-low',
  info: 'text-sev-info',
}

const SEV_SOFT: Record<Severity, string> = {
  critical: 'bg-sev-critical-soft',
  high: 'bg-sev-high-soft',
  medium: 'bg-sev-medium-soft',
  low: 'bg-sev-low-soft',
  info: 'bg-sev-info-soft',
}

export function SeverityGlyph({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden className={cn('size-2.5 shrink-0 fill-current', SEV_TEXT[severity], className)}>
      {GLYPH[severity]}
    </svg>
  )
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      data-severity={severity}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-strong whitespace-nowrap',
        SEV_SOFT[severity],
      )}
    >
      <SeverityGlyph severity={severity} />
      {SEVERITY_LABEL[severity]}
    </span>
  )
}

// ── States ──────────────────────────────────────────────────────────────────

const workflowIcons = {
  new: [CircleDashed, 'text-status-new'],
  triaged: [CircleDot, 'text-status-triaged'],
  in_progress: [CirclePlay, 'text-ink-medium'],
  awaiting_verification: [CircleEllipsis, 'text-accent-fg'],
  closed: [CircleCheck, 'text-success'],
} as const

export function WorkflowIcon({ workflow }: { workflow: Workflow }) {
  const [Icon, color] = workflowIcons[workflow]
  return <Icon aria-hidden className={cn('size-4 shrink-0', color)} strokeWidth={2.2} />
}

export function FindingStatus({ finding: f }: { finding: Finding }) {
  const detection = DETECTION_BADGE[f.state.detection]
  const status =
    f.state.workflow === 'closed' && f.state.closeReason
      ? `Closed · ${CLOSE_REASON_LABEL[f.state.closeReason]}`
      : WORKFLOW_LABEL[f.state.workflow]
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="flex items-center gap-2 text-sm">
        <WorkflowIcon workflow={f.state.workflow} />
        {status}
      </span>
      {detection && (
        <ToneBadge tone={detection.tone} title={detection.hint}>
          {detection.label}
        </ToneBadge>
      )}
    </div>
  )
}

export function FixStateBadge({ state }: { state: FixState }) {
  return <ToneBadge tone={FIX_STATE[state].tone}>{FIX_STATE[state].label}</ToneBadge>
}

export function ScanStatusBadge({ status }: { status: ScanStatus }) {
  return <ToneBadge tone={SCAN_STATUS[status].tone}>{SCAN_STATUS[status].label}</ToneBadge>
}
