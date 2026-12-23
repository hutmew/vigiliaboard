import { Ban } from 'lucide-react'
import { isActive } from '@/data/live'
import type { Scan } from '@/data/types'
import { Collapsible } from '@/components/collapsible'
import { Cell, Row, Table } from '@/components/data-table/DataTable'
import { PathText } from '@/components/ui'
import { formatClock, formatFullDate, plural } from '@/lib/format'
import { Quiet } from './Quiet'

export function Coverage({ scan }: { scan: Scan }) {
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

export function Denials({ scan }: { scan: Scan }) {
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
