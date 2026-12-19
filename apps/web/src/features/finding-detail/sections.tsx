import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Bot, ChevronRight, ShieldHalf } from 'lucide-react'
import { engineModelLabel } from '@/data/base'
import { useActor } from '@/data/profile'
import { LEVEL_LABEL, MATCH_BASIS_LABEL, SCAN_METHOD_LABEL, VALIDATION_LABEL, VALIDATION_METHOD_LABEL, EVIDENCE_ROLE } from '@/data/display'
import { useScans } from '@/data/store'
import type { CodeEvidence, Finding, FindingEvent } from '@/data/types'
import { SeverityBadge, ToneBadge } from '@/components/badges'
import { CodeView } from '@/components/code'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { Cell, KeyValueTable, Row, Table } from '@/components/table'
import { Avatar, PathText, TextButton, TextLink } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatClock, formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useFindingHref, useAppHref, useUpdateParams } from '@/lib/url'
import {
  ACTOR_FILTERS,
  ACTOR_KIND,
  REPORTED_STATUS_LABEL,
  describeEvent,
  lineRange,
  parseActorFilter,
  type ActorFilter,
} from './model'
import { BlockHeading, Bullets } from './parts'

// ── Observations ────────────────────────────────────────────────────────────

export function Observations({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const findingHref = useFindingHref()
  const scans = useScans()
  const rows = [...f.observations].sort((a, b) => b.observedAt.localeCompare(a.observedAt))

  return (
    <SectionCard title="Observations" meta={rows.length} flush>
      <ul className="divide-y divide-line">
        {rows.map((o) => {
          const scan = scans.find((s) => s.id === o.scanId)
          return (
            <li key={o.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 px-card py-3 hover:bg-hover">
                  <ChevronRight className="size-icon shrink-0 text-fg-subtle transition-transform group-open:rotate-90" />
                  <div className="flex min-w-36 flex-1 flex-col gap-1">
                    <span className="text-sm font-strong">{engineModelLabel(o.engine, o.model)}</span>
                    <span className="text-xs text-fg-muted">{scan?.name ?? o.scanId}</span>
                  </div>
                  {o.id === f.representativeObservationId && <ToneBadge tone="accent">Representative</ToneBadge>}
                  {o.reportedStatus === 'needs_review' && <ToneBadge tone="warning">{REPORTED_STATUS_LABEL.needs_review}</ToneBadge>}
                  <SeverityBadge severity={o.reportedSeverity} />
                  <time dateTime={o.observedAt} className="w-14 text-right text-xs text-fg-muted tnum" title={formatFullDate(o.observedAt)}>
                    {formatShortDate(o.observedAt)}
                  </time>
                </summary>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 bg-canvas px-card py-4 text-sm">
                  <dt className="text-fg-muted">Source</dt>
                  <dd><TextLink to={href(`/scans/${o.scanId}`)}>{o.scanId}</TextLink> · {SCAN_METHOD_LABEL[o.scanMethod]}</dd>
                  <dt className="text-fg-muted">Location</dt>
                  <dd className="font-mono text-xs"><PathText path={lineRange(o.location)} /> · {o.commitSha}</dd>
                  <dt className="text-fg-muted">Match</dt>
                  <dd>{MATCH_BASIS_LABEL[o.matchBasis]} · {o.matchKey}</dd>
                  <dt className="sr-only">Report</dt>
                  <dd className="col-start-2">
                    <TextLink to={findingHref(`/findings/${f.id}/raw/${o.id}`)} aria-label={`Raw report ${o.id}`}>Raw report</TextLink>
                  </dd>
                </dl>
              </details>
            </li>
          )
        })}
      </ul>
    </SectionCard>
  )
}

const ACTOR_EMPTY: Record<ActorFilter, string> = {
  all: 'Nothing has happened to this finding yet.',
  user: 'Nobody has changed this finding yet.',
  system: 'Vigilia Board has not changed this finding on its own.',
  engine: 'No engine has reported this finding.',
}

/** Who changed what, newest first: people, Vigilia Board itself, and the engines that reported it. Filtered by `?activity=`. */
export function Activity({ finding: f }: { finding: Finding }) {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const filter = parseActorFilter(sp.get('activity'))
  const setFilter = (v: ActorFilter) => update({ activity: v === 'all' ? null : v })
  const count = (v: ActorFilter) => (v === 'all' ? f.events.length : f.events.filter((e) => e.actorType === v).length)
  // Reversed before the (stable) sort, so of two events at the same time the one added later comes first:
  // every change made in this tab is stamped NOW, and one action can add two events.
  const rows = f.events
    .filter((e) => filter === 'all' || e.actorType === filter)
    .reverse()
    .sort((a, b) => b.at.localeCompare(a.at))

  return (
    <SectionCard
      title="Activity"
      meta={f.events.length}
      flush
    >
      <div className="finding-activity overflow-x-auto px-card pt-4">
        <Segmented label="Show activity by" options={ACTOR_FILTERS.map((a) => ({ ...a, count: count(a.value) }))} value={filter} onChange={setFilter} />
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-1 px-card py-8 text-center text-sm text-fg-muted">
          {ACTOR_EMPTY[filter]}
          {filter !== 'all' && <TextButton onClick={() => setFilter('all')}>Show all activity</TextButton>}
        </div>
      ) : (
        <ol className="flex flex-col px-card py-4">
          {rows.map((e) => (
            <li key={e.id} className="group relative pb-5 text-sm last:pb-0">
              <span aria-hidden className="absolute top-6 bottom-0 left-3 border-l border-line group-last:hidden" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Actor event={e} />
                <time className="ml-auto text-xs text-fg-muted tnum" dateTime={e.at} title={formatFullDate(e.at)}>
                  {formatShortDate(e.at)}, {formatClock(e.at)}
                </time>
              </div>
              <div className="mt-1 pl-8">
                <Change event={e} />
                {e.note && <p className="mt-1 text-fg-muted">{e.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  )
}

function Actor({ event: e }: { event: FindingEvent }) {
  const user = useActor(e.actorId, e.actor)
  const mark: Record<FindingEvent['actorType'], ReactNode> = {
    user: user ? <Avatar user={user} /> : <IconMark icon={ShieldHalf} />,
    system: <img src="/vigiliaboard.svg" alt="" className="size-6 shrink-0" />,
    engine: <IconMark icon={Bot} />,
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      {mark[e.actorType]}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <span className="max-w-full truncate text-sm font-strong" title={e.actor}>{e.actor}</span>
        <span className="text-xs text-fg-subtle">{ACTOR_KIND[e.actorType]}</span>
      </div>
    </div>
  )
}

function IconMark({ icon: Icon }: { icon: typeof Bot }) {
  return (
    <span aria-hidden className="inline-flex size-6 shrink-0 items-center justify-center rounded-pill bg-raised text-fg-muted">
      <Icon className="size-icon" />
    </span>
  )
}

function Change({ event }: { event: FindingEvent }) {
  const c = describeEvent(event)
  switch (c.kind) {
    case 'line':
      return <span>{c.text}</span>
    case 'kept':
      return (
        <span>
          <span className="text-fg-muted">{c.axis}</span> kept at <span className="font-medium">{c.value}</span>
        </span>
      )
    case 'move':
      return (
        <span>
          <span className="text-fg-muted">{c.axis}</span> {c.from && <span>{c.from} → </span>}
          <span className="font-medium">{c.to}</span>
        </span>
      )
  }
}

// ── Technical analysis ──────────────────────────────────────────────────────

interface Block {
  title: string
  body: ReactNode
}

const prose = (text: string) => <p className="max-w-3xl">{text}</p>
const filled = (items: readonly string[] | undefined): items is readonly string[] => !!items && items.length > 0

/** The analysis blocks this finding has data for, in reading order. Validation and confidence are always there. */
export function analysisBlocks(f: Finding): Block[] {
  const a = f.analysis
  const v = f.validation
  const blocks: (Block | false | '' | undefined)[] = [
    a?.rootCause && { title: 'Root cause', body: prose(a.rootCause) },
    a?.impact && { title: 'Impact', body: prose(a.impact) },
    filled(a?.preconditions) && { title: 'Preconditions', body: <Bullets items={a.preconditions} /> },
    a && {
      title: 'Reachability',
      body: (
        <KeyValueTable
          caption="Reachability"
          rows={[
            { label: 'Attacker', value: a.reachability.attacker },
            { label: 'Entry point', value: a.reachability.entrypoint },
            { label: 'Preconditions', value: a.reachability.preconditions },
            { label: 'Source', value: a.reachability.source },
            { label: 'Sink', value: a.reachability.sink },
            { label: 'Outcome', value: a.reachability.outcome },
          ].filter((r) => r.value)}
        />
      ),
    },
    a && a.dataFlow.length > 0 && {
      title: 'Data flow',
      body: (
        <div className="overflow-x-auto rounded-md border border-line">
          <Table columns={['Step', 'Location', 'Detail']} caption="Data flow">
            {a.dataFlow.map((d) => (
              <Row key={`${d.step}-${d.location}`}>
                <Cell className="w-0 text-sm font-medium whitespace-nowrap">{d.step}</Cell>
                <Cell className="w-0 font-mono text-xs whitespace-nowrap">{d.location}</Cell>
                <Cell className="text-sm text-fg-muted">{d.detail}</Cell>
              </Row>
            ))}
          </Table>
        </div>
      ),
    },
    filled(a?.reviewChecklist) && { title: 'Review checklist', body: <Bullets items={a.reviewChecklist} ordered /> },
    filled(a?.blindSpots) && { title: 'Blind spots', body: <Bullets items={a.blindSpots} /> },
    filled(a?.existingControls) && { title: 'Existing controls', body: <Bullets items={a.existingControls} /> },
    a?.likelihoodNote && { title: 'Likelihood', body: prose(a.likelihoodNote) },
    filled(a?.limitations) && { title: 'Limitations', body: <Bullets items={a.limitations} /> },
    a && {
      title: 'Remediation',
      body: (
        <div className="flex flex-col gap-2">
          {prose(a.remediation.summary)}
          <KeyValueTable
            caption="Remediation"
            rows={[
              filled(a.remediation.tests) && { label: 'Remediation tests', value: <Bullets items={a.remediation.tests} /> },
              filled(a.remediation.preventiveControls) && { label: 'Preventive controls', value: <Bullets items={a.remediation.preventiveControls} /> },
            ].filter((r) => r !== false)}
          />
        </div>
      ),
    },
    {
      title: 'Validation and confidence',
      body: (
        <KeyValueTable
          caption="Validation and confidence"
          rows={[
            { label: 'Validation status', value: VALIDATION_LABEL[v.status] },
            { label: 'Method', value: VALIDATION_METHOD_LABEL[v.method] },
            v.summary && { label: 'Summary', value: v.summary },
            filled(v.assertions) && { label: 'Assertions', value: <Bullets items={v.assertions} /> },
            filled(v.counterEvidence) && { label: 'Counter-evidence', value: <Bullets items={v.counterEvidence} /> },
            filled(v.limitations) && { label: 'Limitations', value: <Bullets items={v.limitations} /> },
            // The analysis note already opens with the level ("High. Two engines …").
            { label: 'Confidence', value: a?.confidenceNote ?? [LEVEL_LABEL[f.confidence.level], f.confidence.rationale].filter(Boolean).join('. ') },
          ].filter((r) => !!r)}
        />
      ),
    },
  ]
  return blocks.filter((b): b is Block => !!b)
}

export function TechnicalAnalysis({ blocks }: { blocks: readonly Block[] }) {
  return (
    <div className="flex flex-col gap-5 text-sm text-fg">
      {blocks.map((b) => (
        <div key={b.title}>
          <BlockHeading>{b.title}</BlockHeading>
          {b.body}
        </div>
      ))}
    </div>
  )
}

// ── Source evidence ─────────────────────────────────────────────────────────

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
