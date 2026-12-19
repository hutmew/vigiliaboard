import { browserPreference } from '@/lib/browserPreference'
import { ROWS_OPTIONS, type Rows } from '@/components/table'
import { currentUser } from '@/data/base'
import { ORDER_OPTIONS } from './model'

export const QUEUE_OPTIONS = [
  { value: 'open', label: 'Open findings' },
  { value: 'mine', label: 'Assigned to me' },
  { value: 'unassigned', label: 'Unassigned' },
  { value: 'all', label: 'All findings' },
] as const

export type ReviewDefaults = {
  queue: (typeof QUEUE_OPTIONS)[number]['value']
  order: (typeof ORDER_OPTIONS)[number]['value']
  rows: Rows
}

export const DEFAULT_REVIEW: ReviewDefaults = { queue: 'open', order: 'severity', rows: 10 }
const preferences = browserPreference<ReviewDefaults>(`vigiliaboard.reviewDefaults.${currentUser.id}`, DEFAULT_REVIEW, (saved) => ({
  queue: QUEUE_OPTIONS.find((o) => o.value === saved.queue)?.value ?? DEFAULT_REVIEW.queue,
  order: ORDER_OPTIONS.find((o) => o.value === saved.order)?.value ?? DEFAULT_REVIEW.order,
  rows: ROWS_OPTIONS.find((r) => r === saved.rows) ?? DEFAULT_REVIEW.rows,
}))

export const useReviewDefaults = preferences.useValue
export const saveReviewDefaults = preferences.save
