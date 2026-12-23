import type { Finding } from '@/data/types'

export type DetailLink = { to: string; state: { findingOrder: string[] } }

export function detailLink(id: string, search: URLSearchParams, findingOrder: string[]): DetailLink {
  return { to: `/findings/${id}?${search}`, state: { findingOrder } }
}

/** The findings before and after this one in list order, and its place. null when the list does not hold it. */
export function neighbours(order: readonly Finding[], id: string) {
  const i = order.findIndex((f) => f.id === id)
  if (i < 0) return null
  return { prev: order[i - 1], next: order[i + 1], position: i + 1, total: order.length }
}
