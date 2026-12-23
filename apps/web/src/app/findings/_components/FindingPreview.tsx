import { useEffect } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, FileCode2 } from 'lucide-react'
import { engineModelLabel, repositoryById } from '@/data/base'
import type { Finding } from '@/data/types'
import { FindingStatus, SeverityBadge } from '@/components/badges'
import { SidePanel } from '@/components/overlays'
import { Link } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { neighbours, type DetailLink } from '@/features/findings/navigation'
import { lineRange } from '@/features/findings/observations'
import { FixAction } from '@/features/fixes/FixAction'
import { Owner } from './Owner'

export function FindingPreview({ finding: f, link, results, onPick, onClose }: {
  finding: Finding
  link: DetailLink
  results: readonly Finding[]
  onPick: (id: string) => void
  onClose: () => void
}) {
  const at = neighbours(results, f.id)!
  useEffect(() => {
    function step(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
      const destination = e.key === 'ArrowLeft' ? at.prev : e.key === 'ArrowRight' ? at.next : null
      if (!destination) return
      e.preventDefault()
      onPick(destination.id)
    }
    document.addEventListener('keydown', step)
    return () => document.removeEventListener('keydown', step)
  }, [at.prev, at.next, onPick])
  const models = [...new Set(f.observations.map((o) => engineModelLabel(o.engine, o.model)))]
  return (
    <SidePanel
      title="Finding preview"
      onClose={onClose}
      footer={
        <>
          <FixAction finding={f} />
          <Link {...link} className={buttonVariants({ variant: f.state.fixStatus === 'proposed' ? 'outline' : 'default' })}>Open finding <ArrowUpRight className="size-icon" /></Link>
        </>
      }
    >
      <div className="flex flex-col gap-section">
        <nav className="flex items-center gap-2" aria-label="Preview navigation">
          <SeverityBadge severity={f.severity.level} />
          <span className="font-mono text-xs text-fg-muted">{f.id}</span>
          <span className="ml-auto text-xs text-fg-muted tnum">{at.position} of {at.total}</span>
          <Button variant="outline" size="icon" aria-label="Previous finding" title="Previous finding (←)" aria-keyshortcuts="ArrowLeft" disabled={!at.prev} onClick={() => at.prev && onPick(at.prev.id)}><ChevronLeft className="size-icon" /></Button>
          <Button variant="outline" size="icon" aria-label="Next finding" title="Next finding (→)" aria-keyshortcuts="ArrowRight" disabled={!at.next} onClick={() => at.next && onPick(at.next.id)}><ChevronRight className="size-icon" /></Button>
        </nav>
        <h3 aria-live="polite" className="text-lg font-heading">{f.title}</h3>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-3 text-sm">
          <dt className="text-fg-muted">Status</dt>
          <dd><FindingStatus finding={f} /></dd>
          <dt className="text-fg-muted">Owner</dt>
          <dd><Owner finding={f} /></dd>
          <dt className="text-fg-muted">Repository</dt>
          <dd>{repositoryById(f.repositoryId)?.fullName}</dd>
          <dt className="text-fg-muted">Reported by</dt>
          <dd>{models.map((model) => <div key={model}>{model}</div>)}</dd>
        </dl>
        <div className="flex flex-col gap-3 border-t border-line pt-card text-md">
          {f.summary.map((p) => <p key={p}>{p}</p>)}
        </div>
        <ul className="flex flex-col gap-2 font-mono text-xs text-fg-muted">
          {f.locations.map((l) => (
            <li key={lineRange(l)} className="flex items-start gap-2 break-all">
              <FileCode2 className="size-icon shrink-0" />{lineRange(l)}
            </li>
          ))}
        </ul>
      </div>
    </SidePanel>
  )
}
