import { Card } from '@/components/ui/card'
import type { ReactNode } from 'react'
import { engineById, modelLabel } from '@/data/base'
import { COST_SOURCE_LABEL, EFFORT_LABEL } from '@/data/display'
import type { Scan } from '@/data/types'
import { PathText } from '@/components/PathText'
import { formatUsd } from '@/lib/format'
import { DayClock, Initiator } from '@/features/scans/parts'

export function ScanDetails({ scan }: { scan: Scan }) {
  const engine = engineById(scan.engine)
  return (
    <Card role="complementary" aria-label="Scan details" className="shrink-0 gap-0 xl:w-64 p-card">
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
    </Card>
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
