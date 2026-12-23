import { engineModelLabel, userById } from './base'
import { scanById } from './scans'
import type {
  CloseReason,
  CodeEvidence,
  CodeLocation,
  DetectionState,
  Finding,
  FindingEvent,
  FixStatus,
  Level,
  MatchBasis,
  Observation,
  Severity,
  TechnicalAnalysis,
  Validation,
  Workflow,
} from './types'

export interface ObservationSeed {
  scan: string
  severity?: Severity
  basis?: MatchBasis
  title?: string
  needsReview?: boolean
  location?: CodeLocation
}

export type EventSeed = Omit<FindingEvent, 'id' | 'actorType' | 'actor'> & {
  /** A user id (u_…), 'system', or omitted for system. */
  by?: string
}

export interface FindingSeed {
  id: string
  repo: string
  ruleId: string
  anchor: string
  category: string
  cwe: string[]
  title: string
  summary: string[]
  severity: Severity | { level: Severity; rationale: string }
  confidence: Level | { level: Level; rationale: string }
  likelihood: Level | { level: Level; why: string }
  locations: CodeLocation[]
  workflow: Workflow
  closeReason?: CloseReason
  closeNote?: string
  detection: DetectionState
  fixStatus?: FixStatus
  fixId?: string
  owner?: string
  validation: Validation
  analysis?: TechnicalAnalysis
  codeEvidence?: CodeEvidence[]
  observations: ObservationSeed[]
  events?: EventSeed[]
}

function fakeHash(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < input.length; i++) {
    h1 = Math.imul(h1 ^ input.charCodeAt(i), 0x01000193) >>> 0
    h2 = Math.imul(h2 + input.charCodeAt(i), 0x85ebca6b) >>> 0
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(2)
}

const matchKeyFor = (basis: MatchBasis, digest: string, ruleId: string): string => {
  switch (basis) {
    case 'first_seen':
      return 'New fingerprint (rule + anchor)'
    case 'fingerprint':
      return `Fingerprint ${digest.slice(0, 8)}…`
    case 'location':
      return `Same rule (${ruleId}), overlapping lines`
    case 'semantic':
      return 'Judged the same issue by dedupe review'
    case 'manual':
      return 'Merged by a person'
  }
}

export function buildFinding(seed: FindingSeed): Finding {
  const digest = fakeHash(seed.id + seed.ruleId + seed.anchor)
  const fingerprint = `vigiliaboard/v1:sha256:${digest}`
  const baseSeverity = typeof seed.severity === 'string' ? seed.severity : seed.severity.level

  const observations: Observation[] = seed.observations.map((o, i) => {
    const scan = scanById(o.scan)
    if (!scan) throw new Error(`Unknown scan ${o.scan} in ${seed.id}`)
    const basis = o.basis ?? (i === 0 ? 'first_seen' : 'fingerprint')
    return {
      id: `obs_${seed.id.slice(4)}_${i + 1}`,
      findingId: seed.id,
      scanId: scan.id,
      engine: scan.engine,
      engineVersion: scan.engineVersion,
      model: scan.model,
      effort: scan.effort,
      observedAt: scan.finishedAt ?? scan.startedAt ?? scan.queuedAt,
      scanMethod: scan.method,
      reportedSeverity: o.severity ?? baseSeverity,
      reportedStatus: o.needsReview ? 'needs_review' : 'reportable',
      reportedTitle: o.title,
      location: o.location ?? seed.locations[0]!,
      commitSha: scan.commitSha,
      matchBasis: basis,
      matchKey: matchKeyFor(basis, digest, seed.ruleId),
    }
  })

  const observationEvents: Omit<FindingEvent, 'id'>[] = observations.map((o, i) => ({
    at: o.observedAt,
    axis: 'observation',
    to: i === 0 ? 'First observed' : 'Observed again',
    actorType: 'engine',
    actor: engineModelLabel(o.engine, o.model),
    note: `${scanById(o.scanId)?.name ?? 'Scan'} · ${o.scanId}`,
  }))
  const manualEvents: Omit<FindingEvent, 'id'>[] = (seed.events ?? []).map(({ by, ...e }) => {
    const user = userById(by)
    return { ...e, actorType: user ? 'user' : 'system', actor: user ? user.name : 'Vigilia Board' }
  })
  const events: FindingEvent[] = [...observationEvents, ...manualEvents]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((e, i) => ({ ...e, id: `${seed.id}_e${i + 1}` }))

  const representative = observations[observations.length - 1]!
  return {
    schemaVersion: 'vigiliaboard.finding/1',
    id: seed.id,
    repositoryId: seed.repo,
    fingerprint,
    ruleId: seed.ruleId,
    anchor: seed.anchor,
    category: seed.category,
    cwe: seed.cwe,
    title: seed.title,
    summary: seed.summary,
    severity: typeof seed.severity === 'string' ? { level: seed.severity } : seed.severity,
    confidence: typeof seed.confidence === 'string' ? { level: seed.confidence } : seed.confidence,
    likelihood: typeof seed.likelihood === 'string' ? { level: seed.likelihood } : seed.likelihood,
    locations: seed.locations,
    state: {
      workflow: seed.workflow,
      closeReason: seed.closeReason ?? null,
      closeNote: seed.closeNote ?? null,
      detection: seed.detection,
      fixStatus: seed.fixStatus ?? 'none',
      ownerId: seed.owner ?? null,
    },
    validation: seed.validation,
    analysis: seed.analysis,
    codeEvidence: seed.codeEvidence,
    observations,
    representativeObservationId: representative.id,
    events,
    fixId: seed.fixId ?? null,
    firstSeenAt: observations[0]!.observedAt,
    lastSeenAt: representative.observedAt,
  }
}
