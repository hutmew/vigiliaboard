/** Round axis ticks from 0 that cover `max`. Whole numbers only when the data is whole. */
export function niceTicks(max: number, integer: boolean, count = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const steps = (integer ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map((m) => m * mag)
  const step = Math.max(integer ? 1 : 0, steps.find((s) => s >= raw) ?? 10 * mag)
  const top = Math.ceil(max / step) * step
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Number((i * step).toFixed(6)))
}

/** Every how many x positions a label fits without colliding. */
export function labelStep(count: number, plotWidth: number, labelWidth = 48): number {
  return Math.max(1, Math.ceil((count * labelWidth) / Math.max(1, plotWidth)))
}

/** Labels every `step`-th x and always the last, dropping a stepped label that would crowd the last one. */
export const showsLabel = (i: number, count: number, step: number): boolean => i === count - 1 || (i % step === 0 && count - 1 - i >= step)
