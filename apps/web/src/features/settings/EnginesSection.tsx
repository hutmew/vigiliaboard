import { Cpu, RefreshCw } from 'lucide-react'
import { builtInEnginesSupported, engines } from '@/data/base'
import { AUTH_STATE, CAPABILITY_SUPPORT, EFFORT_LABEL } from '@/data/display'
import { recheckEngine, setDefaultEffort, setDefaultModel, useSettings, type EngineDefault } from '@/data/settings'
import type { Engine, EngineModel } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { Segmented } from '@/components/controls'
import { SectionCard } from '@/components/page'
import { Cell, KeyValueTable, Row, Table } from '@/components/table'
import { Button } from '@/components/ui'
import { formatAgo } from '@/lib/format'
import { CAPABILITIES, capabilityOf } from './data'

export function EnginesSection() {
  if (builtInEnginesSupported) return <EngineSettings />
  return (
    <section aria-labelledby="engine-status" className="surface-card flex flex-col gap-4 p-card sm:flex-row sm:items-center sm:p-6">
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
    </section>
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
          <Table columns={['Capability', ...engines.map((e) => e.name)]} caption="Engine capabilities">
            {CAPABILITIES.map((c) => (
              <Row key={c.key}>
                <Cell className="w-80">
                  <div className="font-medium text-fg">{c.label}</div>
                  <div className="mt-0.5 text-xs text-fg-subtle">{c.about}</div>
                </Cell>
                {engines.map((e) => {
                  const { support } = capabilityOf(e, c.key)
                  return (
                    <Cell key={e.id}>
                      <ToneBadge tone={CAPABILITY_SUPPORT[support].tone}><span className="capitalize">{support}</span></ToneBadge>
                    </Cell>
                  )
                })}
              </Row>
            ))}
          </Table>
        </div>
      </SectionCard>
    </>
  )
}

function EngineCard({ engine: e, preset }: { engine: Engine; preset: EngineDefault }) {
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
          <Button aria-label={`Check again: ${e.name}`} onClick={() => recheckEngine(e.id)}>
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
          <Table className="model-table" caption={`${e.name} models`} columns={['Model', 'Reasoning effort', { label: 'Default', srOnly: true }]}>
            {e.models.map((m) => (
              <ModelRow key={m.id} engine={e} model={m} preset={preset} />
            ))}
          </Table>
        </div>
      </div>
    </SectionCard>
  )
}

function ModelRow({ engine: e, model: m, preset }: { engine: Engine; model: EngineModel; preset: EngineDefault }) {
  const isDefault = preset.model === m.id
  return (
    <Row>
      <Cell className="w-40 whitespace-nowrap">
        <span className="font-medium text-fg">{m.label}</span>
      </Cell>
      <Cell>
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
      </Cell>
      <Cell className="w-0 text-right whitespace-nowrap">
        {isDefault ? (
          <ToneBadge tone="accent">Default</ToneBadge>
        ) : (
          <Button kind="quiet" aria-label={`Make default: ${m.label}`} onClick={() => setDefaultModel(e.id, m.id)}>
            Make default
          </Button>
        )}
      </Cell>
    </Row>
  )
}
