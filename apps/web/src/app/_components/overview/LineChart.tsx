import { useId, useState } from 'react'
import { arrowKeys, ChartLegend, TableTwin, Tooltip } from '@/components/charts/ChartContent'
import { labelStep, niceTicks, showsLabel } from '@/components/charts/axis'
import { useWidth } from '@/components/charts/useWidth'

function curve(values: readonly number[], x: (i: number) => number, y: (value: number) => number) {
  const points = values.map(y)
  const slope = points.map((point, i) => {
    const left = point - (points[i - 1] ?? point)
    const right = (points[i + 1] ?? point) - point
    if (i === 0) return right
    if (i === points.length - 1) return left
    return left * right > 0 ? (2 * left * right) / (left + right) : 0
  })
  return points.map((point, i) => {
    if (!i) return `M${x(i)},${point}`
    const dx = (x(i) - x(i - 1)) / 3
    return `C${x(i - 1) + dx},${points[i - 1]! + slope[i - 1]! / 3} ${x(i) - dx},${point - slope[i]! / 3} ${x(i)},${point}`
  }).join(' ')
}

export interface LineSeries {
  key: string
  label: string
  color: string
  /** One value per x. */
  values: readonly number[]
}

/** Lines over a shared x (dates). A crosshair snaps to the nearest x and lists every series there. */
export function LineChart({
  x,
  series,
  label,
  formatX = (v) => v,
  formatValue = (n) => n.toLocaleString('en-US'),
  height = 180,
}: {
  x: readonly string[]
  series: readonly LineSeries[]
  label: string
  formatX?: (x: string) => string
  formatValue?: (n: number) => string
  height?: number
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const gradient = useId()
  const M = { left: 24, right: 7, top: 12, bottom: 28 }
  const plotW = Math.max(0, width - M.left - M.right)
  const plotH = height - M.top - M.bottom
  const all = series.flatMap((s) => s.values)
  const ticks = niceTicks(Math.max(0, ...all), all.every(Number.isInteger), 5)
  const top = ticks.at(-1) ?? 1
  const xAt = (i: number) => M.left + (x.length <= 1 ? plotW / 2 : (i / (x.length - 1)) * plotW)
  const yAt = (v: number) => M.top + plotH - (v / top) * plotH
  const step = labelStep(x.length, plotW, 70)
  const last = x.length - 1

  const pick = (clientX: number, box: DOMRect) => {
    const rel = (clientX - box.left - M.left) / Math.max(1, plotW)
    setHover(Math.min(last, Math.max(0, Math.round(rel * last))))
  }

  return (
    <div className="flex flex-col gap-2">
      {series.length > 1 && <ChartLegend items={series.map((s) => ({ label: s.label, color: s.color, shape: 'line' }))} />}
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={height} role="group" aria-label={label} className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={M.left + plotW} strokeDasharray={t === 0 ? undefined : "4 4"} y1={yAt(t)} y2={yAt(t)} stroke={t === 0 ? 'var(--ag-line-strong)' : 'var(--ag-line)'} />
                <text x={M.left - 9} y={yAt(t)} dominantBaseline="middle" textAnchor="end" className="fill-fg-subtle text-label tnum">
                  {formatValue(t)}
                </text>
              </g>
            ))}
            {x.map((v, i) =>
              showsLabel(i, x.length, step) ? (
                <text key={v} x={xAt(i)} y={height - 6} textAnchor={i === last && x.length > 1 ? 'end' : i === 0 ? 'start' : 'middle'} className="fill-fg-subtle text-label tnum">
                  {formatX(v)}
                </text>
              ) : null,
            )}
            {hover !== null && <line x1={xAt(hover)} x2={xAt(hover)} y1={M.top} y2={M.top + plotH} stroke="var(--ag-line-strong)" />}
            {series.map((s, index) => {
              const id = gradient + index
              const path = curve(s.values, xAt, yAt)
              return (
                <g key={s.key}>
                  <defs>
                    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor={s.color} stopOpacity={index ? 0.12 : 0.21} />
                      <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <path d={`${path} L${xAt(last)},${yAt(0)} H${xAt(0)} Z`} fill={`url(#${id})`} />
                  <path d={path} fill="none" stroke={s.color} strokeWidth={2.4} strokeLinecap="round" />
                </g>
              )
            })}
            {series.map((s) => {
              const i = hover ?? last
              const v = s.values[i]
              return v === undefined ? null : (
                <circle key={s.key} cx={xAt(i)} cy={yAt(v)} r={4} fill={s.color} stroke="var(--ag-bg-surface)" strokeWidth={2} />
              )
            })}
            <rect
              x={M.left}
              y={M.top}
              width={plotW}
              height={plotH}
              fill="transparent"
              tabIndex={0}
              aria-label={`${label}. Use the arrow keys to read each day.`}
              className="outline-none"
              onPointerMove={(e) => pick(e.clientX, e.currentTarget.ownerSVGElement!.getBoundingClientRect())}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover((h) => h ?? last)}
              onBlur={() => setHover(null)}
              onKeyDown={arrowKeys(x.length, hover, setHover)}
            />
          </svg>
        )}
        {hover !== null && x[hover] !== undefined && (
          <Tooltip
            before={xAt(hover)}
            after={xAt(hover)}
            y={M.top + plotH / 2}
            width={width}
            shape="line"
            title={formatX(x[hover])}
            rows={series.map((s) => ({ color: s.color, value: formatValue(s.values[hover] ?? 0), label: s.label }))}
          />
        )}
        <TableTwin caption={label} head={['', ...series.map((s) => s.label)]} rows={x.map((v, i) => [formatX(v), ...series.map((s) => formatValue(s.values[i] ?? 0))])} />
      </div>
    </div>
  )
}
