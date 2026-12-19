/**
 * Finding detail: the words for each state axis, how Activity reads an event,
 * which actions the header offers, and the raw report a scan wrote. Pure
 * functions of a Finding; the components only lay them out.
 */
import {
  CLOSE_REASON_LABEL,
  DETECTION_LABEL,
  FIX_STATUS_LABEL,
  SEVERITY_LABEL,
  WORKFLOW_LABEL,
} from '@/data/display'
import { canStartFix, type OpenWorkflow } from '@/data/store'
import type {
  ActorType,
  CloseReason,
  DetectionState,
  Finding,
  FindingEvent,
  FixStatus,
  Observation,
  ValidationStatus,
  Workflow,
} from '@/data/types'

// ── The four state axes ─────────────────────────────────────────────────────

export const WORKFLOW_HINT: Record<Workflow, string> = {
  new: 'Reported by a scan. Nobody has reviewed it yet.',
  triaged: 'Reviewed and accepted as a real issue.',
  in_progress: 'A fix is under way.',
  awaiting_verification: 'The fix is merged. The next scan will confirm it.',
  closed: 'Closed.',
}

export const DETECTION_HINT: Record<DetectionState, string> = {
  new: 'First reported by the latest scan.',
  persisting: 'Reported again by the latest scan.',
  reopened: 'Detected again after it was closed.',
  not_observed: 'The latest complete scan covered this code and did not report it.',
  unknown: 'The latest scan did not cover this location.',
}

export const VALIDATION_HINT: Record<ValidationStatus, string> = {
  confirmed: 'The reported path was checked and holds.',
  inconclusive: 'Checked, but the impact could not be settled.',
  unvalidated: 'Not checked beyond the scan’s own report.',
}

export const FIX_HINT: Record<FixStatus, string> = {
  none: 'No fix has been started.',
  preparing: 'The agent is preparing a change.',
  proposed: 'A change is ready for review.',
  pr_open: 'The pull request is open.',
  pr_merged: 'Merged. The next scan will check it.',
  pr_closed: 'The pull request was closed without merging.',
  verified: 'A scan confirmed the fix.',
  verify_failed: 'A scan still reports the issue after the fix.',
}

export const CLOSE_REASON_HINT: Record<CloseReason, string> = {
  fixed: 'The code no longer has the issue.',
  false_positive: 'The report is wrong.',
  accepted_risk: 'Real, but accepted for now.',
  duplicate: 'Another finding covers it.',
  wont_fix: 'Real, but it will not be changed.',
}

/** "Triaged", or "Closed · False positive" when closed. */
export function workflowText(f: Finding): string {
  const reason = f.state.workflow === 'closed' ? f.state.closeReason : null
  return reason ? `${WORKFLOW_LABEL.closed} · ${CLOSE_REASON_LABEL[reason]}` : WORKFLOW_LABEL[f.state.workflow]
}

// ── Header actions ──────────────────────────────────────────────────────────

/** The one workflow step the header offers beside Close…, by workflow. The rail's Status menu offers every value. */
export const NEXT_STEP: Record<Workflow, { label: string; to: OpenWorkflow } | null> = {
  new: { label: 'Triage', to: 'triaged' },
  triaged: null,
  in_progress: null,
  awaiting_verification: null,
  closed: { label: 'Reopen', to: 'triaged' },
}

/** The header's fix button: start one where one can start, else open the fix under way. */
export type FixCta =
  | { kind: 'start'; label: string }
  | { kind: 'open'; label: string; primary: boolean; fixId: string }
  | null

export function fixCta(f: Finding): FixCta {
  if (canStartFix(f)) return { kind: 'start', label: f.state.fixStatus === 'verify_failed' ? 'Retry fix' : 'Start fix' }
  if (!f.fixId) return null
  const review = f.state.fixStatus === 'proposed'
  return { kind: 'open', label: review ? 'Review fix' : 'View fix', primary: review, fixId: f.fixId }
}

/** The findings before and after this one in list order, and its place. null when the list does not hold it. */
export function neighbours(order: readonly Finding[], id: string) {
  const i = order.findIndex((f) => f.id === id)
  if (i < 0) return null
  return { prev: order[i - 1], next: order[i + 1], position: i + 1, total: order.length }
}

// ── Activity ────────────────────────────────────────────────────────────────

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
export type EventChange =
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

// ── Raw report ──────────────────────────────────────────────────────────────

export const REPORTED_STATUS_LABEL: Record<Observation['reportedStatus'], string> = {
  reportable: 'Reportable',
  needs_review: 'Needs review',
}

export function rawReport(f: Finding, o: Observation) {
  const representative = o.id === f.representativeObservationId
  return {
    schemaVersion: f.schemaVersion,
    report: {
      ruleId: f.ruleId,
      anchor: f.anchor,
      title: o.reportedTitle ?? f.title,
      status: o.reportedStatus,
      severity: o.reportedSeverity,
      location: o.location,
      ...(representative && {
        category: f.category,
        cwe: f.cwe,
        summary: f.summary,
        confidence: f.confidence,
        likelihood: f.likelihood,
        validation: f.validation,
        ...(f.analysis && { analysis: f.analysis }),
        ...(f.codeEvidence && { evidenceRefs: f.codeEvidence.map((e) => e.id) }),
      }),
    },
    observationId: o.id,
    findingId: f.id,
    scanId: o.scanId,
    provenance: {
      engine: o.engine,
      engineVersion: o.engineVersion,
      model: o.model,
      effort: o.effort,
      scanMethod: o.scanMethod,
      commitSha: o.commitSha,
      observedAt: o.observedAt,
    },
    match: { basis: o.matchBasis, key: o.matchKey },
  }
}

/** "src/routes/refunds.ts:41–52" */
export const lineRange = (l: { path: string; startLine: number; endLine: number }): string =>
  `${l.path}:${l.startLine === l.endLine ? l.startLine : `${l.startLine}–${l.endLine}`}`
