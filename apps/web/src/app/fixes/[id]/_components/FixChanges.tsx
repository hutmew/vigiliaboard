import { LoaderCircle } from 'lucide-react'
import type { Fix } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { DiffView } from '@/app/fixes/[id]/_components/DiffView'
import { SectionCard } from '@/components/page'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { plural } from '@/lib/format'
import { CHECK_STATUS, checksSummary } from '@/features/fixes/model'

export function FixChanges({ fix }: { fix: Fix }) {
  if (fix.status === 'preparing') return <Preparing />
  return (
    <>
      <ProposedChanges fix={fix} />
      <Checks fix={fix} />
    </>
  )
}

function Preparing() {
  return (
    <SectionCard title="Proposed changes">
      <div data-testid="fix-preparing" className="flex flex-col items-center gap-2 py-10 text-center">
        <LoaderCircle aria-hidden className="size-6 animate-spin text-fg-subtle" />
        <h3 className="text-md font-strong">Preparing the change</h3>
        <p className="max-w-md text-sm text-fg-muted">The diff and the static verification checks appear here when the change is ready.</p>
      </div>
    </SectionCard>
  )
}

function ProposedChanges({ fix }: { fix: Fix }) {
  const additions = fix.files.reduce((n, f) => n + f.additions, 0)
  const deletions = fix.files.reduce((n, f) => n + f.deletions, 0)
  return (
    <SectionCard title="Proposed changes" aside={fix.files.length > 0 && `${plural(fix.files.length, 'file')} · +${additions} −${deletions}`}>
      {fix.files.length > 0 ? <DiffView files={fix.files} /> : <p className="text-sm text-fg-muted">No changes were kept.</p>}
    </SectionCard>
  )
}

function Checks({ fix }: { fix: Fix }) {
  return (
    <SectionCard title="Static verification checks" aside={checksSummary(fix)} flush>
      {fix.checks.length > 0 ? (
        <DataTable className="fix-details" columns={['Result', 'Check', 'Details']} caption="Static verification checks">
          {fix.checks.map((c) => (
            <TableRow key={c.name}>
              <TableCell className="w-0">
                <ToneBadge tone={CHECK_STATUS[c.status].tone}>{CHECK_STATUS[c.status].label}</ToneBadge>
              </TableCell>
              <TableCell className="text-sm font-medium whitespace-nowrap">{c.name}</TableCell>
              <TableCell className="whitespace-normal w-full text-sm text-fg-muted">{c.description}</TableCell>
            </TableRow>
          ))}
        </DataTable>
      ) : (
        <p className="p-card text-sm text-fg-muted">No checks ran.</p>
      )}
    </SectionCard>
  )
}
