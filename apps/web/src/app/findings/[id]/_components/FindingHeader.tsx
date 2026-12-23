import { useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, FolderGit2, UserPlus, Wrench } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { useUsers } from '@/data/profile'
import { setWorkflow, startFix, useFindings } from '@/data/store'
import type { Finding } from '@/data/types'
import { SeverityBadge } from '@/components/badges'
import { DropdownMenu } from '@/components/menu'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatFullDate, formatShortDate } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { parseQuery, viewFindings } from '@/features/findings/model'
import { detailLink, neighbours } from '@/features/findings/navigation'
import { NEXT_STEP, fixCta, ownerItems } from '../_lib/workflow'

export function FindingHeader({ finding: f, onClose }: { finding: Finding; onClose: () => void }) {
  const href = useAppHref()
  const users = useUsers()
  const step = NEXT_STEP[f.state.workflow]
  const fix = fixCta(f)
  const repo = repositoryById(f.repositoryId)

  const listHref = useFindingHref()('/findings')

  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={listHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-accent-fg">
          <ArrowLeft className="size-icon" /> Findings
        </Link>
        <Stepper key={listHref} id={f.id} />
      </div>
      <h1 className="text-xl font-heading tracking-heading">{f.title}</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-fg-muted">
          <SeverityBadge severity={f.severity.level} />
          <span className="font-mono text-xs">{f.id}</span>
          <Dot />
          <span className="inline-flex items-center gap-1.5"><FolderGit2 className="size-icon" />{repo?.fullName ?? f.repositoryId}</span>
          <Dot />
          <time className="tnum" dateTime={f.firstSeenAt} title={formatFullDate(f.firstSeenAt)}>First seen {formatShortDate(f.firstSeenAt)}</time>
          <Dot />
          <time className="tnum" dateTime={f.lastSeenAt} title={formatFullDate(f.lastSeenAt)}>Last seen {formatShortDate(f.lastSeenAt)}</time>
        </div>
        <div className="finding-actions flex flex-wrap items-center gap-2">
          {step && <Button variant="outline" onClick={() => setWorkflow([f.id], step.to)}>{step.label}</Button>}
          <DropdownMenu label="Assign" icon={UserPlus} items={ownerItems(f, users)} />
          {f.state.workflow !== 'closed' && <Button variant="outline" onClick={onClose}>Close…</Button>}
          {fix?.kind === 'start' && (
            <Button onClick={() => startFix([f.id])}>
              <Wrench className="size-icon" />
              {fix.label}
            </Button>
          )}
          {fix?.kind === 'open' && (
            <Link to={href(`/fixes/${fix.fixId}`)} className={buttonVariants({ variant: fix.primary ? 'default' : 'outline' })}>
              <Wrench className="size-icon" />
              {fix.label}
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

const Dot = () => (
  <span aria-hidden className="text-fg-subtle">
    ·
  </span>
)

function Stepper({ id }: { id: string }) {
  const [sp] = useSearchParams()
  const findings = useFindings()
  const { state } = useLocation()
  // Edits can remove the current finding from the filter. Keep the order we opened.
  const [order] = useState(() => {
    const ids: string[] | undefined = state?.findingOrder
    if (ids) {
      const byId = new Map(findings.map((f) => [f.id, f]))
      return ids.flatMap((id) => byId.get(id) ?? [])
    }
    const query = parseQuery(sp)
    return viewFindings(findings, sp.has('view') ? query : { ...query, view: 'all' }).results
  })
  const at = neighbours(order, id)
  if (!at) return null
  const findingOrder = order.map((f) => f.id)
  const step = (target: Finding | undefined, label: string, icon: ReactNode) =>
    target ? (
      <Link
        {...detailLink(target.id, sp, findingOrder)}
        aria-label={label}
        title={`${label}: ${target.title}`}
        className="inline-flex size-control items-center justify-center rounded-md border border-line-strong bg-raised text-fg-muted hover:bg-selected hover:text-fg"
      >
        {icon}
      </Link>
    ) : (
      <span aria-hidden className="inline-flex size-control items-center justify-center rounded-md border border-line-strong bg-raised text-fg-muted opacity-40">
        {icon}
      </span>
    )
  return (
    <nav aria-label="Findings" className="flex items-center gap-1">
      {step(at.prev, 'Previous finding', <ChevronLeft className="size-icon" />)}
      <span className="px-1 text-xs whitespace-nowrap text-fg-muted tnum">
        {at.position} of {at.total}
      </span>
      {step(at.next, 'Next finding', <ChevronRight className="size-icon" />)}
    </nav>
  )
}
