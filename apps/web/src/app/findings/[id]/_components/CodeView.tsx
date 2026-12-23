import type { ReactNode } from 'react'
import { EVIDENCE_ROLE, type Tone } from '@/data/display'
import type { EvidenceRole } from '@/data/types'
import { cn } from '@/lib/utils'
import { ToneBadge } from '@/components/badges'

const TONE_FILL: Record<Tone, string> = {
  accent: 'bg-accent-soft',
  warning: 'bg-warning-soft',
  danger: 'bg-danger-soft',
  success: 'bg-success-soft',
  neutral: 'bg-neutral-soft',
}

const TONE_EDGE: Record<Tone, string> = {
  accent: 'border-primary',
  warning: 'border-warning',
  danger: 'border-danger',
  success: 'border-success',
  neutral: 'border-neutral',
}

// ── Code with annotated ranges ──────────────────────────────────────────────

export interface CodeAnnotation {
  /** Absolute line numbers, inclusive. */
  startLine: number
  endLine: number
  role: EvidenceRole
  note: ReactNode
}

/**
 * Source lines with line numbers. Each annotation tints its line range in its
 * role's tone and is listed under the code with the role (Entry point,
 * Missing control, Sensitive operation, Context) and the range.
 */
export function CodeView({
  code,
  startLine = 1,
  annotations = [],
  redactions = [],
  footer,
}: {
  code: string
  /** Line number of the first line of `code`. */
  startLine?: number
  annotations?: readonly CodeAnnotation[]
  /** Line numbers where a secret was masked. */
  redactions?: readonly number[]
  footer?: ReactNode
}) {
  const lines = code.split('\n')
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-canvas">
      <pre className="overflow-x-auto py-2 font-mono text-xs leading-normal">
        <code className="inline-block min-w-full">
          {lines.map((text, i) => {
            const n = startLine + i
            const note = annotations.find((a) => n >= a.startLine && n <= a.endLine)
            const tone = note ? EVIDENCE_ROLE[note.role].tone : null
            return (
              <div key={n} className={cn('flex', tone && TONE_FILL[tone])}>
                <span
                  aria-hidden
                  className={cn('w-12 shrink-0 border-l-2 pr-3 text-right text-fg-subtle select-none tnum', tone ? TONE_EDGE[tone] : 'border-transparent')}
                >
                  {n}
                </span>
                <span className="flex-1 pr-4 whitespace-pre text-fg">{text || ' '}</span>
                {redactions.includes(n) && <span className="mr-3 font-sans text-label text-fg-subtle">Secret masked</span>}
              </div>
            )
          })}
        </code>
      </pre>
      {annotations.length > 0 && (
        <ul className="border-t border-line">
          {annotations.map((a) => (
            <li key={`${a.startLine}-${a.endLine}-${a.role}`} className="flex items-baseline gap-3 border-t border-line px-3 py-2 text-sm first:border-t-0">
              <ToneBadge tone={EVIDENCE_ROLE[a.role].tone}>{EVIDENCE_ROLE[a.role].label}</ToneBadge>
              <span className="shrink-0 text-xs text-fg-subtle tnum">
                {a.startLine === a.endLine ? `Line ${a.startLine}` : `Lines ${a.startLine}–${a.endLine}`}
              </span>
              <div className="min-w-0 text-fg-muted">{a.note}</div>
            </li>
          ))}
        </ul>
      )}
      {footer && <figcaption className="border-t border-line px-3 py-2 text-xs text-fg-subtle">{footer}</figcaption>}
    </figure>
  )
}
