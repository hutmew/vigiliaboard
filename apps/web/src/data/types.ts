// ── Enumerations ────────────────────────────────────────────────────────────

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'
export type Level = 'high' | 'medium' | 'low'

export type Workflow = 'new' | 'triaged' | 'in_progress' | 'awaiting_verification' | 'closed'
export type CloseReason = 'fixed' | 'false_positive' | 'accepted_risk' | 'duplicate' | 'wont_fix'
export type DetectionState = 'new' | 'persisting' | 'reopened' | 'not_observed' | 'unknown'
export type ValidationStatus = 'confirmed' | 'inconclusive' | 'unvalidated'
export type ValidationMethod = 'source_review' | 'runtime' | 'human'
/** fix_status axis on a finding (derived from its Fix). */
export type FixStatus =
  | 'none'
  | 'preparing'
  | 'proposed'
  | 'pr_open'
  | 'pr_merged'
  | 'pr_closed'
  | 'verified'
  | 'verify_failed'
/** Status of a Fix entity. */
export type FixState = 'preparing' | 'proposed' | 'pr_open' | 'pr_merged' | 'pr_closed' | 'failed'

export type EngineId = 'claude-code' | 'antigravity' | 'agent-engine'
export type Effort = 'low' | 'medium' | 'high' | 'max'

export type ScanMethod = 'repository' | 'continuous' | 'scheduled'
export type ScanStatus =
  | 'queued'
  | 'preparing'
  | 'discovering'
  | 'analyzing'
  | 'finalizing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'budget_exhausted'
export type ScanPhase = 'queued' | 'preparing' | 'discovering' | 'analyzing' | 'finalizing' | 'done'

export type EvidenceRole = 'entrypoint' | 'root_control' | 'sink' | 'context'
export type MatchBasis = 'first_seen' | 'fingerprint' | 'location' | 'semantic' | 'manual'
export type ActorType = 'user' | 'system' | 'engine'

// ── People, repositories, engines ───────────────────────────────────────────

export interface User {
  id: string
  name: string
  initials: string
  photo?: string | null
}

export interface Repository {
  /** Also the value of the `?repo=` search parameter. */
  id: string
  /** `org/name` */
  fullName: string
  org: string
  name: string
  defaultBranch: string
  language: string
  ownerId: string | null
  sourceKind: 'local_path' | 'git_url'
  /** Continuous monitoring (scan on new commits / pull requests). */
  prReviews: 'enabled' | 'disabled'
  /** Human-readable schedule, or null when none is configured. */
  schedule: string | null
  lastScannedAt: string | null
  lastScanId: string | null
}

export type AuthState = 'authenticated' | 'expiring' | 'expired' | 'not_configured'
export type CapabilitySupport = 'yes' | 'partial' | 'no'

export interface EngineModel {
  id: string
  label: string
  efforts: Effort[]
  isDefault?: boolean
}

export interface Engine {
  id: EngineId
  name: string
  /** CLI or SDK version; null when not installed. */
  version: string | null
  installed: boolean
  binaryPath: string | null
  auth: {
    state: AuthState
    /** e.g. "Subscription login", "API key" */
    strategy: string
    account: string | null
    expiresAt: string | null
    checkedAt: string | null
  }
  models: EngineModel[]
  capabilities: {
    structuredOutput: CapabilitySupport
    costReporting: CapabilitySupport
    budgetLimit: CapabilitySupport
  }
  capabilityNotes: Partial<Record<'structuredOutput' | 'costReporting' | 'budgetLimit', string>>
  note?: string
}

// ── Scans ───────────────────────────────────────────────────────────────────

export interface EngineRun {
  id: string
  scanId: string
  stage: 'discover' | 'analyze' | 'finalize'
  /** What the run worked on: a packet of paths or a candidate title. */
  subject: string
  engine: EngineId
  engineVersion: string
  model: string
  effort: Effort
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  startedAt: string | null
  durationSec: number | null
  /** null = not reported yet / unavailable. */
  costUsd: number | null
  outputVia: 'structured_output' | 'json_block' | null
  terminalReason?: string
}

export interface ScanDenial {
  at: string
  tool: string
  target: string
  reason: string
}

/** One step of the phase band. startedAt null = not reached; finishedAt null = the current phase of an active scan. */
export interface ScanPhaseSpan {
  phase: ScanPhase
  startedAt: string | null
  finishedAt: string | null
}

export interface ScanCoverage {
  reviewedFiles: number
  totalFiles: number
  /** Paths the scan could not finish reviewing, with the reason. */
  unfinished: { path: string; reason: string }[]
  /** Paths excluded by rule or removed before the engine saw them. */
  excluded: { path: string; reason: string }[]
}

export interface Scan {
  id: string
  name: string
  repositoryId: string
  branch: string
  commitSha: string
  method: ScanMethod
  scope: { kind: 'full' } | { kind: 'paths'; paths: string[] }
  engine: EngineId
  engineVersion: string
  model: string
  effort: Effort
  initiatedBy: { type: 'user' | 'schedule' | 'commit'; label: string; userId?: string }
  status: ScanStatus
  queuedAt: string
  startedAt: string | null
  finishedAt: string | null
  durationSec: number | null
  /** Confirmed observations written by this scan. null while running. */
  findingsCount: number | null
  /** Candidates raised so far (provisional while running). */
  candidatesCount: number
  /** Analyze-phase progress: candidates analysed / candidates to analyse. */
  analyzed: number
  analyzeTotal: number
  budgetUsd: number | null
  /** null = pending. */
  costUsd: number | null
  costSource: CostSource
  /** The six phases, in order (SCAN_PHASES). */
  phases: ScanPhaseSpan[]
  /** Most recently read files, newest first (running scans). */
  recentFiles: string[]
  coverage: ScanCoverage
  denials: ScanDenial[]
  warnings: string[]
  error: string | null
  runs: EngineRun[]
}

// ── Findings ────────────────────────────────────────────────────────────────

export interface CodeLocation {
  path: string
  startLine: number
  endLine: number
  role?: EvidenceRole
}

export interface CodeEvidence {
  id: string
  label: string
  path: string
  language: string
  /** First line number of `code`. */
  startLine: number
  code: string
  /** Line range the evidence is about (inclusive, absolute line numbers). */
  highlight: { startLine: number; endLine: number }
  role: EvidenceRole
  explanation: string
  commitSha: string
  /** The app re-read these lines from the snapshot and they matched. */
  verified: boolean
  /** Absolute line numbers where a secret was masked. */
  redactions: number[]
}

export interface Reachability {
  attacker: string
  entrypoint: string
  preconditions: string
  source: string
  sink: string
  outcome: string
}

export interface DataFlowStep {
  step: string
  location: string
  detail: string
}

export interface TechnicalAnalysis {
  rootCause: string
  impact: string
  preconditions: string[]
  reachability: Reachability
  dataFlow: DataFlowStep[]
  reviewChecklist: string[]
  blindSpots: string[]
  existingControls: string[]
  likelihoodNote: string
  limitations: string[]
  remediation: {
    summary: string
    tests: string[]
    preventiveControls: string[]
  }
  confidenceNote: string
}

export interface Validation {
  status: ValidationStatus
  method: ValidationMethod
  summary?: string
  assertions?: string[]
  counterEvidence?: string[]
  limitations?: string[]
}

export interface Observation {
  id: string
  findingId: string
  scanId: string
  engine: EngineId
  engineVersion: string
  model: string
  effort: Effort
  observedAt: string
  scanMethod: ScanMethod
  reportedSeverity: Severity
  /** Status as written by the scan (shown on the raw report screen). */
  reportedStatus: 'reportable' | 'needs_review'
  /** Title as the engine reported it, when it differs from the canonical one. */
  reportedTitle?: string
  location: CodeLocation
  commitSha: string
  matchBasis: MatchBasis
  /** The key that tied this observation to the finding. */
  matchKey: string
}

export interface FindingEvent {
  id: string
  at: string
  axis: 'workflow' | 'owner' | 'detection' | 'severity' | 'validation' | 'fix' | 'observation'
  /** Raw axis value (enum value for workflow / detection / fix / severity) or free text. */
  from?: string
  to?: string
  /** Set when a workflow event moves to / from `closed`. */
  fromCloseReason?: CloseReason
  toCloseReason?: CloseReason
  actorType: ActorType
  /** User name, "Vigilia Board", or an engine label. */
  actor: string
  actorId?: string
  note?: string
}

export interface FindingState {
  workflow: Workflow
  closeReason: CloseReason | null
  closeNote: string | null
  detection: DetectionState
  fixStatus: FixStatus
  ownerId: string | null
}

export interface Finding {
  schemaVersion: 'vigiliaboard.finding/1'
  id: string
  repositoryId: string
  fingerprint: string
  ruleId: string
  anchor: string
  category: string
  cwe: string[]
  title: string
  /** Paragraphs. */
  summary: string[]
  severity: { level: Severity; rationale?: string }
  confidence: { level: Level; rationale?: string }
  likelihood: { level: Level; why?: string }
  locations: CodeLocation[]
  state: FindingState
  validation: Validation
  /** Present on fully analysed findings only. */
  analysis?: TechnicalAnalysis
  codeEvidence?: CodeEvidence[]
  observations: Observation[]
  representativeObservationId: string
  events: FindingEvent[]
  fixId: string | null
  firstSeenAt: string
  lastSeenAt: string
}

// ── Fixes ───────────────────────────────────────────────────────────────────

export interface DiffLine {
  kind: 'context' | 'add' | 'del'
  text: string
}

export interface DiffHunk {
  oldStart: number
  newStart: number
  header?: string
  lines: DiffLine[]
}

export interface DiffFile {
  path: string
  status: 'modified' | 'added' | 'deleted'
  additions: number
  deletions: number
  hunks: DiffHunk[]
}

export interface FixCheck {
  name: string
  status: 'passed' | 'failed' | 'skipped'
  description: string
}

export interface Fix {
  id: string
  title: string
  summary: string
  /** Bullet points. */
  summaryPoints: string[]
  repositoryId: string
  findingIds: string[]
  status: FixState
  baseCommit: string
  branch: string
  engine: EngineId
  model: string
  createdAt: string
  updatedAt: string
  files: DiffFile[]
  checks: FixCheck[]
  pr: { number: number; url: string; state: 'open' | 'merged' | 'closed' } | null
  error?: string
}

// ── Usage ───────────────────────────────────────────────────────────────────

/** Who pays: the engine's subscription quota, or the owner of an API key. */
export type BillingSource = 'subscription_quota' | 'key_owner'
/** Where a cost figure comes from. */
export type CostSource = 'engine_reported' | 'app_estimated' | 'none'

/** One day of one repository × scan method × engine × model × billing source. */
export interface UsageRecord {
  /** YYYY-MM-DD */
  date: string
  repositoryId: string
  method: ScanMethod
  engine: EngineId
  model: string
  billingSource: BillingSource
  scans: number
  inputTokens: number
  outputTokens: number
  /** null = not finalised yet (show "Pending", never 0). */
  costUsd: number | null
  costSource: CostSource
}
