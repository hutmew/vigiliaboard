import { CLOSE_REASON_LABEL, DETECTION_LABEL, FIX_STATUS_LABEL, SEVERITY_LABEL, WORKFLOW_LABEL } from '@/data/display'
import type { ActorType, FindingEvent } from '@/data/types'

export type ActorFilter = 'all' | ActorType

export const ACTOR_FILTERS: readonly { value: ActorFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'user', label: 'People' },
  { value: 'system', label: 'System' },
  { value: 'engine', label: 'Engines' },
]

export const parseActorFilter = (v: string | null): ActorFilter => ACTOR_FILTERS.find((a) => a.value === v)?.value ?? 'all'

export const ACTOR_KIND: Record<ActorType, string> = { user: 'Person', system: 'System', engine: 'Engine' }

const AXIS_LABEL: Record<FindingEvent['axis'], string> = {
  workflow: 'Status',
  owner: 'Owner',
  detection: 'Detection',
  severity: 'Severity',
  validation: 'Validation',
  fix: 'Fix',
  observation: 'Observation',
}

/** Axes that store an enum value, and its words. The others store display text. */
const VALUE_LABEL: Partial<Record<FindingEvent['axis'], Record<string, string>>> = {
  workflow: WORKFLOW_LABEL,
  detection: DETECTION_LABEL,
  severity: SEVERITY_LABEL,
  fix: FIX_STATUS_LABEL,
}

function valueText(e: FindingEvent, side: 'from' | 'to'): string | undefined {
  const raw = e[side]
  if (raw === undefined) return undefined
  const reason = side === 'from' ? e.fromCloseReason : e.toCloseReason
  const label = VALUE_LABEL[e.axis]?.[raw] ?? raw
  return reason ? `${label} · ${CLOSE_REASON_LABEL[reason]}` : label
}

/** What an event changed, in words: an axis and a from → to, a value kept, or a plain line (observations). */
type EventChange =
  | { kind: 'line'; text: string }
  | { kind: 'kept'; axis: string; value: string }
  | { kind: 'move'; axis: string; from: string | undefined; to: string }

export function describeEvent(e: FindingEvent): EventChange {
  const to = valueText(e, 'to') ?? ''
  if (e.axis === 'observation') return { kind: 'line', text: to }
  const from = valueText(e, 'from')
  const axis = AXIS_LABEL[e.axis]
  return from === to ? { kind: 'kept', axis, value: to } : { kind: 'move', axis, from, to }
}
