import { Card } from '@/components/ui/card'
import { engineModelLabel } from '@/data/base'
import { useUsers } from '@/data/profile'
import { LEVEL_LABEL } from '@/data/display'
import type { Finding, Level } from '@/data/types'
import { SeverityBadge } from '@/components/badges'
import { DropdownMenu } from '@/components/menu'
import { UserAvatar } from '@/components/UserAvatar'
import { formatShortDate, plural } from '@/lib/format'
import { ownerItems, statusItems, workflowText } from '../_lib/workflow'
import { RailRow } from './RailRow'

/** Severity, confidence and likelihood with their reasons; Status and Owner, which a person sets here; and the engines that reported it. */
export function FindingProperties({ finding: f, onClose }: { finding: Finding; onClose: () => void }) {
  const users = useUsers()
  const owner = users.find((u) => u.id === f.state.ownerId)
  const observedBy = groupObservers(f)
  return (
    <Card role="complementary" aria-label="Finding properties" className="w-72 shrink-0 divide-y divide-line gap-0 py-0">
      <RailRow label="Status">
        <DropdownMenu label={workflowText(f)} items={statusItems(f, onClose)} align="start" />
        {f.state.workflow === 'closed' && f.state.closeNote && <Reason text={f.state.closeNote} />}
      </RailRow>
      <RailRow label="Owner">
        <div className="flex max-w-full items-center gap-2">
          {owner && <UserAvatar user={owner} />}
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
    </Card>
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
