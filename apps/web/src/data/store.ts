import { useSyncExternalStore } from 'react'
import { apply, canStartFix as eligibleForFix, type Action, type Db, type NewScanInput, type OpenWorkflow } from './actions'
import { NOW, builtInEnginesSupported } from './base'
import { findings } from './findings'
import { fixes } from './fixes'
import { getCurrentUser } from './profile'
import { scans } from './scans'
import type { CloseReason, Finding, Fix, Scan } from './types'

let db: Db = { findings, fixes, scans }
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function commit(action: Action): void {
  db = apply(db, action, { at: NOW, actor: getCurrentUser() })
  for (const listener of listeners) listener()
}

// ── Reading ─────────────────────────────────────────────────────────────────

/** The whole database, with this tab's changes. */
export const useDb = (): Db => useSyncExternalStore(subscribe, () => db)
export const useFindings = (): readonly Finding[] => useDb().findings
export const useFixes = (): readonly Fix[] => useDb().fixes
/** Newest first. */
export const useScans = (): readonly Scan[] => useDb().scans
export const useFinding = (id: string | undefined): Finding | undefined => useDb().findings.find((f) => f.id === id)
export const useFix = (id: string | undefined): Fix | undefined => useDb().fixes.find((f) => f.id === id)
export const useScan = (id: string | undefined): Scan | undefined => useDb().scans.find((s) => s.id === id)

// ── Changing ────────────────────────────────────────────────────────────────

/** Mark as New, Triaged, In progress or Awaiting verification. Reopening clears the close reason. */
export const setWorkflow = (findingIds: readonly string[], workflow: OpenWorkflow): void =>
  commit({ type: 'setWorkflow', findingIds, workflow })

/** Close with a reason and a note. A blank note throws: ask for it first. */
export const closeFindings = (findingIds: readonly string[], reason: CloseReason, note: string): void =>
  commit({ type: 'close', findingIds, reason, note })

/** Set the owner, or null for Unassigned. */
export const assignOwner = (findingIds: readonly string[], ownerId: string | null): void =>
  commit({ type: 'assign', findingIds, ownerId })

const nextNumber = (ids: readonly string[], prefix: string): number =>
  Math.max(0, ...ids.map((id) => Number(id.slice(prefix.length))).filter(Number.isFinite)) + 1

const FIX_PREPARE_MS = 4000

/**
 * Start a fix for open findings of one repository (canStartFix). Creates a
 * Preparing fix and moves the findings to In progress; a few seconds later
 * Vigilia Board has prepared the change and the fix is Proposed, ready for Create PR.
 * Returns the fix id.
 */
export function startFix(findingIds: readonly string[]): string {
  const fixId = `fix_${String(nextNumber(db.fixes.map((f) => f.id), 'fix_')).padStart(3, '0')}`
  commit({ type: 'startFix', fixId, findingIds })
  setTimeout(() => commit({ type: 'proposeFix', fixId }), FIX_PREPARE_MS)
  return fixId
}

/** Open a pull request for a Proposed fix. Returns the PR number. */
export function createPr(fixId: string): number {
  const prNumber = Math.max(0, ...db.fixes.map((f) => f.pr?.number ?? 0)) + 1
  commit({ type: 'createPr', fixId, prNumber })
  return prNumber
}

/** Start a scan; it appears first in the list, in the Preparing phase. Returns the scan id. */
export function startScan(input: NewScanInput): string {
  const scanId = `scn_${nextNumber(db.scans.map((s) => s.id), 'scn_')}`
  commit({ type: 'startScan', scanId, input })
  return scanId
}

export const canStartFix = (finding: Finding) => builtInEnginesSupported && eligibleForFix(finding)
export type { NewScanInput, OpenWorkflow } from './actions'
