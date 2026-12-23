const SLOTS = [
  'var(--ag-chart-1)',
  'var(--ag-chart-2)',
  'var(--ag-chart-3)',
  'var(--ag-chart-4)',
  'var(--ag-chart-5)',
  'var(--ag-chart-6)',
  'var(--ag-chart-7)',
  'var(--ag-chart-8)',
] as const

/** De-emphasis, for "Other". */
export const OTHER_COLOR = 'var(--ag-neutral)'

/**
 * The colour of categorical slot `index` (0–7), assigned by the entity's fixed
 * place (usageBy's colorIndex, a fixed list's index). null or a ninth series
 * gets the "Other" grey: hues are never cycled.
 */
export const chartColor = (index: number | null): string => (index === null ? OTHER_COLOR : (SLOTS[index] ?? OTHER_COLOR))
