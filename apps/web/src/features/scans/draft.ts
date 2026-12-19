/**
 * The New scan form's state: what the person has picked (Draft), and the
 * check that turns it into a NewScanInput or says what is missing.
 */
import { engineById, engines, repositoryById } from '@/data/base'
import { SCAN_METHOD_LABEL } from '@/data/display'
import { supportedEffort, type EngineDefault, type SettingsState } from '@/data/settings'
import type { NewScanInput } from '@/data/store'
import type { Effort, Engine, EngineId, Scan, ScanMethod } from '@/data/types'

export interface Draft {
  repositoryId: string | null
  engine: EngineId
  model: string
  effort: Effort
  method: ScanMethod
  scope: 'full' | 'paths'
  /** One path or glob per line. */
  paths: string
  /** USD as typed; empty is no limit. */
  budget: string
}

/** An engine a scan can run on: installed, and signed in (an expiring sign-in still works). */
export const canRun = (e: Engine): boolean => e.installed && (e.auth.state === 'authenticated' || e.auth.state === 'expiring')

/**
 * A fresh form for the scoped repository, starting from Settings (the
 * engine's default model and effort, the per-scan limit); or a copy of an
 * earlier scan's settings.
 */
export function initialDraft(from: Scan | undefined, repo: string | null, settings: Pick<SettingsState, 'defaults' | 'budgets'>): Draft {
  if (from) {
    return {
      repositoryId: from.repositoryId,
      engine: from.engine,
      model: from.model,
      effort: from.effort,
      method: from.method,
      scope: from.scope.kind,
      paths: from.scope.kind === 'paths' ? from.scope.paths.join('\n') : '',
      budget: from.budgetUsd === null ? '' : String(from.budgetUsd),
    }
  }
  const engine = engines.find(canRun) ?? engines[0]!
  const preset = settings.defaults[engine.id]
  return {
    repositoryId: repo,
    engine: engine.id,
    model: preset?.model ?? '',
    effort: preset?.effort ?? 'high',
    method: 'repository',
    scope: 'full',
    paths: '',
    budget: String(settings.budgets.scan),
  }
}

/** Another engine: its default model and effort from Settings. */
export function withEngine(d: Draft, engineId: EngineId, preset: EngineDefault | undefined): Draft {
  return { ...d, engine: engineId, model: preset?.model ?? '', effort: preset?.effort ?? d.effort }
}

/** Another model of the same engine, keeping the effort when it can. */
export function withModel(d: Draft, modelId: string): Draft {
  const model = engineById(d.engine)?.models.find((m) => m.id === modelId)
  return { ...d, model: modelId, effort: supportedEffort(model?.efforts ?? [d.effort], d.effort) }
}

export const pathsOf = (d: Draft): string[] =>
  d.paths
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean)

/** "Full scan", "Scan of src/routes/**", "Scheduled scan of terraform/** and 1 more" */
function nameOf(method: ScanMethod, paths: readonly string[]): string {
  const what = paths.length === 0 ? '' : ` of ${paths[0]}${paths.length > 1 ? ` and ${paths.length - 1} more` : ''}`
  if (method === 'repository') return what ? `Scan${what}` : 'Full scan'
  return `${SCAN_METHOD_LABEL[method]}${what}`
}

/** The scan to start, or the first thing still missing. */
export function check(d: Draft): { input: NewScanInput } | { problem: string } {
  const engine = engineById(d.engine)
  const model = engine?.models.find((m) => m.id === d.model)
  const paths = pathsOf(d)
  const budget = d.budget.trim() === '' ? null : Number(d.budget)
  if (!d.repositoryId || !repositoryById(d.repositoryId)) return { problem: 'Choose a repository.' }
  if (!engine || !canRun(engine)) return { problem: 'Choose an engine that is installed and signed in.' }
  if (!model || !model.efforts.includes(d.effort)) return { problem: 'Choose a model and an effort.' }
  if (d.scope === 'paths' && paths.length === 0) return { problem: 'Add at least one folder or file.' }
  if (budget !== null && !(Number.isFinite(budget) && budget > 0)) return { problem: 'Enter a budget above $0, or leave it empty.' }
  return {
    input: {
      repositoryId: d.repositoryId,
      name: nameOf(d.method, d.scope === 'paths' ? paths : []),
      method: d.method,
      scope: d.scope === 'paths' ? { kind: 'paths', paths } : { kind: 'full' },
      engine: engine.id,
      model: model.id,
      effort: d.effort,
      budgetUsd: budget === null ? null : Math.round(budget * 100) / 100,
    },
  }
}
