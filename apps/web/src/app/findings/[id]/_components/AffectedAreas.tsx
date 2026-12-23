import { FileCode2 } from 'lucide-react'
import { EVIDENCE_ROLE } from '@/data/display'
import type { Finding } from '@/data/types'
import { cn } from '@/lib/utils'
import { lineRange } from '@/features/findings/observations'

/** file:lines for each location. A location with extracted source opens it under Source evidence. */
export function AffectedAreas({ finding: f, onShow }: { finding: Finding; onShow: (evidenceIndex: number) => void }) {
  const evidence = f.codeEvidence ?? []
  return (
    <div className="mt-card border-t border-line pt-3">
      <h3 className="mb-2 label-caps">Affected areas</h3>
      <ul className="flex flex-col gap-1.5">
        {f.locations.map((l) => {
          const at = evidenceIndexFor(evidence, l)
          const content = (
            <>
              <FileCode2 className="size-icon shrink-0 text-fg-muted" />
              <span className="font-mono text-xs break-all text-fg">{lineRange(l)}</span>
              {l.role && <span className="ml-auto text-right text-xs text-fg-muted">{EVIDENCE_ROLE[l.role].label}</span>}
            </>
          )
          const chip = 'flex w-full items-center gap-2 rounded-md bg-canvas px-3 py-2.5 text-left'
          return (
            <li key={lineRange(l)}>
              {at < 0 ? (
                <span className={chip}>{content}</span>
              ) : (
                <button type="button" onClick={() => onShow(at)} title="Show the source" className={cn(chip, 'hover:bg-selected')}>
                  {content}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The excerpt that quotes a location: same file, overlapping lines first, else the first in that file. -1 when none. */
function evidenceIndexFor(evidence: NonNullable<Finding['codeEvidence']>, l: Finding['locations'][number]): number {
  const overlaps = evidence.findIndex((e) => e.path === l.path && e.highlight.startLine <= l.endLine && e.highlight.endLine >= l.startLine)
  return overlaps >= 0 ? overlaps : evidence.findIndex((e) => e.path === l.path)
}
