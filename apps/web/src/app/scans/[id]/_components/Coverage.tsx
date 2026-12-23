import { Ban } from 'lucide-react'
import { isActive } from '@/data/live'
import type { Scan } from '@/data/types'
import { ExpandableCard } from '@/components/ExpandableCard'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { PathText } from '@/components/PathText'
import { formatClock, formatFullDate, plural } from '@/lib/format'
import { Quiet } from './Quiet'

export function Coverage({ scan }: { scan: Scan }) {
  const { coverage: c } = scan
  const rows = [
    ...c.unfinished.map((u) => ({ ...u, kind: 'Not reviewed' })),
    ...c.excluded.map((e) => ({ ...e, kind: 'Excluded' })),
  ]
  return (
    <ExpandableCard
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
          <DataTable columns={['Path', 'What happened', 'Why']} caption="Paths the scan did not cover">
            {rows.map((r) => (
              <TableRow key={`${r.kind}:${r.path}`}>
                <TableCell className="whitespace-normal font-mono text-xs text-fg">{r.path}</TableCell>
                <TableCell className="text-sm whitespace-nowrap text-fg-muted">{r.kind}</TableCell>
                <TableCell className="whitespace-normal text-sm text-fg-muted">{r.reason}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        </div>
      )}
    </ExpandableCard>
  )
}

export function Denials({ scan }: { scan: Scan }) {
  return (
    <ExpandableCard title="Denied operations" meta={plural(scan.denials.length, 'denial')} defaultOpen>
      {scan.denials.length === 0 ? (
        <Quiet>The engine asked for nothing outside the scan’s limits.</Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <DataTable columns={['Time', 'Tool', 'Target', 'Why it was denied']} caption="Operations Vigilia Board refused during the scan">
            {scan.denials.map((d) => (
              <TableRow key={`${d.at}:${d.target}`}>
                <TableCell className="text-sm whitespace-nowrap text-fg-muted tnum">
                  <time dateTime={d.at} title={formatFullDate(d.at)}>
                    {formatClock(d.at)}
                  </time>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <span className="inline-flex items-center gap-1 rounded-sm bg-raised px-1.5 py-0.5 font-mono text-xs text-fg">
                    <Ban aria-hidden className="size-3 text-fg-subtle" />
                    {d.tool}
                  </span>
                </TableCell>
                <TableCell className="whitespace-normal font-mono text-xs text-fg">
                  <PathText path={d.target} />
                </TableCell>
                <TableCell className="whitespace-normal text-sm text-fg-muted">{d.reason}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        </div>
      )}
    </ExpandableCard>
  )
}
