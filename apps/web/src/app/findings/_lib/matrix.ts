/**
 * The severity × status count table above the list: its counts and the pick
 * a click makes. Pure functions of findings and the parsed query; the URL
 * stays the only store.
 */
import { SEVERITIES, STAGES, type Stage } from '@/data/display'
import { stageOf } from '@/data/metrics'
import type { Finding, Severity } from '@/data/types'
import type { ParamPatch } from '@/lib/url'
import type { FindingsQuery, Selection, View } from '@/features/findings/model'

export const OPEN_STAGES: readonly Stage[] = ['new', 'triaged', 'in_progress']
export const CLOSED_STAGES: readonly Stage[] = ['fixed', 'closed_other']

// ── Counts ──────────────────────────────────────────────────────────────────

export interface Matrix {
  cells: Record<Severity, Record<Stage, number>>
  /** The stages the list below shows: the open three, or all five. Totals count these only. */
  listed: readonly Stage[]
  rowTotal: Record<Severity, number>
  colTotal: Record<Stage, number>
  total: number
  /** The largest listed cell; the fill scale tops out here. */
  max: number
}

const zeros = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>

/** Counts every stage, so closed columns stay visible while the list shows open findings only. */
export function buildMatrix(findings: readonly Finding[], view: View): Matrix {
  const cells = Object.fromEntries(SEVERITIES.map((s) => [s, zeros(STAGES)])) as Matrix['cells']
  for (const f of findings) cells[f.severity.level][stageOf(f)] += 1

  const listed = view === 'open' ? OPEN_STAGES : STAGES
  const rowTotal = zeros(SEVERITIES)
  const colTotal = zeros(STAGES)
  let max = 0
  for (const s of SEVERITIES) {
    for (const t of STAGES) {
      const n = cells[s][t]
      colTotal[t] += n
      if (!listed.includes(t)) continue
      rowTotal[s] += n
      max = Math.max(max, n)
    }
  }
  return { cells, listed, rowTotal, colTotal, total: listed.reduce((n, t) => n + colTotal[t], 0), max }
}

// ── Picks: what a click on the table selects ────────────────────────────────

/** One cell (both set), one row (stage null) or one column (severity null). */
export interface Pick {
  severity: Severity | null
  stage: Stage | null
}

const isExactly = (values: readonly string[], value: string | null) =>
  value === null ? values.length === 0 : values.length === 1 && values[0] === value

/** The facet selection is exactly this pick. */
export const isPicked = (sel: Selection, p: Pick): boolean => isExactly(sel.severity, p.severity) && isExactly(sel.status, p.stage)

/** The list includes this cell under the selection (empty facet = every value). */
export const inSelection = (sel: Selection, severity: Severity, stage: Stage): boolean =>
  (sel.severity.length === 0 || sel.severity.includes(severity)) && (sel.status.length === 0 || sel.status.includes(stage))

export const hasMatrixSelection = (sel: Selection): boolean => sel.severity.length > 0 || sel.status.length > 0

/** One URL write for a pick. The same pick again clears it; a closed stage also lists closed findings. */
export function pickPatch(query: FindingsQuery, p: Pick): ParamPatch {
  if (isPicked(query.selected, p)) return { severity: null, status: null, page: null }
  const showClosed = p.stage !== null && CLOSED_STAGES.includes(p.stage) && query.view === 'open'
  return { severity: p.severity, status: p.stage, page: null, ...(showClosed && { view: 'all' }) }
}
