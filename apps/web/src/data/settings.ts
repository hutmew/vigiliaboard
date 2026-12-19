/**
 * Settings, changed in this tab: each engine's default model and effort and
 * when it was last checked, the exclusion rules, and the spending limits.
 * Settings changes them; a new scan starts from the engine defaults and the
 * per-scan limit. Like store.ts, it starts from the mock data and a reload
 * starts over.
 */
import { useSyncExternalStore } from 'react'
import { NOW, currentUser, engineById, engines } from './base'
import type { Effort, Engine, EngineId } from './types'

// ── Engine defaults ─────────────────────────────────────────────────────────

/** The model and reasoning effort a new scan starts with. */
export interface EngineDefault {
  model: string
  effort: Effort
}

const DEFAULT_EFFORT: Partial<Record<EngineId, Effort>> = { 'claude-code': 'high', antigravity: 'high' }

/** `wanted` when the model offers it, otherwise the model's highest effort. */
export function supportedEffort(efforts: readonly Effort[], wanted: Effort | undefined): Effort {
  return wanted && efforts.includes(wanted) ? wanted : (efforts.at(-1) ?? 'low')
}

/** The default for an engine that lists models: its default model, at its default effort when the model offers it. */
function seedDefault(engine: Engine): EngineDefault | null {
  const model = engine.models.find((m) => m.isDefault) ?? engine.models[0]
  if (!model) return null
  return { model: model.id, effort: supportedEffort(model.efforts, DEFAULT_EFFORT[engine.id]) }
}

// ── Exclusion rules ─────────────────────────────────────────────────────────

export type ExclusionKind = 'path' | 'rule'

export interface ExclusionRule {
  id: string
  kind: ExclusionKind
  pattern: string
  reason: string
  /** null = every repository. */
  repositoryId: string | null
  /**
   * What the rule removed in the last 30 days, per repository id: files for a
   * path, candidates for a rule ID. null = no scan has applied it yet.
   */
  excluded: Readonly<Record<string, number>> | null
  addedBy: string
  addedAt: string
}

const seedRules: readonly ExclusionRule[] = [
  {
    id: 'exr_1',
    kind: 'path',
    pattern: '**/node_modules/**',
    reason: 'Third-party packages',
    repositoryId: null,
    excluded: { 'payments-api': 18240, 'web-console': 23630 },
    addedBy: 'u_mika',
    addedAt: '2026-10-02T09:14:00Z',
  },
  {
    id: 'exr_2',
    kind: 'path',
    pattern: '**/*.lock',
    reason: 'Lockfiles',
    repositoryId: null,
    excluded: { 'payments-api': 31, 'web-console': 9, 'mobile-gateway': 2 },
    addedBy: 'u_mika',
    addedAt: '2026-10-02T09:15:00Z',
  },
  {
    id: 'exr_3',
    kind: 'path',
    pattern: 'dist/**',
    reason: 'Build output',
    repositoryId: null,
    excluded: { 'payments-api': 1488, 'web-console': 828 },
    addedBy: 'u_mika',
    addedAt: '2026-10-02T09:15:00Z',
  },
  {
    id: 'exr_4',
    kind: 'rule',
    pattern: 'secrets.example-credential',
    reason: 'Placeholder keys in docs and test fixtures',
    repositoryId: null,
    excluded: { 'payments-api': 9, 'web-console': 3, infra: 2 },
    addedBy: 'u_jonas',
    addedAt: '2026-10-19T13:40:00Z',
  },
  {
    id: 'exr_5',
    kind: 'path',
    pattern: 'test/fixtures/**',
    reason: 'Recorded card-network fixtures, no live code',
    repositoryId: 'payments-api',
    excluded: { 'payments-api': 412 },
    addedBy: 'u_jonas',
    addedAt: '2026-10-21T08:05:00Z',
  },
  {
    id: 'exr_6',
    kind: 'path',
    pattern: 'vendor/**',
    reason: 'Vendored Go modules',
    repositoryId: 'mobile-gateway',
    excluded: { 'mobile-gateway': 1906 },
    addedBy: 'u_jonas',
    addedAt: '2026-11-29T13:31:00Z',
  },
  {
    id: 'exr_7',
    kind: 'rule',
    pattern: 'dos.regex-backtracking',
    reason: 'Patterns run in the browser only; reviewed in the October threat model',
    repositoryId: 'web-console',
    excluded: { 'web-console': 6 },
    addedBy: 'u_priya',
    addedAt: '2026-11-04T16:22:00Z',
  },
  {
    id: 'exr_8',
    kind: 'rule',
    pattern: 'info-leak.version-header',
    reason: 'The version header is public by design',
    repositoryId: 'mobile-gateway',
    excluded: { 'mobile-gateway': 3 },
    addedBy: 'u_tomas',
    addedAt: '2026-11-18T10:02:00Z',
  },
  {
    id: 'exr_9',
    kind: 'path',
    pattern: 'docs/**',
    reason: 'Product docs, no code',
    repositoryId: 'web-console',
    excluded: null,
    addedBy: 'u_priya',
    addedAt: '2026-12-02T08:47:00Z',
  },
]

// ── Budgets ─────────────────────────────────────────────────────────────────

/** Per scan (the limit a new scan starts with), per repository a month, and for the workspace a month. */
export type BudgetScope = 'scan' | 'repository' | 'workspace'

/** Limits in USD. */
export type Budgets = Record<BudgetScope, number>

const seedBudgets: Budgets = { scan: 20, repository: 250, workspace: 800 }

// ── Store ───────────────────────────────────────────────────────────────────

export interface SettingsState {
  /** The default model and effort of each engine that lists models. */
  defaults: Partial<Record<EngineId, EngineDefault>>
  /** When "Check again" last ran, over the engine's own checkedAt. */
  checkedAt: Partial<Record<EngineId, string>>
  rules: readonly ExclusionRule[]
  budgets: Budgets
}

let state: SettingsState = {
  defaults: Object.fromEntries(
    engines.flatMap((e) => {
      const d = seedDefault(e)
      return d ? [[e.id, d]] : []
    }),
  ),
  checkedAt: {},
  rules: seedRules,
  budgets: seedBudgets,
}

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function set(next: (s: SettingsState) => SettingsState): void {
  state = next(state)
  for (const listener of listeners) listener()
}

export const useSettings = (): SettingsState => useSyncExternalStore(subscribe, () => state)

/** Make a model the engine's default. The effort stays when the model offers it, else it becomes the model's highest. */
export function setDefaultModel(engineId: EngineId, modelId: string): void {
  const model = engineById(engineId)?.models.find((m) => m.id === modelId)
  if (!model) return
  set((s) => ({
    ...s,
    defaults: { ...s.defaults, [engineId]: { model: model.id, effort: supportedEffort(model.efforts, s.defaults[engineId]?.effort) } },
  }))
}

export function setDefaultEffort(engineId: EngineId, effort: Effort): void {
  set((s) => {
    const current = s.defaults[engineId]
    return current ? { ...s, defaults: { ...s.defaults, [engineId]: { ...current, effort } } } : s
  })
}

/** Probe the engine again: in the mock, it answers the same and the check time moves to now. */
export const recheckEngine = (engineId: EngineId): void => set((s) => ({ ...s, checkedAt: { ...s.checkedAt, [engineId]: NOW } }))

export interface NewRule {
  kind: ExclusionKind
  pattern: string
  reason: string
  repositoryId: string | null
}

/** Add a rule as the signed-in user. No scan has applied it yet. */
export function addRule(rule: NewRule): void {
  const next = Math.max(0, ...state.rules.map((r) => Number(r.id.slice('exr_'.length)))) + 1
  set((s) => ({ ...s, rules: [...s.rules, { ...rule, id: `exr_${next}`, excluded: null, addedBy: currentUser.id, addedAt: NOW }] }))
}

export const removeRule = (id: string): void => set((s) => ({ ...s, rules: s.rules.filter((r) => r.id !== id) }))

export const saveBudgets = (budgets: Budgets): void => set((s) => ({ ...s, budgets }))
