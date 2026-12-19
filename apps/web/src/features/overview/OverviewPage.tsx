import { Link, useSearchParams } from 'react-router'
import { ArrowUpRight, CalendarDays, GitPullRequest, Inbox, ListChecks, Plus, Radar, ShieldAlert, TriangleAlert } from 'lucide-react'
import { NOW, repositories, repositoryById } from '@/data/base'
import { SEVERITIES } from '@/data/display'
import { useLiveScans } from '@/data/live'
import { newVsFixed, openBySeverity } from '@/data/metrics'
import { useFindings, useFixes } from '@/data/store'
import type { Finding } from '@/data/types'
import { LineChart, chartColor } from '@/components/charts'
import { DropdownMenu } from '@/components/menu'
import { Button, ButtonLink } from '@/components/ui'
import { formatShortDate, formatZonedClock, plural } from '@/lib/format'
import { inScope, useRepoScope } from '@/lib/scope'
import { useAppHref, useNewScanPanel, useUpdateParams } from '@/lib/url'
import { FindingStatusSection } from './FindingStatus'
import { DEFAULT_PERIOD, activeScans, decisions, parsePeriod } from './model'
import { PriorityFindingsSection } from './PriorityFindings'
import { SeverityRing } from './SeverityRing'
import { snapshots } from './history'
import './overview.css'

export function OverviewPage() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const scope = useRepoScope()
  const findings = inScope(useFindings(), scope)
  const fixes = inScope(useFixes(), scope)
  const counts = decisions(findings, fixes)
  const open = openBySeverity(findings)
  const total = SEVERITIES.reduce((n, s) => n + open[s], 0)
  const priority = open.critical + open.high
  const href = useAppHref()
  const panel = useNewScanPanel()
  const metrics = [
    { label: 'Open findings', value: total, icon: ShieldAlert, to: '/findings', tone: 'accent' },
    { label: 'Critical & high', value: priority, icon: TriangleAlert, to: '/findings?severity=critical,high', tone: 'danger' },
    { label: 'Needs triage', value: counts.untriaged, icon: Inbox, to: '/findings?status=new', tone: 'warning' },
    { label: 'Fixes to review', value: counts.fixesToReview, icon: GitPullRequest, to: '/fixes?status=proposed', tone: 'success' },
  ] as const
  return (
    <div className="overview flex flex-col gap-section">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-heading tracking-heading">Overview</h1>
          <p className="mt-1 text-sm text-fg-subtle">
            {scope ? repositoryById(scope)?.fullName : plural(repositories.length, 'repository', 'repositories')}
            <span className="mx-2">·</span>Updated {formatZonedClock(NOW)}
          </p>
        </div>
        {panel ? (
          <ScanActions scope={scope} onNewScan={() => panel.show()} />
        ) : (
          <ButtonLink kind="primary" to={href('/findings')}><ListChecks className="size-icon" />Review findings</ButtonLink>
        )}
      </header>
      <nav className="metric-grid" aria-label="Finding queues">
        {metrics.map(({ label, value, icon: Icon, to, tone }) => (
          <Link key={label} to={href(to)} className="metric surface-card group">
            <span className="metric-icon" data-tone={tone}><Icon className="size-5" /></span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-medium text-fg-muted">{label}</span>
              <strong className="metric-value tnum">{value}</strong>
            </span>
            <ArrowUpRight className="metric-arrow size-4 text-fg-subtle group-hover:text-accent-fg" />
          </Link>
        ))}
      </nav>
      <div className="overview-charts">
        <Trend findings={findings} scope={scope} total={total} priority={priority} />
        <SeverityRing counts={open} total={total} />
      </div>
      <PriorityFindingsSection findings={findings} />
      <FindingStatusSection findings={findings} period={parsePeriod(sp.get('period'))}
        onPeriod={(p) => update({ period: p === DEFAULT_PERIOD ? null : p })} />
    </div>
  )
}

function ScanActions({ scope, onNewScan }: { scope: string | null; onNewScan: () => void }) {
  const href = useAppHref()
  const active = activeScans(inScope(useLiveScans().scans, scope))
  return (
    <div className="flex items-center gap-2.5">
      {active.length > 0 && (
        <ButtonLink to={href('/scans?status=running,queued')} title={active.map((s) => s.name).join(', ')}>
          <Radar className="size-icon text-success" />{plural(active.length, 'active scan')}
        </ButtonLink>
      )}
      <Button kind="primary" onClick={onNewScan}><Plus className="size-icon" />New scan</Button>
    </div>
  )
}

const WINDOWS = [7, 14, 30]
function Trend({ findings, scope, total, priority }: { findings: Finding[]; scope: string | null; total: number; priority: number }) {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const days = WINDOWS.find((n) => n === Number(sp.get('days'))) ?? 30
  const activity = sp.get('trend') === 'activity'
  const history = snapshots(scope, days, { open: total, priority })
  const daily = newVsFixed(findings, days, SEVERITIES)
  const series = activity
    ? [{ label: 'New', values: daily.map((d) => d.new) }, { label: 'Fixed', values: daily.map((d) => d.fixed) }]
    : [{ label: 'Open', values: history.map((d) => d.open) }, { label: 'Critical & high', values: history.map((d) => d.priority) }]
  return (
    <section className="surface-card min-w-0 p-card" aria-label="Finding trends">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-heading tracking-heading">Finding trends</h2>
        <DropdownMenu label={`Last ${days} days`} icon={CalendarDays}
          items={[
            ...WINDOWS.map((n) => ({ label: `Last ${n} days`, checked: n === days, onSelect: () => update({ days: n === 30 ? null : String(n) }) })),
            { separator: true }, { heading: 'Metric' },
            { label: 'Open by day', checked: !activity, onSelect: () => update({ trend: null }) },
            { label: 'New vs fixed', checked: activity, onSelect: () => update({ trend: 'activity' }) },
          ]} />
      </div>
      <LineChart key={days} label="Findings by day" height={185} x={history.map((d) => d.date)} formatX={formatShortDate}
        series={series.map((s, i) => ({ ...s, key: s.label, color: chartColor(i) }))} />
    </section>
  )
}
