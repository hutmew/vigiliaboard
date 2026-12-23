import { Card } from '@/components/ui/card'
import { useSearchParams } from 'react-router'
import { CalendarDays } from 'lucide-react'
import { SEVERITIES } from '@/data/display'
import { newVsFixed } from '@/data/metrics'
import type { Finding } from '@/data/types'
import { LineChart } from '@/app/_components/overview/LineChart'
import { chartColor } from '@/components/charts/colors'
import { DropdownMenu } from '@/components/menu'
import { formatShortDate } from '@/lib/format'
import { useUpdateParams } from '@/lib/url'
import { snapshots } from '../../_lib/history'

const WINDOWS = [7, 14, 30]
export function Trend({ findings, scope, total, priority }: { findings: Finding[]; scope: string | null; total: number; priority: number }) {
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
    <Card role="region" className="min-w-0 gap-0 p-card" aria-label="Finding trends">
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
    </Card>
  )
}
