import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { cn } from '@/lib/cn'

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

const GAP = 2
const RADIUS = 4
const MAX_BAR = 24

// ── Shared pieces ───────────────────────────────────────────────────────────

function useWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

/** Round axis ticks from 0 that cover `max`. Whole numbers only when the data is whole. */
function niceTicks(max: number, integer: boolean, count = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const steps = (integer ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map((m) => m * mag)
  const step = Math.max(integer ? 1 : 0, steps.find((s) => s >= raw) ?? 10 * mag)
  const top = Math.ceil(max / step) * step
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Number((i * step).toFixed(6)))
}

/** A bar growing right from x0, square at the baseline, rounded at the data end. */
function hBarPath(x0: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w, h / 2)
  return `M${x0},${y}H${x0 + w - r}A${r},${r} 0 0 1 ${x0 + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x0 + w - r},${y + h}H${x0}Z`
}

/** A column segment from `bottom` up `h` pixels; the topmost segment gets the rounded end. */
function vBarPath(x: number, bottom: number, w: number, h: number, rounded: boolean): string {
  const r = rounded ? Math.min(RADIUS, h, w / 2) : 0
  const top = bottom - h
  return `M${x},${bottom}V${top + r}A${r},${r} 0 0 1 ${x + r},${top}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${top + r}V${bottom}Z`
}

/** Every how many x positions a label fits without colliding. */
function labelStep(count: number, plotWidth: number, labelWidth = 48): number {
  return Math.max(1, Math.ceil((count * labelWidth) / Math.max(1, plotWidth)))
}

/** Labels every `step`-th x and always the last, dropping a stepped label that would crowd the last one. */
const showsLabel = (i: number, count: number, step: number): boolean => i === count - 1 || (i % step === 0 && count - 1 - i >= step)

export interface LegendItem {
  label: string
  color: string
  /** Mirrors the mark: a line key for lines, a square for bars. */
  shape: 'line' | 'rect'
}

/** Series names with their keys, in series order. Shown above any chart of two or more series. */
export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <svg aria-hidden width="14" height="10" className="shrink-0">
            {item.shape === 'line' ? (
              <line x1="0" x2="12" y1="5" y2="5" stroke={item.color} strokeWidth="2" strokeLinecap="round" />
            ) : (
              <rect x="1" y="0" width="10" height="10" rx="2" fill={item.color} />
            )}
          </svg>
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/** A series key in a tooltip row, shaped like the mark: a short stroke for a line, a square for a bar. */
const Key = ({ color, shape }: { color: string; shape: LegendItem['shape'] }) =>
  shape === 'line' ? (
    <svg aria-hidden width="10" height="2" className="shrink-0">
      <line x1="0" x2="10" y1="1" y2="1" stroke={color} strokeWidth="2" />
    </svg>
  ) : (
    <svg aria-hidden width="8" height="8" className="shrink-0">
      <rect width="8" height="8" rx="2" fill={color} />
    </svg>
  )

/**
 * Floats beside the hovered mark: to the right of `after` when there is room,
 * otherwise to the left of `before` (pass the same x for both when the mark
 * has no width). Values lead, names follow.
 */
function Tooltip({
  before,
  after,
  y,
  width,
  shape,
  title,
  rows,
}: {
  before: number
  after: number
  y: number
  width: number
  shape: LegendItem['shape']
  title: string
  rows: readonly { color?: string; value: string; label: string }[]
}) {
  const flip = after > width * 0.6
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 surface-pop px-2.5 py-1.5 text-xs whitespace-nowrap"
      style={{ left: flip ? before : after, top: y, transform: `translate(${flip ? 'calc(-100% - 12px)' : '12px'}, -50%)` }}
    >
      <div className="mb-1 text-fg-muted">{title}</div>
      <ul className="flex flex-col gap-0.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2">
            {r.color && <Key color={r.color} shape={shape} />}
            <span className="font-strong text-fg tnum">{r.value}</span>
            <span className="text-fg-muted">{r.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The chart's numbers as a table, for screen readers. The sr-only box is a
 * div around the table: a table ignores height and overflow, so on its own it
 * would keep its full height and stretch the page below a long chart.
 */
function TableTwin({ caption, head, rows }: { caption: string; head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Moves a hovered index with the arrow keys. */
function arrowKeys(count: number, current: number | null, set: (i: number) => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const from = current ?? (e.key === 'ArrowRight' ? -1 : count)
    set(Math.min(count - 1, Math.max(0, from + (e.key === 'ArrowRight' ? 1 : -1))))
  }
}

// ── Horizontal bars ─────────────────────────────────────────────────────────

export interface BarDatum {
  key: string
  label: string
  value: number
  /** Defaults to slot 1. Pass a meaning colour only when the bars mean it (severity). */
  color?: string
}

/**
 * One bar per category, value at the tip, an x axis below. Give `onSelect` to
 * make each row a button (for example, to open the list behind a count).
 */
export function HBarChart({
  data,
  label,
  formatValue = (n) => n.toLocaleString('en-US'),
  onSelect,
}: {
  data: readonly BarDatum[]
  /** What the chart shows; its accessible name. */
  label: string
  formatValue?: (n: number) => string
  onSelect?: (key: string) => void
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const ROW = 28
  const BAR = 14
  const LABEL_W = 88
  const VALUE_W = 48
  const AXIS = 20
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value)), data.every((d) => Number.isInteger(d.value)))
  const top = ticks.at(-1) ?? 1
  const plotW = Math.max(0, width - LABEL_W - VALUE_W)
  const x = (v: number) => LABEL_W + (v / top) * plotW
  const plotH = data.length * ROW
  const hovered = hover === null ? undefined : data[hover]

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={plotH + AXIS} role="group" aria-label={label} className="block">
          {ticks.slice(1).map((t) => (
            <line key={t} x1={x(t)} x2={x(t)} y1={0} y2={plotH} stroke="var(--ag-line)" />
          ))}
          <line x1={x(0)} x2={x(0)} y1={0} y2={plotH} stroke="var(--ag-line-strong)" />
          {data.map((d, i) => {
            const y = i * ROW + (ROW - BAR) / 2
            const mid = i * ROW + ROW / 2
            const dim = hover !== null && hover !== i
            return (
              <g key={d.key}>
                <text x={LABEL_W - 10} y={mid} dominantBaseline="middle" textAnchor="end" className="fill-fg-muted text-xs">
                  {d.label}
                </text>
                {d.value > 0 && <path d={hBarPath(x(0), y, x(d.value) - x(0), BAR)} fill={d.color ?? chartColor(0)} opacity={dim ? 0.5 : 1} />}
                <text x={x(d.value) + 6} y={mid} dominantBaseline="middle" className="fill-fg text-xs tnum">
                  {formatValue(d.value)}
                </text>
                <rect
                  x={0}
                  y={i * ROW}
                  width={width}
                  height={ROW}
                  fill="transparent"
                  tabIndex={0}
                  role={onSelect ? 'button' : undefined}
                  aria-label={`${d.label}: ${formatValue(d.value)}`}
                  className={cn('outline-none', onSelect && 'cursor-pointer')}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={onSelect && (() => onSelect(d.key))}
                  onKeyDown={onSelect && ((e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    onSelect(d.key)
                  })}
                />
              </g>
            )
          })}
          {ticks.map((t) => (
            <text key={t} x={x(t)} y={plotH + 14} textAnchor="middle" className="fill-fg-subtle text-label tnum">
              {formatValue(t)}
            </text>
          ))}
        </svg>
      )}
      {hovered && hover !== null && (
        <Tooltip
          before={x(hovered.value)}
          after={x(hovered.value) + VALUE_W - 12}
          y={hover * ROW + ROW / 2}
          width={width}
          shape="rect"
          title={hovered.label}
          rows={[{ color: hovered.color ?? chartColor(0), value: formatValue(hovered.value), label }]}
        />
      )}
      <TableTwin caption={label} head={['Category', 'Value']} rows={data.map((d) => [d.label, formatValue(d.value)])} />
    </div>
  )
}

// ── Lines over time ─────────────────────────────────────────────────────────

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

// ── Stacked columns over time ───────────────────────────────────────────────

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
