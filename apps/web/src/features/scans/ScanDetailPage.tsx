import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Ban, CircleExclamationPoint, FileCode, Info, OctagonX, RotateCcw, TriangleExclamationPoint } from 'lucide-react'
import { engineById, modelLabel, repositoryById } from '@/data/base'
import { COST_SOURCE_LABEL, EFFORT_LABEL, MATCH_BASIS_LABEL, RUN_STATUS, SCAN_METHOD_LABEL, SCAN_STATUS, SEVERITIES, SEVERITY_LABEL, type Tone } from '@/data/display'
import { isActive, useLiveScan } from '@/data/live'
import { useFindings } from '@/data/store'
import type { EngineRun, Finding, Observation, Scan } from '@/data/types'
import { FindingStatus, SeverityBadge, ToneBadge } from '@/components/badges'
import { Collapsible } from '@/components/collapsible'
import { NotFound, PageHeader, SectionCard } from '@/components/page'
import { Cell, Row, Table } from '@/components/table'
import { Button, PathText, TextLink } from '@/components/ui'
import { cn } from '@/lib/cn'
import { formatClock, formatDuration, formatFullDate, formatUsd, plural } from '@/lib/format'
import { useAppHref, useNewScanPanel } from '@/lib/url'
import { elapsedSec } from './model'
import { PhaseBand } from './PhaseBand'
import { DayClock, Initiator, Quiet, ScanState } from './parts'

/**
 * The /scans/:id route: the phase band and what the scan has done so far,
 * the findings it observed, its engine runs, what it could not cover and
 * what it was refused, with its settings in a rail. A running scan moves on
 * while the page is open.
 */
export function ScanDetailPage() {
  const { id } = useParams()
  const { scan, now } = useLiveScan(id)
  const findings = useFindings()
  const href = useAppHref()
  const newScan = useNewScanPanel()
  if (!scan) return <NotFound what="This scan" />

  const active = isActive(scan)
  const repo = repositoryById(scan.repositoryId)
  const observed = findings.flatMap((f) => {
    const o = f.observations.find((x) => x.scanId === scan.id)
    return o ? [{ finding: f, observation: o }] : []
  })

  return (
    <div className="flex flex-col gap-section">
      <PageHeader
        title={scan.name}
        aside={<ScanState scan={scan} />}
        description={
          <>
            {repo?.fullName ?? scan.repositoryId} · <span className="font-mono">{`${scan.branch}@${scan.commitSha}`}</span> · {SCAN_METHOD_LABEL[scan.method]} ·{' '}
            <span className="font-mono">{scan.id}</span>
            {!newScan && ' · Sample activity'}
          </>
        }
        actions={
          newScan && !active && (
            <Button onClick={() => newScan.show(scan.id)}>
              <RotateCcw className="size-icon" />
              Run again
            </Button>
          )
        }
      />

      {scan.error && (
        <Callout tone={SCAN_STATUS[scan.status].tone}>
          <p className="text-fg">{scan.error}</p>
          {newScan && scan.status === 'failed' && (
            <TextLink to={href('/settings/engines')} className="text-sm">
              Check engine sign-in
            </TextLink>
          )}
        </Callout>
      )}

      <div className="flex flex-col items-stretch gap-section xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-section">
          <Progress scan={scan} now={now} />
          {active && scan.status !== 'queued' && <RecentFiles scan={scan} />}
          <ObservedFindings scan={scan} observed={observed} />
          <Runs scan={scan} now={now} />
          <Coverage scan={scan} />
          <Denials scan={scan} />
        </div>
        <ScanDetails scan={scan} />
      </div>
    </div>
  )
}

// ── Progress ────────────────────────────────────────────────────────────────

function Progress({ scan, now }: { scan: Scan; now: number }) {
  const active = isActive(scan)
  const time =
    scan.status === 'queued'
      ? { label: 'Waiting', value: formatDuration(Math.max(0, (now - Date.parse(scan.queuedAt)) / 1000)), note: `Queued at ${formatClock(scan.queuedAt)}` }
      : active
        ? { label: 'Elapsed', value: formatDuration(elapsedSec(scan, now)), note: scan.startedAt ? `Started at ${formatClock(scan.startedAt)}` : '' }
        : { label: 'Duration', value: scan.durationSec === null ? '–' : formatDuration(scan.durationSec), note: scan.finishedAt ? `Ended at ${formatClock(scan.finishedAt)}` : '' }
  const counted = scan.coverage.totalFiles > 0
  const unanalysed = scan.analyzeTotal - scan.analyzed
  const discovered = scan.status !== 'queued' && scan.status !== 'preparing'

  return (
    <section aria-label="Progress" className="surface-card">
      <div className="p-card">
        <PhaseBand scan={scan} now={now} />
      </div>
      <dl className="grid grid-cols-2 border-t md:grid-cols-5 border-line">
        <Stat label={time.label} value={time.value} note={time.note} />
        <Stat
          label="Candidates"
          value={discovered ? scan.candidatesCount : '–'}
          note={!discovered ? 'Raised during discovery' : active ? 'So far, provisional' : unanalysed > 0 ? `${unanalysed} not analysed` : 'All analysed'}
        />
        <Stat
          label="Findings"
          value={scan.findingsCount ?? '–'}
          note={scan.findingsCount === null ? 'When the scan finishes' : 'Confirmed by this scan'}
        />
        <Stat
          label={active ? 'Cost so far' : 'Cost'}
          value={formatUsd(scan.costUsd)}
          muted={scan.costUsd === null}
          note={scan.budgetUsd === null ? 'No budget limit' : `of ${formatUsd(scan.budgetUsd)} budget`}
        />
        <Stat
          label="Files reviewed"
          value={counted ? scan.coverage.reviewedFiles : '–'}
          note={counted ? `of ${scan.coverage.totalFiles} in scope` : 'Counted after preparing'}
        />
      </dl>
      {scan.warnings.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-line px-card py-2.5">
          {scan.warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 text-xs text-fg-muted">
              <Info aria-hidden className="mt-px size-icon shrink-0 text-fg-subtle" />
              {w}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Stat({ label, value, note, muted = false }: { label: string; value: ReactNode; note: string; muted?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-l border-line px-card py-3 first:border-l-0">
      <dt className="label-caps">{label}</dt>
      <dd className={cn('text-lg font-heading tracking-heading tnum', muted ? 'text-fg-muted' : 'text-fg')}>{value}</dd>
      <dd className="text-xs text-fg-subtle">{note}</dd>
    </div>
  )
}

function RecentFiles({ scan }: { scan: Scan }) {
  return (
    <SectionCard title="Recently read" aside={scan.recentFiles.length > 0 && 'Newest first'} flush>
      {scan.recentFiles.length === 0 ? (
        <div className="px-card py-3">
          <Quiet>Files appear here once discovery starts.</Quiet>
        </div>
      ) : (
        <ol className="flex flex-col py-1.5">
          {scan.recentFiles.map((path, i) => (
            <li key={path} className={cn('flex items-center gap-2 px-card py-1 font-mono text-xs', i === 0 ? 'text-fg' : 'text-fg-muted')}>
              <FileCode aria-hidden className="size-icon shrink-0 text-fg-subtle" />
              <span className="truncate">{path}</span>
              {i === 0 && <span className="ml-auto font-sans text-xs text-accent-fg">Reading</span>}
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  )
}

// ── Findings ────────────────────────────────────────────────────────────────

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Finding['severity']['level'], number>

function ObservedFindings({ scan, observed }: { scan: Scan; observed: { finding: Finding; observation: Observation }[] }) {
  const href = useAppHref()
  const sorted = [...observed].sort((a, b) => SEVERITY_RANK[a.finding.severity.level] - SEVERITY_RANK[b.finding.severity.level] || a.finding.id.localeCompare(b.finding.id))
  return (
    <Collapsible title="Findings from this scan" meta={isActive(scan) ? undefined : plural(observed.length, 'finding')} defaultOpen>
      {sorted.length === 0 ? (
        <Quiet>
          {isActive(scan)
            ? `Findings are confirmed when the scan finishes. ${plural(scan.candidatesCount, 'candidate')} so far.`
            : 'This scan reported no findings.'}
        </Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <Table columns={['Severity', 'Finding', 'Location', 'Matched by', 'Status']} caption="Findings this scan observed">
            {sorted.map(({ finding: f, observation: o }) => (
              <Row key={f.id}>
                <Cell className="w-0">
                  <SeverityBadge severity={f.severity.level} />
                </Cell>
                <Cell className="min-w-col-finding">
                  <Link to={href(`/findings/${f.id}`)} className="font-medium text-fg hover:underline">
                    {f.title}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
                    <span className="font-mono">{f.id}</span>
                    {o.reportedSeverity !== f.severity.level && (
                      <>
                        <span aria-hidden>·</span>
                        <span>Reported as {SEVERITY_LABEL[o.reportedSeverity]}</span>
                      </>
                    )}
                  </div>
                </Cell>
                <Cell className="font-mono text-xs text-fg-muted">
                  <PathText path={o.location.path} />
                  <span className="whitespace-nowrap">
                    :{o.location.startLine}–{o.location.endLine}
                  </span>
                </Cell>
                <Cell className="text-sm whitespace-nowrap text-fg-muted" title={o.matchKey}>
                  {MATCH_BASIS_LABEL[o.matchBasis]}
                </Cell>
                <Cell>
                  <FindingStatus finding={f} />
                </Cell>
              </Row>
            ))}
          </Table>
        </div>
      )}
    </Collapsible>
  )
}

// ── Engine runs ─────────────────────────────────────────────────────────────

const STAGE_LABEL: Record<EngineRun['stage'], string> = { discover: 'Discover', analyze: 'Analyze', finalize: 'Finalize' }
const OUTPUT_LABEL = { structured_output: 'Structured output', json_block: 'JSON block' } as const

/** A run, or several queued runs of one stage in a row, shown as one line. */
type RunRow = { run: EngineRun; waiting: EngineRun[] }

function rowsOf(runs: readonly EngineRun[]): RunRow[] {
  const rows: RunRow[] = []
  for (const run of runs) {
    const last = rows.at(-1)
    if (run.status === 'queued' && last?.run.status === 'queued' && last.run.stage === run.stage) last.waiting.push(run)
    else rows.push({ run, waiting: [] })
  }
  return rows
}

function Runs({ scan, now }: { scan: Scan; now: number }) {
  const running = scan.runs.filter((r) => r.status === 'running').length
  const queued = scan.runs.filter((r) => r.status === 'queued').length
  const meta = [plural(scan.runs.length, 'run'), running > 0 && `${running} running`, queued > 0 && `${queued} queued`].filter(Boolean).join(' · ')
  return (
    <Collapsible title="Engine runs" meta={meta} defaultOpen={isActive(scan)}>
      {scan.runs.length === 0 ? (
        <Quiet>No engine has run yet.</Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <Table
            caption="Engine runs"
            columns={[
              'Stage',
              'Subject',
              'Effort',
              'Status',
              'Started',
              { label: 'Duration', align: 'right' },
              { label: 'Cost', align: 'right' },
              'Output',
            ]}
          >
            {rowsOf(scan.runs).map(({ run: r, waiting }) => (
              <Row key={r.id}>
                <Cell className="text-sm text-fg-muted">{STAGE_LABEL[r.stage]}</Cell>
                {waiting.length > 0 ? (
                  <Cell className="text-sm text-fg-muted" title={[r, ...waiting].map((w) => w.subject).join('\n')}>
                    {r.subject} and {plural(waiting.length, 'more', 'more')}, waiting for a free slot
                  </Cell>
                ) : (
                  <Cell className={r.stage === 'discover' ? 'font-mono text-xs text-fg' : 'text-sm text-fg'} title={r.id}>
                    {r.subject}
                  </Cell>
                )}
                <Cell className="text-sm text-fg-muted">{EFFORT_LABEL[r.effort]}</Cell>
                <Cell>
                  <div className="flex flex-col items-start gap-1">
                    <ToneBadge tone={RUN_STATUS[r.status].tone}>{RUN_STATUS[r.status].label}</ToneBadge>
                    {r.terminalReason && <span className="text-xs text-fg-subtle">{r.terminalReason}</span>}
                  </div>
                </Cell>
                <Cell className="text-sm text-fg-muted tnum">{r.startedAt ? formatClock(r.startedAt) : '–'}</Cell>
                <Cell className="text-right text-sm whitespace-nowrap text-fg-muted tnum">
                  {r.durationSec !== null ? formatDuration(r.durationSec) : r.status === 'running' && r.startedAt ? formatDuration((now - Date.parse(r.startedAt)) / 1000) : '–'}
                </Cell>
                <Cell className="text-right text-sm whitespace-nowrap tnum">
                  {r.status === 'running' || r.status === 'queued' ? (
                    <span className="text-fg-subtle">–</span>
                  ) : (
                    <span className={r.costUsd === null ? 'text-fg-muted' : 'text-fg'}>{formatUsd(r.costUsd)}</span>
                  )}
                </Cell>
                <Cell className="text-xs whitespace-nowrap text-fg-muted">{r.outputVia ? OUTPUT_LABEL[r.outputVia] : '–'}</Cell>
              </Row>
            ))}
          </Table>
        </div>
      )}
    </Collapsible>
  )
}

// ── Coverage and denials ────────────────────────────────────────────────────

function Coverage({ scan }: { scan: Scan }) {
  const { coverage: c } = scan
  const rows = [
    ...c.unfinished.map((u) => ({ ...u, kind: 'Not reviewed' })),
    ...c.excluded.map((e) => ({ ...e, kind: 'Excluded' })),
  ]
  return (
    <Collapsible
      title="Not covered"
      meta={c.totalFiles > 0 ? `${c.reviewedFiles} of ${c.totalFiles} files reviewed` : undefined}
      defaultOpen
    >
      {rows.length === 0 ? (
        <Quiet>
          {isActive(scan)
            ? 'Nothing so far. Paths the scan cannot finish or leaves out show here.'
            : scan.status === 'completed'
              ? 'Every file in scope was reviewed.'
              : 'The scan reported nothing it left out.'}
        </Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <Table columns={['Path', 'What happened', 'Why']} caption="Paths the scan did not cover">
            {rows.map((r) => (
              <Row key={`${r.kind}:${r.path}`}>
                <Cell className="font-mono text-xs text-fg">{r.path}</Cell>
                <Cell className="text-sm whitespace-nowrap text-fg-muted">{r.kind}</Cell>
                <Cell className="text-sm text-fg-muted">{r.reason}</Cell>
              </Row>
            ))}
          </Table>
        </div>
      )}
    </Collapsible>
  )
}

function Denials({ scan }: { scan: Scan }) {
  return (
    <Collapsible title="Denied operations" meta={plural(scan.denials.length, 'denial')} defaultOpen>
      {scan.denials.length === 0 ? (
        <Quiet>The engine asked for nothing outside the scan’s limits.</Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <Table columns={['Time', 'Tool', 'Target', 'Why it was denied']} caption="Operations Vigilia Board refused during the scan">
            {scan.denials.map((d) => (
              <Row key={`${d.at}:${d.target}`}>
                <Cell className="text-sm whitespace-nowrap text-fg-muted tnum">
                  <time dateTime={d.at} title={formatFullDate(d.at)}>
                    {formatClock(d.at)}
                  </time>
                </Cell>
                <Cell>
                  <span className="inline-flex items-center gap-1 rounded-sm bg-raised px-1.5 py-0.5 font-mono text-xs text-fg">
                    <Ban aria-hidden className="size-3 text-fg-subtle" />
                    {d.tool}
                  </span>
                </Cell>
                <Cell className="font-mono text-xs text-fg">
                  <PathText path={d.target} />
                </Cell>
                <Cell className="text-sm text-fg-muted">{d.reason}</Cell>
              </Row>
            ))}
          </Table>
        </div>
      )}
    </Collapsible>
  )
}

// ── Rail and callout ────────────────────────────────────────────────────────

function ScanDetails({ scan }: { scan: Scan }) {
  const engine = engineById(scan.engine)
  return (
    <aside aria-label="Scan details" className="shrink-0 surface-card xl:w-64 p-card">
      <dl className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-1">
        <Detail label="Engine">
          {engine?.name ?? scan.engine} <span className="text-fg-subtle tnum">{scan.engineVersion}</span>
        </Detail>
        <Detail label="Model">
          {modelLabel(scan.engine, scan.model)} <span className="text-fg-muted">· {EFFORT_LABEL[scan.effort]} effort</span>
        </Detail>
        <Detail label="Scope">
          {scan.scope.kind === 'full' ? (
            'Full repository'
          ) : (
            <ul className="flex flex-col gap-0.5 font-mono text-xs">
              {scan.scope.paths.map((p) => (
                <li key={p}>
                  <PathText path={p} />
                </li>
              ))}
            </ul>
          )}
        </Detail>
        <Detail label="Initiated by">
          <Initiator by={scan.initiatedBy} />
        </Detail>
        <Detail label="Queued">
          <DayClock iso={scan.queuedAt} />
        </Detail>
        <Detail label="Started">{scan.startedAt ? <DayClock iso={scan.startedAt} /> : <span className="text-fg-subtle">Not yet</span>}</Detail>
        <Detail label="Ended">{scan.finishedAt ? <DayClock iso={scan.finishedAt} /> : <span className="text-fg-subtle">Not yet</span>}</Detail>
        <Detail label="Budget">{scan.budgetUsd === null ? <span className="text-fg-muted">No limit</span> : formatUsd(scan.budgetUsd)}</Detail>
        <Detail label="Cost">{COST_SOURCE_LABEL[scan.costSource]}</Detail>
      </dl>
    </aside>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="label-caps">{label}</dt>
      <dd className="text-sm text-fg">{children}</dd>
    </div>
  )
}

const CALLOUT: Partial<Record<Tone, { className: string; icon: typeof OctagonX }>> = {
  danger: { className: 'bg-danger-soft', icon: OctagonX },
  warning: { className: 'bg-warning-soft', icon: TriangleExclamationPoint },
}

/** Why the scan ended early. */
function Callout({ tone, children }: { tone: Tone; children: ReactNode }) {
  const look = CALLOUT[tone] ?? { className: 'bg-neutral-soft', icon: CircleExclamationPoint }
  const Icon = look.icon
  return (
    <section role="note" className={cn('flex items-start gap-3 rounded-lg px-card py-3 text-sm', look.className)}>
      <Icon aria-hidden className="mt-0.5 size-icon shrink-0 text-fg-muted" />
      <div className="flex flex-col items-start gap-1">{children}</div>
    </section>
  )
}
