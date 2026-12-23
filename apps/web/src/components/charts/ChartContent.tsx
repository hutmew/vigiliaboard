import type { KeyboardEvent, ReactNode } from 'react'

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
export function Tooltip({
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
export function TableTwin({ caption, head, rows }: { caption: string; head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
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
export function arrowKeys(count: number, current: number | null, set: (i: number) => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const from = current ?? (e.key === 'ArrowRight' ? -1 : count)
    set(Math.min(count - 1, Math.max(0, from + (e.key === 'ArrowRight' ? 1 : -1))))
  }
}
