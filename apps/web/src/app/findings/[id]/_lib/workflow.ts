import { currentUser } from '@/data/base'
import { CLOSE_REASON_LABEL, WORKFLOW_LABEL, WORKFLOWS } from '@/data/display'
import { assignOwner, canStartFix, setWorkflow, type OpenWorkflow } from '@/data/store'
import type { CloseReason, DetectionState, Finding, FixStatus, ValidationStatus, Workflow, User } from '@/data/types'
import type { MenuEntry } from '@/components/menu'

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
type FixCta =
  | { kind: 'start'; label: string }
  | { kind: 'open'; label: string; primary: boolean; fixId: string }
  | null

export function fixCta(f: Finding): FixCta {
  if (canStartFix(f)) return { kind: 'start', label: f.state.fixStatus === 'verify_failed' ? 'Retry fix' : 'Start fix' }
  if (!f.fixId) return null
  const review = f.state.fixStatus === 'proposed'
  return { kind: 'open', label: review ? 'Review fix' : 'View fix', primary: review, fixId: f.fixId }
}

export function ownerItems(f: Finding, users: readonly User[]): MenuEntry[] {
  return [
    ...users.map((u) => ({
      avatar: u,
      label: u.id === currentUser.id ? `${u.name} (you)` : u.name,
      checked: f.state.ownerId === u.id,
      onSelect: () => assignOwner([f.id], u.id),
    })),
    { separator: true as const },
    { label: 'Unassigned', checked: f.state.ownerId === null, onSelect: () => assignOwner([f.id], null) },
  ]
}

export function statusItems(f: Finding, onClose: () => void): MenuEntry[] {
  return [
    ...WORKFLOWS.filter((w): w is OpenWorkflow => w !== 'closed').map((w) => ({
      label: WORKFLOW_LABEL[w],
      checked: f.state.workflow === w,
      onSelect: () => setWorkflow([f.id], w),
    })),
    { separator: true as const },
    { label: 'Closed…', checked: f.state.workflow === 'closed', onSelect: onClose },
  ]
}
