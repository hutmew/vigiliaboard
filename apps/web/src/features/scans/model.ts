import { SCAN_STATUS } from '@/data/display'
import type { Scan, ScanMethod } from '@/data/types'

export const METHODS: readonly ScanMethod[] = ['repository', 'continuous', 'scheduled']

/** When the scan started, or entered the queue if it has not started. */
export const startedOrQueued = (s: Scan): string => s.startedAt ?? s.queuedAt

/** Seconds a running scan has run, at `now` (epoch ms). */
export const elapsedSec = (s: Scan, now: number): number => (s.startedAt ? Math.max(0, (now - Date.parse(s.startedAt)) / 1000) : 0)

/** How long the scan took, or has taken so far. null while queued. */
export function durationAt(s: Scan, now: number): number | null {
  if (s.durationSec !== null) return s.durationSec
  return SCAN_STATUS[s.status].active && s.startedAt ? elapsedSec(s, now) : null
}
