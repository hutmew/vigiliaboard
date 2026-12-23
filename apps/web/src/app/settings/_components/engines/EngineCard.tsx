import { RefreshCw } from 'lucide-react'
import { ToneBadge } from '@/components/badges'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { KeyValueTable } from '@/components/data-table/KeyValueTable'
import { Button } from '@/components/ui/button'
import { AUTH_STATE, EFFORT_LABEL } from '@/data/display'
import { recheckEngine, setDefaultEffort, setDefaultModel, useSettings, type EngineDefault } from '@/data/settings'
import type { Engine, EngineModel } from '@/data/types'
import { formatAgo } from '@/lib/format'

export function EngineCard({ engine: e, preset }: { engine: Engine; preset: EngineDefault }) {
  const settings = useSettings()
  const checkedAt = settings.checkedAt[e.id] ?? e.auth.checkedAt
  const status = AUTH_STATE[e.auth.state]
  return (
    <SectionCard
      title={e.name}
      meta={<ToneBadge tone={status.tone}>{status.label}</ToneBadge>}
      aside={
        <>
          {checkedAt && <span>Checked {formatAgo(checkedAt)}</span>}
          <Button variant="outline" aria-label={`Check again: ${e.name}`} onClick={() => recheckEngine(e.id)}>
            <RefreshCw className="size-icon" />
            Check again
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="min-w-0 xl:col-span-2">
          <KeyValueTable
            caption={`${e.name} configuration`}
            rows={[
              { label: 'Version', value: <span className="font-mono text-xs">{e.version}</span> },
              { label: 'Binary', value: <span className="font-mono text-xs break-all">{e.binaryPath}</span> },
              { label: 'Sign-in method', value: e.auth.strategy },
            ]}
          />
        </div>
        <div className="min-w-0 overflow-x-auto xl:col-span-3">
          <DataTable className="model-table" caption={`${e.name} models`} columns={['Model', 'Reasoning effort', { label: 'Default', srOnly: true }]}>
            {e.models.map((m) => (
              <ModelRow key={m.id} engine={e} model={m} preset={preset} />
            ))}
          </DataTable>
        </div>
      </div>
    </SectionCard>
  )
}

function ModelRow({ engine: e, model: m, preset }: { engine: Engine; model: EngineModel; preset: EngineDefault }) {
  const isDefault = preset.model === m.id
  return (
    <TableRow>
      <TableCell className="w-40 whitespace-nowrap">
        <span className="font-medium text-fg">{m.label}</span>
      </TableCell>
      <TableCell className="whitespace-normal">
        {isDefault ? (
          <Segmented
            label={`Default reasoning effort for ${m.label}`}
            options={m.efforts.map((x) => ({ value: x, label: EFFORT_LABEL[x] }))}
            value={preset.effort}
            onChange={(x) => setDefaultEffort(e.id, x)}
          />
        ) : (
          <span className="text-sm text-fg-muted">{m.efforts.map((x) => EFFORT_LABEL[x]).join(' · ')}</span>
        )}
      </TableCell>
      <TableCell className="w-0 text-right whitespace-nowrap">
        {isDefault ? (
          <ToneBadge tone="accent">Default</ToneBadge>
        ) : (
          <Button variant="ghost" aria-label={`Make default: ${m.label}`} onClick={() => setDefaultModel(e.id, m.id)}>
            Make default
          </Button>
        )}
      </TableCell>
    </TableRow>
  )
}
