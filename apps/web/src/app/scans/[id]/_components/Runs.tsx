import { EFFORT_LABEL, RUN_STATUS } from '@/data/display'
import { isActive } from '@/data/live'
import type { EngineRun, Scan } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { ExpandableCard } from '@/components/ExpandableCard'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { formatClock, formatDuration, formatUsd, plural } from '@/lib/format'
import { Quiet } from './Quiet'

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

export function Runs({ scan, now }: { scan: Scan; now: number }) {
  const running = scan.runs.filter((r) => r.status === 'running').length
  const queued = scan.runs.filter((r) => r.status === 'queued').length
  const meta = [plural(scan.runs.length, 'run'), running > 0 && `${running} running`, queued > 0 && `${queued} queued`].filter(Boolean).join(' · ')
  return (
    <ExpandableCard title="Engine runs" meta={meta} defaultOpen={isActive(scan)}>
      {scan.runs.length === 0 ? (
        <Quiet>No engine has run yet.</Quiet>
      ) : (
        <div className="-m-card overflow-x-auto">
          <DataTable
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
              <TableRow key={r.id}>
                <TableCell className="whitespace-normal text-sm text-fg-muted">{STAGE_LABEL[r.stage]}</TableCell>
                {waiting.length > 0 ? (
                  <TableCell className="whitespace-normal text-sm text-fg-muted" title={[r, ...waiting].map((w) => w.subject).join('\n')}>
                    {r.subject} and {plural(waiting.length, 'more', 'more')}, waiting for a free slot
                  </TableCell>
                ) : (
                  <TableCell className={r.stage === 'discover' ? 'font-mono text-xs text-fg' : 'text-sm text-fg'} title={r.id}>
                    {r.subject}
                  </TableCell>
                )}
                <TableCell className="whitespace-normal text-sm text-fg-muted">{EFFORT_LABEL[r.effort]}</TableCell>
                <TableCell className="whitespace-normal">
                  <div className="flex flex-col items-start gap-1">
                    <ToneBadge tone={RUN_STATUS[r.status].tone}>{RUN_STATUS[r.status].label}</ToneBadge>
                    {r.terminalReason && <span className="text-xs text-fg-subtle">{r.terminalReason}</span>}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-fg-muted tnum">{r.startedAt ? formatClock(r.startedAt) : '–'}</TableCell>
                <TableCell className="text-right text-sm whitespace-nowrap text-fg-muted tnum">
                  {r.durationSec !== null ? formatDuration(r.durationSec) : r.status === 'running' && r.startedAt ? formatDuration((now - Date.parse(r.startedAt)) / 1000) : '–'}
                </TableCell>
                <TableCell className="text-right text-sm whitespace-nowrap tnum">
                  {r.status === 'running' || r.status === 'queued' ? (
                    <span className="text-fg-subtle">–</span>
                  ) : (
                    <span className={r.costUsd === null ? 'text-fg-muted' : 'text-fg'}>{formatUsd(r.costUsd)}</span>
                  )}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap text-fg-muted">{r.outputVia ? OUTPUT_LABEL[r.outputVia] : '–'}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        </div>
      )}
    </ExpandableCard>
  )
}
