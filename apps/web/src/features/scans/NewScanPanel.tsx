import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Play } from 'lucide-react'
import { engineById, engines, repositoryById } from '@/data/base'
import { AUTH_STATE, EFFORT_LABEL, SCAN_METHOD_LABEL } from '@/data/display'
import { noteStarted } from '@/data/live'
import { useSettings } from '@/data/settings'
import { startScan, useScan } from '@/data/store'
import type { Engine, Repository, ScanMethod } from '@/data/types'
import { ToneBadge } from '@/components/badges'
import { Segmented } from '@/components/controls'
import { Field } from '@/components/form'
import { SidePanel } from '@/components/overlays'
import { TextLink } from '@/components/TextLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { formatShortDate } from '@/lib/format'
import { useRepoScope } from '@/lib/scope'
import { useAppHref } from '@/lib/url'
import { canRun, check, initialDraft, withEngine, withModel, type Draft } from './draft'
import { Choices, RadioCard } from './fields'
import { METHODS } from './model'
import { RepoPicker } from './RepoPicker'

/**
 * The New scan side panel. The shell renders it over any page while the URL
 * has `?panel=new-scan`. With `&from=<scan id>` (Run again on a scan) the form
 * starts from that scan's settings; otherwise from the defaults in Settings.
 * Start scan adds the scan and opens it.
 */
export function NewScanPanel({ onClose }: { onClose: () => void }) {
  const [sp] = useSearchParams()
  const from = useScan(sp.get('from') ?? undefined)
  const scope = useRepoScope()
  const settings = useSettings()
  const [draft, setDraft] = useState(() => initialDraft(from, scope, settings))
  const navigate = useNavigate()
  const href = useAppHref()

  const result = check(draft)
  const engine = engineById(draft.engine)
  const model = engine?.models.find((m) => m.id === draft.model)
  const repo = draft.repositoryId ? repositoryById(draft.repositoryId) : undefined
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  const start = () => {
    if (!('input' in result)) return
    const id = startScan(result.input)
    noteStarted(id)
    navigate(href(`/scans/${id}`))
  }

  return (
    <SidePanel
      title="New scan"
      description={
        from ? (
          <>
            Settings copied from {from.name} <span className="font-mono">{from.id}</span>.
          </>
        ) : (
          'Vigilia Board scans a read-only snapshot of the repository with the engine you pick.'
        )
      }
      onClose={onClose}
      footer={
        <>
          {'problem' in result && <span className="mr-auto text-xs text-fg-subtle">{result.problem}</span>}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={'problem' in result} onClick={start}>
            <Play className="size-icon" />
            Start scan
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Repository">{(id) => <RepoPicker id={id} value={draft.repositoryId} onChange={(repositoryId) => set({ repositoryId })} />}</Field>

        <Choices
          legend="Engine"
          value={draft.engine}
          onChange={(id) => setDraft((d) => withEngine(d, id, settings.defaults[id]))}
          hint={
            <>
              Engines are set up in <TextLink to={href('/settings/engines')}>Settings</TextLink>.
            </>
          }
        >
          {engines.map((e) => (
            <RadioCard
              key={e.id}
              value={e.id}
              disabled={!canRun(e)}
              title={e.name}
              detail={engineDetail(e)}
              aside={<EngineState engine={e} />}
            />
          ))}
        </Choices>

        <Choices legend="Scan method" value={draft.method} onChange={(method) => set({ method })}>
          {METHODS.map((m) => (
            <RadioCard key={m} value={m} title={SCAN_METHOD_LABEL[m]} detail={methodDetail(m, repo)} />
          ))}
        </Choices>

        <Choices legend="Scope" value={draft.scope} onChange={(scope) => set({ scope })}>
          <RadioCard
            value="full"
            title="Full repository"
            detail={`Every file${repo ? ` on ${repo.defaultBranch}` : ''}, except files your exclusion rules leave out.`}
          />
          <RadioCard
            value="paths"
            title="Specific folder or files"
            detail="Only the paths you list."
          />
        </Choices>

        {draft.scope === 'paths' && (
          <Field label="Folders or files" hint="One path or glob per line, from the repository root.">
            {(id) => (
              <Textarea
                id={id}
                autoFocus
                rows={3}
                value={draft.paths}
                onChange={(e) => set({ paths: e.target.value })}
                placeholder={'src/routes/**\nsrc/services/refunds.ts'}
                className="font-mono"
              />
            )}
          </Field>
        )}

        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Field label="Model">
              {(id) => (
                <NativeSelect id={id} value={draft.model} onChange={(e) => setDraft((d) => withModel(d, e.target.value))} className="w-full">
                  {engine?.models.map((m) => (
                    <NativeSelectOption key={m.id} value={m.id}>
                      {m.label}
                      {settings.defaults[draft.engine]?.model === m.id ? ' (default)' : ''}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
          <Field label="Reasoning effort">
            <Segmented
              label="Reasoning effort"
              options={(model?.efforts ?? []).map((e) => ({ value: e, label: EFFORT_LABEL[e] }))}
              value={draft.effort}
              onChange={(effort) => set({ effort })}
            />
          </Field>
        </div>

        <Field
          label="Budget limit"
          hint={
            <>
              Starts at the per-scan limit in <TextLink to={href('/settings/budgets')}>Settings</TextLink>; leave it empty for no limit.{' '}
              {engine?.capabilityNotes.budgetLimit ?? 'Vigilia Board stops the scan when its cost reaches the limit'}.
            </>
          }
        >
          {(id) => (
            <div className="relative flex w-40 items-center">
              <span aria-hidden className="pointer-events-none absolute left-2.5 text-sm text-fg-subtle">
                $
              </span>
              <Input
                id={id}
                inputMode="decimal"
                value={draft.budget}
                onChange={(e) => set({ budget: e.target.value })}
                placeholder="No limit"
                className="pr-11 pl-6 tnum"
              />
              <span aria-hidden className="pointer-events-none absolute right-2.5 text-xs text-fg-subtle">
                USD
              </span>
            </div>
          )}
        </Field>
      </div>
    </SidePanel>
  )
}

function EngineState({ engine: e }: { engine: Engine }) {
  if (!e.installed) return <ToneBadge tone="neutral">Not installed</ToneBadge>
  const auth = AUTH_STATE[e.auth.state]
  return <ToneBadge tone={auth.tone}>{auth.label}</ToneBadge>
}

function engineDetail(e: Engine): string {
  if (!e.installed) return e.note ?? 'Not installed on this machine.'
  const parts = [`Version ${e.version}`, e.auth.strategy]
  if (e.auth.state === 'expiring' && e.auth.expiresAt) parts.push(`sign-in expires ${formatShortDate(e.auth.expiresAt)}`)
  if (e.auth.state === 'expired') parts.push('sign in again in Settings')
  return parts.join(' · ')
}

function methodDetail(method: ScanMethod, repo: Repository | undefined): string {
  switch (method) {
    case 'repository':
      return 'Scan once, now.'
    case 'continuous':
      return `Scan now, then each new commit on ${repo?.defaultBranch ?? 'the default branch'}.`
    case 'scheduled':
      return repo?.schedule ? `Scan now, then on the repository’s schedule: ${repo.schedule}.` : 'Scan now, then on the repository’s schedule.'
  }
}
