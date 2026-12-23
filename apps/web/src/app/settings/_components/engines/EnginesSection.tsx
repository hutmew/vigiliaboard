import { Card } from '@/components/ui/card'
import { Cpu } from 'lucide-react'
import { ToneBadge } from '@/components/badges'
import { SectionCard } from '@/components/page'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { builtInEnginesSupported, engines } from '@/data/base'
import { CAPABILITY_SUPPORT } from '@/data/display'
import { useSettings } from '@/data/settings'
import { CAPABILITIES, capabilityOf } from '@/app/settings/_lib/capabilities'
import { EngineCard } from './EngineCard'

export function EnginesSection() {
  if (builtInEnginesSupported) return <EngineSettings />
  return (
    <Card role="region" aria-labelledby="engine-status" className="p-card sm:flex-row sm:items-center sm:p-6">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-neutral-soft text-fg-muted">
        <Cpu className="size-6" strokeWidth={1.6} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-strong tracking-heading" id="engine-status">Built-in engines</h2>
          <ToneBadge tone="neutral">Not supported</ToneBadge>
        </div>
        <p className="text-sm text-fg-muted">
          This version of Vigilia Board can’t run scans or generate fixes. You can still review findings, assign owners and track fixes.
        </p>
      </div>
    </Card>
  )
}

function EngineSettings() {
  const { defaults } = useSettings()
  return (
    <>
      {engines.map((engine) => {
        const preset = defaults[engine.id]
        return preset && <EngineCard key={engine.id} engine={engine} preset={preset} />
      })}
      <SectionCard title="Capabilities" flush>
        <div className="overflow-x-auto">
          <DataTable columns={['Capability', ...engines.map((e) => e.name)]} caption="Engine capabilities">
            {CAPABILITIES.map((c) => (
              <TableRow key={c.key}>
                <TableCell className="whitespace-normal w-80">
                  <div className="font-medium text-fg">{c.label}</div>
                  <div className="mt-0.5 text-xs text-fg-subtle">{c.about}</div>
                </TableCell>
                {engines.map((e) => {
                  const { support } = capabilityOf(e, c.key)
                  return (
                    <TableCell key={e.id}>
                      <ToneBadge tone={CAPABILITY_SUPPORT[support].tone}><span className="capitalize">{support}</span></ToneBadge>
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </DataTable>
        </div>
      </SectionCard>
    </>
  )
}
