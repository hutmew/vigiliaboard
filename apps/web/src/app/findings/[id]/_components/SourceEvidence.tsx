import { EVIDENCE_ROLE } from '@/data/display'
import type { CodeEvidence } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { CodeView } from '@/app/findings/[id]/_components/CodeView'
import { cn } from '@/lib/utils'
import { plural } from '@/lib/format'

/** The code each piece of evidence quotes, picked from a list on the left, with its lines and role marked and the commit it was read at. */
export function SourceEvidence({
  evidence,
  picked,
  onPick,
}: {
  evidence: readonly CodeEvidence[]
  picked: number
  onPick: (index: number) => void
}) {
  const e = evidence[Math.min(picked, evidence.length - 1)]
  if (!e) {
    return <p className="text-sm text-fg-muted">No source was extracted for this finding. The scan reported the locations under Affected areas only.</p>
  }
  return (
    <div className="finding-source flex items-start gap-3">
      <ul aria-label="Evidence" className="w-60 shrink-0 overflow-hidden rounded-md border border-line">
        {evidence.map((x, i) => (
          <li key={x.id} className="border-t border-line first:border-t-0">
            <button
              type="button"
              aria-current={x === e}
              onClick={() => onPick(i)}
              title={x.path}
              className={cn('flex w-full flex-col items-start gap-1 px-3 py-2 text-left', x === e ? 'bg-selected' : 'hover:bg-hover')}
            >
              <span className="w-full truncate font-mono text-xs text-fg">{x.path}</span>
              <span className="flex items-center gap-1.5 text-xs text-fg-subtle">
                <ToneBadge tone={EVIDENCE_ROLE[x.role].tone}>{EVIDENCE_ROLE[x.role].label}</ToneBadge>
                <span className="tnum">
                  L{x.highlight.startLine}–{x.highlight.endLine}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium">{e.label}</span>
          <span className="min-w-0 truncate font-mono text-xs text-fg-muted">{e.path}</span>
        </div>
        <CodeView
          code={e.code}
          startLine={e.startLine}
          annotations={[{ startLine: e.highlight.startLine, endLine: e.highlight.endLine, role: e.role, note: e.explanation }]}
          redactions={e.redactions}
          footer={
            <>
              At commit <span className="font-mono text-fg-muted">{e.commitSha}</span> ·{' '}
              {e.verified ? 'Vigilia Board re-read these lines from the snapshot and they matched.' : 'Not re-read from the snapshot; the lines may differ.'}
              {e.redactions.length > 0 && ` ${plural(e.redactions.length, 'secret')} masked.`}
            </>
          }
        />
      </div>
    </div>
  )
}
