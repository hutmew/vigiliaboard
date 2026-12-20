import { useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, FileCode2, FolderGit2, UserPlus, Wrench } from 'lucide-react'
import { currentUser, engineModelLabel, repositoryById } from '@/data/base'
import { useUsers } from '@/data/profile'
import {
  CLOSE_REASON_LABEL,
  DETECTION_LABEL,
  EVIDENCE_ROLE,
  FIX_STATUS_LABEL,
  LEVEL_LABEL,
  VALIDATION_LABEL,
  VALIDATION_METHOD_LABEL,
  WORKFLOWS,
  WORKFLOW_LABEL,
} from '@/data/display'
import { assignOwner, setWorkflow, startFix, useFinding, useFindings, type OpenWorkflow } from '@/data/store'
import type { Finding, Level, User } from '@/data/types'
import { SeverityBadge, WorkflowIcon } from '@/components/badges'
import { Collapsible } from '@/components/collapsible'
import { JsonView } from '@/components/code'
import { DropdownMenu, type MenuEntry } from '@/components/menu'
import { NotFound, SectionCard } from '@/components/page'
import { Avatar, Button, ButtonLink, TextLink } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useFindingHref, useAppHref } from '@/lib/url'
import { parseQuery, viewFindings } from '@/features/findings/model'
import { CloseDialog } from './CloseDialog'
import {
  DETECTION_HINT,
  FIX_HINT,
  NEXT_STEP,
  VALIDATION_HINT,
  WORKFLOW_HINT,
  fixCta,
  lineRange,
  neighbours,
  workflowText,
} from './model'
import { RailRow } from './parts'
import { Activity, Observations, SourceEvidence, TechnicalAnalysis, analysisBlocks } from './sections'
import './detail.css'

/**
 * Route `/findings/:id`: what the finding is, where it stands on each state
 * axis, every scan that reported it, who changed it, and the analysis and
 * code behind it. The rail on the right holds the values a person sets.
 */
export function FindingDetailPage() {
  const { id } = useParams()
  const f = useFinding(id)
  const [closing, setClosing] = useState(false)
  const [picked, setPicked] = useState(0)
  const evidenceRef = useRef<HTMLDivElement>(null)

  if (!f) return <NotFound what="This finding" />

  const blocks = analysisBlocks(f)
  const evidence = f.codeEvidence ?? []

  /** Opens Source evidence on the file an affected area points at. */
  const showEvidence = (index: number) => {
    setPicked(index)
    evidenceRef.current?.querySelector('details')?.setAttribute('open', '')
    evidenceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="finding-detail flex flex-col gap-section">
      <Header finding={f} onClose={() => setClosing(true)} />
      <StateBand finding={f} />

      <div className="finding-body flex items-start gap-section">
        <div className="flex min-w-0 flex-1 flex-col gap-section">
          <SectionCard title="Summary">
            <div className="finding-prose flex flex-col gap-3 text-md">
              {f.summary.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <AffectedAreas finding={f} onShow={showEvidence} />
          </SectionCard>

          <div ref={evidenceRef} className="scroll-mt-20">
            <Collapsible title={<span>Source evidence</span>} meta={evidence.length ? plural(evidence.length, 'excerpt') : 'None extracted'}>
              <SourceEvidence evidence={evidence} picked={picked} onPick={setPicked} />
            </Collapsible>
          </div>
          <Collapsible title={<span>Technical analysis</span>} meta={plural(blocks.length, 'section')}>
            <TechnicalAnalysis blocks={blocks} />
          </Collapsible>
          <Observations finding={f} />
          <Activity finding={f} />
          <Collapsible title={<span>Raw finding data</span>} meta="JSON">
            <JsonView value={f} className="max-h-96 break-words whitespace-pre-wrap" />
          </Collapsible>
        </div>

        <Rail finding={f} onClose={() => setClosing(true)} />
      </div>

      {closing && <CloseDialog finding={f} onDone={() => setClosing(false)} />}
    </div>
  )
}

// ── Header ──────────────────────────────────────────────────────────────────

function Header({ finding: f, onClose }: { finding: Finding; onClose: () => void }) {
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
          {step && <Button onClick={() => setWorkflow([f.id], step.to)}>{step.label}</Button>}
          <DropdownMenu label="Assign" icon={UserPlus} items={ownerItems(f, users)} />
          {f.state.workflow !== 'closed' && <Button onClick={onClose}>Close…</Button>}
          {fix?.kind === 'start' && (
            <Button kind="primary" onClick={() => startFix([f.id])}>
              <Wrench className="size-icon" />
              {fix.label}
            </Button>
          )}
          {fix?.kind === 'open' && (
            <ButtonLink kind={fix.primary ? 'primary' : 'secondary'} to={href(`/fixes/${fix.fixId}`)}>
              <Wrench className="size-icon" />
              {fix.label}
            </ButtonLink>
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
        to={`/findings/${target.id}?${sp}`}
        state={{ findingOrder }}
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

// ── State band ──────────────────────────────────────────────────────────────

/** The four state axes side by side, each with its value and what it means. */
function StateBand({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const s = f.state
  const closeHint = s.workflow === 'closed' ? (s.closeNote ?? (s.closeReason && CLOSE_REASON_LABEL[s.closeReason])) : null
  const axes: { label: string; value: ReactNode; hint: ReactNode }[] = [
    {
      label: 'Workflow',
      value: (
        <span className="flex items-center gap-2">
          <WorkflowIcon workflow={s.workflow} />
          {workflowText(f)}
        </span>
      ),
      hint: closeHint ?? WORKFLOW_HINT[s.workflow],
    },
    { label: 'Detection', value: DETECTION_LABEL[s.detection], hint: DETECTION_HINT[s.detection] },
    {
      label: 'Validation',
      value: (
        <span>
          {VALIDATION_LABEL[f.validation.status]}
          <span className="font-regular text-fg-muted"> · {VALIDATION_METHOD_LABEL[f.validation.method]}</span>
        </span>
      ),
      hint: VALIDATION_HINT[f.validation.status],
    },
    {
      label: 'Fix',
      value: (
        <span className="flex flex-wrap items-baseline gap-2">
          {FIX_STATUS_LABEL[s.fixStatus]}
          {f.fixId && (
            <TextLink to={href(`/fixes/${f.fixId}`)} className="font-mono text-xs">
              {f.fixId}
            </TextLink>
          )}
        </span>
      ),
      hint: FIX_HINT[s.fixStatus],
    },
  ]
  return (
    <section aria-label="State" className="finding-states grid grid-cols-4 surface-card">
      {axes.map((a, i) => (
        <div key={a.label} className={cn('flex min-w-0 flex-col gap-1.5 px-card py-4', i > 0 && 'border-l border-line')}>
          <span className="label-caps">{a.label}</span>
          <span className="text-md font-strong">{a.value}</span>
          <span className="line-clamp-2 text-xs text-fg-muted" title={typeof a.hint === 'string' ? a.hint : undefined}>
            {a.hint}
          </span>
        </div>
      ))}
    </section>
  )
}

// ── Summary: affected areas ─────────────────────────────────────────────────

/** file:lines for each location. A location with extracted source opens it under Source evidence. */
function AffectedAreas({ finding: f, onShow }: { finding: Finding; onShow: (evidenceIndex: number) => void }) {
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

// ── Rail ────────────────────────────────────────────────────────────────────

function ownerItems(f: Finding, users: readonly User[]): MenuEntry[] {
  return [
    ...users.map((u) => ({
      avatar: u,
      label: u.id === currentUser.id ? `${u.name} (you)` : u.name,
      checked: f.state.ownerId === u.id,
      onSelect: () => assignOwner([f.id], u.id),
    })),
    { separator: true as const },
    { label: 'Unassigned', checked: f.state.ownerId === null, onSelect: () => assignOwner([f.id], null) },
  ]
}

function statusItems(f: Finding, onClose: () => void): MenuEntry[] {
  return [
    ...WORKFLOWS.filter((w): w is OpenWorkflow => w !== 'closed').map((w) => ({
      label: WORKFLOW_LABEL[w],
      checked: f.state.workflow === w,
      onSelect: () => setWorkflow([f.id], w),
    })),
    { separator: true as const },
    { label: 'Closed…', checked: f.state.workflow === 'closed', onSelect: onClose },
  ]
}

/** Severity, confidence and likelihood with their reasons; Status and Owner, which a person sets here; and the engines that reported it. */
function Rail({ finding: f, onClose }: { finding: Finding; onClose: () => void }) {
  const users = useUsers()
  const owner = users.find((u) => u.id === f.state.ownerId)
  const observedBy = groupObservers(f)
  return (
    <aside aria-label="Finding properties" className="flex w-72 shrink-0 flex-col divide-y divide-line surface-card">
      <RailRow label="Status">
        <DropdownMenu label={workflowText(f)} items={statusItems(f, onClose)} align="start" />
        {f.state.workflow === 'closed' && f.state.closeNote && <Reason text={f.state.closeNote} />}
      </RailRow>
      <RailRow label="Owner">
        <div className="flex max-w-full items-center gap-2">
          {owner && <Avatar user={owner} />}
          <DropdownMenu label={owner?.name ?? 'Unassigned'} items={ownerItems(f, users)} align="start" />
        </div>
      </RailRow>
      <RailRow label="Severity">
        <SeverityBadge severity={f.severity.level} />
        <Reason text={f.severity.rationale} />
      </RailRow>
      <RailRow label="Confidence">
        <LevelValue level={f.confidence.level} />
        <Reason text={f.confidence.rationale} />
      </RailRow>
      <RailRow label="Likelihood">
        <LevelValue level={f.likelihood.level} />
        <Reason text={f.likelihood.why} />
      </RailRow>
      <RailRow label="Observed by">
        <ul className="flex w-full flex-col gap-1.5">
          {observedBy.map((o) => (
            <li key={o.label} className="flex flex-col">
              <span className="text-sm">{o.label}</span>
              <span className="text-xs text-fg-subtle tnum">
                {plural(o.count, 'report')} · last {formatShortDate(o.last)}
              </span>
            </li>
          ))}
        </ul>
      </RailRow>
      <RailRow label="Rule">
        <span className="text-sm">{f.category}</span>
        <span className="font-mono text-xs break-all text-fg-muted">{f.ruleId}</span>
        {f.cwe.length > 0 && <span className="text-xs text-fg-muted">{f.cwe.join(', ')}</span>}
      </RailRow>
    </aside>
  )
}

const LevelValue = ({ level }: { level: Level }) => <span className="text-sm font-medium">{LEVEL_LABEL[level]}</span>

const Reason = ({ text }: { text: string | undefined }) => (text ? <p className="text-xs text-fg-muted">{text}</p> : null)

/** Engine · model pairs that reported the finding, most reports first. */
function groupObservers(f: Finding): { label: string; count: number; last: string }[] {
  const groups = new Map<string, { label: string; count: number; last: string }>()
  for (const o of f.observations) {
    const label = engineModelLabel(o.engine, o.model)
    const g = groups.get(label)
    if (!g) groups.set(label, { label, count: 1, last: o.observedAt })
    else groups.set(label, { label, count: g.count + 1, last: o.observedAt > g.last ? o.observedAt : g.last })
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
}
