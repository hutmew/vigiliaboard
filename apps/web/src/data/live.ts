/**
 * Scans as they are now. The store keeps each scan as the mock data or the
 * New scan panel left it; these hooks move the active ones forward on the
 * live clock (simulate.ts). Every screen that shows a scan reads it here, so
 * Overview, Scans and Repositories agree on where a running scan stands.
 *
 * There is one clock. It ticks once a second while any screen shows an active
 * scan, and every hook re-reads it on the same tick. A finished scan's
 * findings count is read from the observations that point at it.
 */
import { useSyncExternalStore } from 'react'
import type { Db } from './actions'
import { NOW, repositoryById } from './base'
import { SCAN_STATUS } from './display'
import { advance, type ScanContext } from './simulate'
import { useDb } from './store'
import type { Scan } from './types'

const NOW_MS = Date.parse(NOW)
const LOADED_AT = Date.now()

/** The mock clock, running: NOW when the page loaded, plus the time since. */
const liveNow = (): number => NOW_MS + (Date.now() - LOADED_AT)

/** When this tab started each scan, on the live clock. A scan from the mock data was current at NOW. */
const startedHere = new Map<string, number>()

/** Call right after startScan(), so the new scan runs from this moment. */
export function noteStarted(scanId: string): void {
  startedHere.set(scanId, liveNow())
}

export const isActive = (s: Scan): boolean => SCAN_STATUS[s.status].active

// ── The clock ───────────────────────────────────────────────────────────────

let reading = liveNow()
const ticks = new Set<() => void>()
let timer: number | undefined

/** Starts the one-second tick with the first subscriber and stops it with the last. */
function subscribeClock(listener: () => void): () => void {
  if (ticks.size === 0) {
    reading = liveNow()
    timer = window.setInterval(() => {
      reading = liveNow()
      for (const tick of ticks) tick()
    }, 1000)
  }
  ticks.add(listener)
  return () => {
    ticks.delete(listener)
    if (ticks.size === 0) window.clearInterval(timer)
  }
}

const stopped = () => () => {}

/** The live clock: on the shared tick while `ticking`, else its last reading (nothing on screen depends on it then). */
const useLiveClock = (ticking: boolean): number => useSyncExternalStore(ticking ? subscribeClock : stopped, () => reading)

// ── Reading scans ───────────────────────────────────────────────────────────

/** Every scan as it is now, newest first as stored, and the clock they were read at. */
export function useLiveScans(): { scans: Scan[]; now: number } {
  const db = useDb()
  const now = useLiveClock(db.scans.some(isActive))
  return { scans: db.scans.map((s) => live(s, now, db)), now }
}

/** One scan as it is now (undefined for an unknown id), and the clock it was read at. */
export function useLiveScan(id: string | undefined): { scan: Scan | undefined; now: number } {
  const db = useDb()
  const stored = db.scans.find((s) => s.id === id)
  const now = useLiveClock(stored ? isActive(stored) : false)
  return { scan: stored && live(stored, now, db), now }
}

function live(scan: Scan, now: number, db: Db): Scan {
  if (!isActive(scan)) {
    // A finished scan's findings are the findings holding an observation from it, so the count and the list agree.
    return { ...scan, findingsCount: db.findings.filter((f) => f.observations.some((o) => o.scanId === scan.id)).length }
  }
  const origin = startedHere.get(scan.id) ?? NOW_MS
  return advance(scan, { t: (now - origin) / 1000, origin }, contextOf(scan, db))
}

// ── What a scan reads ───────────────────────────────────────────────────────

/** The files a scan of this repository and scope reads: paths other scans read and findings point at, in scope. */
function contextOf(scan: Scan, db: Db): ScanContext {
  const known = new Set([
    ...db.scans.filter((s) => s.repositoryId === scan.repositoryId).flatMap((s) => s.recentFiles),
    ...db.findings.filter((f) => f.repositoryId === scan.repositoryId).flatMap((f) => f.locations.map((l) => l.path)),
  ])
  const scope = scan.scope
  const files = scope.kind === 'full' ? [...known] : [...known].filter((p) => scope.paths.some((g) => covers(g, p))).concat(guessFiles(scan))
  const recent = [...scan.recentFiles].reverse()
  const lastFull = db.scans.find((s) => s.repositoryId === scan.repositoryId && s.scope.kind === 'full' && s.coverage.totalFiles > 0)
  return {
    files: [...new Set([...recent, ...files])],
    totalFiles: scope.kind === 'full' ? (lastFull?.coverage.totalFiles ?? 240) : Math.max(files.length, 12 * scope.paths.length),
  }
}

/** Strips a trailing "/**" or "/*": what is left is a folder or a file. */
const baseOf = (glob: string): string => glob.replace(/\/?\*.*$/, '').replace(/\/$/, '')

/** A scope path covers a file when it names it or a folder above it. */
export function covers(glob: string, path: string): boolean {
  const base = baseOf(glob)
  return base === '' || path === base || path.startsWith(`${base}/`)
}

const EXTENSION: Record<string, string> = { TypeScript: 'ts', Go: 'go', HCL: 'tf' }

/** A few plausible files under each folder in scope, so a scope with no known file still reads something. */
function guessFiles(scan: Scan): string[] {
  if (scan.scope.kind === 'full') return []
  const language = repositoryById(scan.repositoryId)?.language.split(' ')[0] ?? ''
  const ext = EXTENSION[language] ?? 'ts'
  return scan.scope.paths.flatMap((glob) => {
    const base = baseOf(glob)
    return /\.\w+$/.test(base) ? [base] : ['index', 'handlers', 'config'].map((name) => `${base || 'src'}/${name}.${ext}`)
  })
}
