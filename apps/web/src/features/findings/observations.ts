import type { Observation } from '@/data/types'

export const REPORTED_STATUS_LABEL: Record<Observation['reportedStatus'], string> = {
  reportable: 'Reportable',
  needs_review: 'Needs review',
}

/** "src/routes/refunds.ts:41–52" */
export const lineRange = (l: { path: string; startLine: number; endLine: number }): string =>
  `${l.path}:${l.startLine === l.endLine ? l.startLine : `${l.startLine}–${l.endLine}`}`
