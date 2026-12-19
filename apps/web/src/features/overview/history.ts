import { lastDays } from '@/data/metrics'

interface Snapshot {
  open: number
  priority: number
}

const mockDailyHistory: Record<string, [open: number, priority: number][]> = {
  'payments-api': [
    [4, 2], [5, 2], [5, 3], [6, 3], [5, 2], [4, 2], [6, 3], [7, 3], [6, 3], [7, 4],
    [8, 4], [8, 4], [7, 3], [6, 3], [5, 2], [6, 2], [6, 3], [7, 4], [7, 3], [6, 3],
    [5, 2], [5, 2], [6, 3], [8, 4], [8, 4], [7, 4], [7, 3], [6, 3], [6, 3],
  ],
  'web-console': [
    [3, 1], [4, 1], [4, 1], [3, 1], [3, 2], [4, 2], [4, 2], [5, 2], [5, 2], [5, 2],
    [5, 2], [6, 3], [6, 3], [5, 2], [4, 2], [4, 2], [5, 2], [6, 2], [5, 2], [5, 1],
    [4, 2], [5, 2], [6, 2], [6, 2], [7, 3], [6, 2], [5, 2], [6, 2], [6, 2],
  ],
  infra: [
    [2, 1], [2, 1], [3, 2], [3, 2], [3, 1], [2, 1], [2, 1], [2, 1], [3, 1], [2, 1],
    [3, 1], [3, 2], [3, 2], [3, 2], [2, 2], [3, 2], [3, 2], [4, 2], [4, 2], [3, 2],
    [3, 2], [2, 1], [3, 1], [3, 2], [4, 2], [4, 2], [3, 2], [3, 1], [3, 2],
  ],
  'mobile-gateway': [
    [2, 1], [2, 1], [2, 1], [3, 1], [2, 0], [2, 0], [2, 0], [3, 1], [2, 1], [2, 1],
    [3, 1], [3, 1], [3, 1], [2, 1], [2, 1], [2, 1], [3, 1], [3, 1], [4, 1], [3, 1],
    [3, 1], [3, 1], [3, 1], [3, 1], [4, 2], [3, 1], [3, 1], [2, 1], [3, 1],
  ],
}

export function snapshots(scope: string | null, days: number, today: Snapshot) {
  const repos = scope ? [mockDailyHistory[scope] ?? []] : Object.values(mockDailyHistory)
  return lastDays(30).map((date, i, dates) => {
    if (i === dates.length - 1) return { date, ...today }
    const totals = { open: 0, priority: 0 }
    for (const repo of repos) {
      const point = repo[i]
      if (!point) continue
      totals.open += point[0]
      totals.priority += point[1]
    }
    return { date, ...totals }
  }).slice(-days)
}
