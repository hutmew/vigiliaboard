/**
 * Display vocabulary for the state axes: one table per axis, so screens look
 * up labels and tones instead of branching on enum values.
 */
import type {
  AuthState,
  CapabilitySupport,
  CloseReason,
  CostSource,
  BillingSource,
  DetectionState,
  Effort,
  EngineRun,
  EvidenceRole,
  FixState,
  FixStatus,
  Level,
  MatchBasis,
  ScanMethod,
  ScanPhase,
  ScanStatus,
  Severity,
  ValidationMethod,
  ValidationStatus,
  Workflow,
} from './types'

export type Tone = 'warning' | 'neutral' | 'success' | 'danger' | 'accent'

// ── Findings ────────────────────────────────────────────────────────────────

/** Highest first. */
export const SEVERITIES: readonly Severity[] = ['critical', 'high', 'medium', 'low', 'info']

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
}

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: 'var(--ag-sev-critical)',
  high: 'var(--ag-sev-high)',
  medium: 'var(--ag-sev-medium)',
  low: 'var(--ag-sev-low)',
  info: 'var(--ag-sev-info)',
}

/** Confidence and likelihood. */
export const LEVEL_LABEL: Record<Level, string> = { high: 'High', medium: 'Medium', low: 'Low' }

/** Every workflow value, in order. */
export const WORKFLOWS: readonly Workflow[] = ['new', 'triaged', 'in_progress', 'awaiting_verification', 'closed']

export const WORKFLOW_LABEL: Record<Workflow, string> = {
  new: 'New',
  triaged: 'Triaged',
  in_progress: 'In progress',
  awaiting_verification: 'Awaiting verification',
  closed: 'Closed',
}

export const CLOSE_REASONS: readonly CloseReason[] = ['fixed', 'false_positive', 'accepted_risk', 'duplicate', 'wont_fix']

export const CLOSE_REASON_LABEL: Record<CloseReason, string> = {
  fixed: 'Fixed',
  false_positive: 'False positive',
  accepted_risk: 'Accepted risk',
  duplicate: 'Duplicate',
  wont_fix: 'Won’t fix',
}

export type Stage = 'new' | 'triaged' | 'in_progress' | 'fixed' | 'closed_other'

export const STAGES: readonly Stage[] = ['new', 'triaged', 'in_progress', 'fixed', 'closed_other']

export const STAGE_LABEL: Record<Stage, string> = {
  new: 'New',
  triaged: 'Triaged',
  in_progress: 'In progress',
  fixed: 'Fixed',
  closed_other: 'Closed (other)',
}

/** CSS variable carrying each stage's colour. */
export const STAGE_COLOR: Record<Stage, string> = {
  new: 'var(--ag-status-new)',
  triaged: 'var(--ag-status-triaged)',
  in_progress: 'var(--ag-status-progress)',
  fixed: 'var(--ag-status-fixed)',
  closed_other: 'var(--ag-status-closed)',
}

export const DETECTION_LABEL: Record<DetectionState, string> = {
  new: 'New',
  persisting: 'Persisting',
  reopened: 'Reopened',
  not_observed: 'Not observed',
  unknown: 'Not rechecked',
}

/** Detection states that earn a small badge in the list; the rest stay quiet. */
export const DETECTION_BADGE: Partial<Record<DetectionState, { label: string; tone: Tone; hint: string }>> = {
  reopened: { label: DETECTION_LABEL.reopened, tone: 'warning', hint: 'Detected again after it was closed' },
  not_observed: { label: DETECTION_LABEL.not_observed, tone: 'neutral', hint: 'Not seen by the latest complete scan' },
  unknown: { label: DETECTION_LABEL.unknown, tone: 'neutral', hint: 'The latest scan did not cover this location' },
}

export const VALIDATION_LABEL: Record<ValidationStatus, string> = {
  confirmed: 'Confirmed',
  inconclusive: 'Inconclusive',
  unvalidated: 'Unvalidated',
}

export const VALIDATION_METHOD_LABEL: Record<ValidationMethod, string> = {
  source_review: 'Source review',
  runtime: 'Runtime check',
  human: 'Human review',
}

/** How an observation was tied to its finding (the Observations table's Match column). */
export const MATCH_BASIS_LABEL: Record<MatchBasis, string> = {
  first_seen: 'First seen',
  fingerprint: 'Fingerprint',
  location: 'Location',
  semantic: 'Semantic',
  manual: 'Manual',
}

/** Source evidence roles, as the code view annotates them. */
export const EVIDENCE_ROLE: Record<EvidenceRole, { label: string; tone: Tone }> = {
  entrypoint: { label: 'Entry point', tone: 'accent' },
  root_control: { label: 'Missing control', tone: 'warning' },
  sink: { label: 'Sensitive operation', tone: 'danger' },
  context: { label: 'Context', tone: 'neutral' },
}

/** The finding's fix_status axis, as Activity and the rail word it. */
export const FIX_STATUS_LABEL: Record<FixStatus, string> = {
  none: 'No fix',
  preparing: 'Preparing',
  proposed: 'Proposed',
  pr_open: 'PR open',
  pr_merged: 'PR merged',
  pr_closed: 'PR closed',
  verified: 'Verified',
  verify_failed: 'Verification failed',
}

/** The row-end action for each fix_status. null = no action. */
export const FIX_ACTION: Record<FixStatus, { label: string; variant: 'default' | 'outline' | 'ghost' } | null> = {
  none: null,
  preparing: { label: 'Preparing', variant: 'ghost' },
  proposed: { label: 'Review fix', variant: 'default' },
  pr_open: { label: 'PR open', variant: 'ghost' },
  pr_merged: { label: 'Merged', variant: 'ghost' },
  pr_closed: { label: 'View fix', variant: 'outline' },
  verified: { label: 'Verified', variant: 'ghost' },
  verify_failed: { label: 'View fix', variant: 'outline' },
}

// ── Fixes ───────────────────────────────────────────────────────────────────

export const FIX_STATE: Record<FixState, { label: string; tone: Tone }> = {
  preparing: { label: 'Preparing', tone: 'neutral' },
  proposed: { label: 'Proposed', tone: 'accent' },
  pr_open: { label: 'PR open', tone: 'accent' },
  pr_merged: { label: 'Merged', tone: 'success' },
  pr_closed: { label: 'PR closed', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
}

/** The happy path the Fix status card steps through. */
export const FIX_STEPS: readonly FixState[] = ['preparing', 'proposed', 'pr_open', 'pr_merged']

// ── Scans and engines ───────────────────────────────────────────────────────

export const SCAN_METHOD_LABEL: Record<ScanMethod, string> = {
  repository: 'Repository scan',
  continuous: 'Continuous monitoring',
  scheduled: 'Scheduled scan',
}

/** What a scan status means on screen: active (queued, or running with its phase), or how it ended. A count of active scans reads "running or queued". */
export const SCAN_STATUS: Record<ScanStatus, { label: string; active: boolean; tone: Tone }> = {
  queued: { label: 'Queued', active: true, tone: 'neutral' },
  preparing: { label: 'Preparing', active: true, tone: 'accent' },
  discovering: { label: 'Discovering', active: true, tone: 'accent' },
  analyzing: { label: 'Analyzing', active: true, tone: 'accent' },
  finalizing: { label: 'Finalizing', active: true, tone: 'accent' },
  completed: { label: 'Scanned', active: false, tone: 'success' },
  failed: { label: 'Scan failed', active: false, tone: 'danger' },
  cancelled: { label: 'Scan cancelled', active: false, tone: 'neutral' },
  budget_exhausted: { label: 'Scan hit budget', active: false, tone: 'warning' },
}

/** The phase band, in order. */
export const SCAN_PHASES: readonly ScanPhase[] = ['queued', 'preparing', 'discovering', 'analyzing', 'finalizing', 'done']

export const SCAN_PHASE_LABEL: Record<ScanPhase, string> = {
  queued: 'Queued',
  preparing: 'Preparing',
  discovering: 'Discovering',
  analyzing: 'Analyzing',
  finalizing: 'Finalizing',
  done: 'Done',
}

export const RUN_STATUS: Record<EngineRun['status'], { label: string; tone: Tone }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Running', tone: 'accent' },
  succeeded: { label: 'Succeeded', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const EFFORT_LABEL: Record<Effort, string> = { low: 'Low', medium: 'Medium', high: 'High', max: 'Max' }

export const AUTH_STATE: Record<AuthState, { label: string; tone: Tone }> = {
  authenticated: { label: 'Signed in', tone: 'success' },
  expiring: { label: 'Expires soon', tone: 'warning' },
  expired: { label: 'Expired', tone: 'danger' },
  not_configured: { label: 'Not configured', tone: 'neutral' },
}

export const CAPABILITY_LABEL = {
  structuredOutput: 'Structured output',
  costReporting: 'Cost reporting',
  budgetLimit: 'Budget limit',
} as const

export const CAPABILITY_SUPPORT: Record<CapabilitySupport, { label: string; tone: Tone }> = {
  yes: { label: 'Supported', tone: 'success' },
  partial: { label: 'Partial', tone: 'warning' },
  no: { label: 'Not supported', tone: 'neutral' },
}

// ── Usage ───────────────────────────────────────────────────────────────────

export const BILLING_SOURCE_LABEL: Record<BillingSource, string> = {
  subscription_quota: 'Subscription',
  key_owner: 'API key',
}

export const COST_SOURCE_LABEL: Record<CostSource, string> = {
  engine_reported: 'Reported by the engine',
  app_estimated: 'Estimated by Vigilia Board',
  none: 'Not reported',
}
