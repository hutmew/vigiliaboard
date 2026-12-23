import { useState } from 'react'
import { arrowKeys, ChartLegend, TableTwin, Tooltip } from '@/components/charts/ChartContent'
import { labelStep, niceTicks, showsLabel } from '@/components/charts/axis'
import { useWidth } from '@/components/charts/useWidth'

const GAP = 2
const RADIUS = 4
const MAX_BAR = 24

/** A column segment from `bottom` up `h` pixels; the topmost segment gets the rounded end. */
function vBarPath(x: number, bottom: number, w: number, h: number, rounded: boolean): string {
  const r = rounded ? Math.min(RADIUS, h, w / 2) : 0
  const top = bottom - h
  return `M${x},${bottom}V${top + r}A${r},${r} 0 0 1 ${x + r},${top}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${top + r}V${bottom}Z`
}

export interface StackSeries {
  key: string
  label: string
  color: string
  /** One value per x; null = nothing final yet (Pending), left out of the column and named in the tooltip. */
  values: readonly (number | null)[]
}

/**
 * One column per x, its series stacked in series order from the baseline.
 * A column with something not final yet gets a small ring above it: a null
 * value, or `pending` at that x when part of it is final and part is not.
 */
export function StackedBarChart({
  x,
  series,
  pending: pendingAt = [],
  label,
  formatX = (v) => v,
  formatValue = (n) => n.toLocaleString('en-US'),
  height = 200,
}: {
  x: readonly string[]
  series: readonly StackSeries[]
  /** Per x: true when some of it is not final yet, even though its column shows the final part. */
  pending?: readonly boolean[]
  label: string
  formatX?: (x: string) => string
  formatValue?: (n: number) => string
  height?: number
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const M = { left: 44, right: 8, top: 12, bottom: 22 }
  const plotW = Math.max(0, width - M.left - M.right)
  const plotH = height - M.top - M.bottom
  const totals = x.map((_, i) => series.reduce((n, s) => n + (s.values[i] ?? 0), 0))
  const pending = x.map((_, i) => pendingAt[i] === true || series.some((s) => s.values[i] === null))
  const ticks = niceTicks(Math.max(0, ...totals), series.every((s) => s.values.every((v) => v === null || Number.isInteger(v))))
  const top = ticks.at(-1) ?? 1
  const slot = plotW / Math.max(1, x.length)
  const barW = Math.min(MAX_BAR, slot * 0.62)
  const bottom = M.top + plotH
  const h = (v: number) => (v / top) * plotH
  const step = labelStep(x.length, plotW)

  return (
    <div className="flex flex-col gap-2">
      {series.length > 1 && <ChartLegend items={series.map((s) => ({ label: s.label, color: s.color, shape: 'rect' }))} />}
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={height} role="group" aria-label={label} className="block" onKeyDown={arrowKeys(x.length, hover, setHover)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={M.left + plotW} y1={bottom - h(t)} y2={bottom - h(t)} stroke={t === 0 ? 'var(--ag-line-strong)' : 'var(--ag-line)'} />
                <text x={M.left - 6} y={bottom - h(t)} dominantBaseline="middle" textAnchor="end" className="fill-fg-subtle text-label tnum">
                  {formatValue(t)}
                </text>
              </g>
            ))}
            {x.map((v, i) => {
              const bx = M.left + i * slot + (slot - barW) / 2
              const parts = series.map((s) => ({ key: s.key, color: s.color, value: s.values[i] ?? 0 })).filter((p) => p.value > 0)
              let base = bottom
              return (
                <g key={v} opacity={hover !== null && hover !== i ? 0.5 : 1}>
                  {parts.map((p, j) => {
                    const full = h(p.value)
                    const gap = j > 0 && full > GAP + 1 ? GAP : 0
                    const d = vBarPath(bx, base - gap, barW, full - gap, j === parts.length - 1)
                    base -= full
                    return <path key={p.key} d={d} fill={p.color} />
                  })}
                  {pending[i] && <circle cx={bx + barW / 2} cy={base - 7} r={3} fill="none" stroke="var(--ag-fg-subtle)" strokeWidth={1.5} />}
                  {showsLabel(i, x.length, step) && (
                    <text x={bx + barW / 2} y={height - 6} textAnchor="middle" className="fill-fg-subtle text-label tnum">
                      {formatX(v)}
                    </text>
                  )}
                  <rect
                    x={M.left + i * slot}
                    y={M.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    tabIndex={i === (hover ?? 0) ? 0 : -1}
                    aria-label={`${formatX(v)}: ${formatValue(totals[i] ?? 0)}${pending[i] ? ', some costs pending' : ''}`}
                    className="outline-none"
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  />
                </g>
              )
            })}
          </svg>
        )}
        {hover !== null && x[hover] !== undefined && (
          <Tooltip
            before={M.left + hover * slot + (slot - barW) / 2}
            after={M.left + hover * slot + (slot + barW) / 2}
            y={M.top + plotH / 2}
            width={width}
            shape="rect"
            title={formatX(x[hover])}
            rows={[
              ...series.map((s) => {
                const v = s.values[hover]
                return { color: s.color, value: v === null || v === undefined ? 'Pending' : formatValue(v), label: s.label }
              }),
              { value: formatValue(totals[hover] ?? 0), label: pending[hover] ? 'Total so far' : 'Total' },
            ]}
          />
        )}
        <TableTwin
          caption={label}
          head={['', ...series.map((s) => s.label), 'Total']}
          rows={x.map((v, i) => [
            formatX(v),
            ...series.map((s) => {
              const value = s.values[i]
              return value === null || value === undefined ? 'Pending' : formatValue(value)
            }),
            formatValue(totals[i] ?? 0),
          ])}
        />
      </div>
    </div>
  )
}
