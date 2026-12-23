import { Link } from 'react-router'
import { MATCH_BASIS_LABEL, SEVERITIES, SEVERITY_LABEL } from '@/data/display'
import { isActive } from '@/data/live'
import { useFindings } from '@/data/store'
import type { Finding, Scan } from '@/data/types'
import { FindingStatus, SeverityBadge } from '@/components/badges'
import { ExpandableCard } from '@/components/ExpandableCard'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { PathText } from '@/components/PathText'
import { plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import { Quiet } from './Quiet'

const SEVERITY_RANK = Object.fromEntries(SEVERITIES.map((s, i) => [s, i])) as Record<Finding['severity']['level'], number>

export function ObservedFindings({ scan }: { scan: Scan }) {
  const observed = useFindings().flatMap((f) => {
    const o = f.observations.find((x) => x.scanId === scan.id)
    return o ? [{ finding: f, observation: o }] : []
  })
  const href = useAppHref()
  observed.sort((a, b) => SEVERITY_RANK[a.finding.severity.level] - SEVERITY_RANK[b.finding.severity.level] || a.finding.id.localeCompare(b.finding.id))
  return (
    <ExpandableCard title="Findings from this scan" meta={isActive(scan) ? undefined : plural(observed.length, 'finding')} defaultOpen>
      {observed.length === 0 ? (
        <Quiet>
          {isActive(scan)
            ? `Findings are confirmed when the scan finishes. ${plural(scan.candidatesCount, 'candidate')} so far.`
            : 'This scan reported no findings.'}
        </Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <DataTable columns={['Severity', 'Finding', 'Location', 'Matched by', 'Status']} caption="Findings this scan observed">
            {observed.map(({ finding: f, observation: o }) => (
              <TableRow key={f.id}>
                <TableCell className="w-0">
                  <SeverityBadge severity={f.severity.level} />
                </TableCell>
                <TableCell className="whitespace-normal min-w-col-finding">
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
                </TableCell>
                <TableCell className="whitespace-normal font-mono text-xs text-fg-muted">
                  <PathText path={o.location.path} />
                  <span className="whitespace-nowrap">
                    :{o.location.startLine}–{o.location.endLine}
                  </span>
                </TableCell>
                <TableCell className="text-sm whitespace-nowrap text-fg-muted" title={o.matchKey}>
                  {MATCH_BASIS_LABEL[o.matchBasis]}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <FindingStatus finding={f} />
                </TableCell>
              </TableRow>
            ))}
          </DataTable>
        </div>
      )}
    </ExpandableCard>
  )
}
