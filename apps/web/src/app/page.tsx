import { Link, useSearchParams } from 'react-router'
import { ArrowUpRight, GitPullRequest, Inbox, ListChecks, Plus, Radar, ShieldAlert, TriangleAlert } from 'lucide-react'
import { NOW, repositories, repositoryById } from '@/data/base'
import { SEVERITIES } from '@/data/display'
import { useLiveScans } from '@/data/live'
import { openBySeverity } from '@/data/metrics'
import { useFindings, useFixes } from '@/data/store'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatZonedClock, plural } from '@/lib/format'
import { inScope, useRepoScope } from '@/lib/scope'
import { useAppHref, useNewScanPanel, useUpdateParams } from '@/lib/url'
import { FindingStatusSection } from './_components/overview/FindingStatus'
import { DEFAULT_PERIOD, activeScans, decisions, parsePeriod } from './_lib/overview'
import { PriorityFindingsSection } from './_components/overview/PriorityFindings'
import { SeverityRing } from './_components/overview/SeverityRing'
import { Trend } from './_components/overview/Trend'
import './overview.css'

export default function OverviewPage() {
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
          <Link to={href('/findings')} className={buttonVariants()}><ListChecks className="size-icon" />Review findings</Link>
        )}
      </header>
      <nav className="metric-grid" aria-label="Finding queues">
        {metrics.map(({ label, value, icon: Icon, to, tone }) => (
          <Link key={label} to={href(to)} className="metric group rounded-xl bg-card ring-1 ring-foreground/10 hover:ring-primary">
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
        <Link to={href('/scans?status=running,queued')} title={active.map((s) => s.name).join(', ')} className={buttonVariants({ variant: 'outline' })}>
          <Radar className="size-icon text-success" />{plural(active.length, 'active scan')}
        </Link>
      )}
      <Button onClick={onNewScan}><Plus className="size-icon" />New scan</Button>
    </div>
  )
}
