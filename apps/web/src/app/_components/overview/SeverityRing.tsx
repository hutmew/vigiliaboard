import { Card } from '@/components/ui/card'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { SEVERITIES, SEVERITY_COLOR, SEVERITY_LABEL } from '@/data/display'
import type { Severity } from '@/data/types'
import { useAppHref } from '@/lib/url'

export function SeverityRing({ counts, total }: { counts: Record<Severity, number>; total: number }) {
  const href = useAppHref()
  const navigate = useNavigate()
  const [active, setActive] = useState<Severity | null>(null)
  const url = (s: Severity) => href(`/findings?severity=${s}`)
  const ring = SEVERITIES.filter((s) => counts[s] > 0)
  const gap = ring.length === 1 ? 0 : 0.85
  const fraction = (s: Severity) => total ? (100 * counts[s]) / total : 0
  return (
    <Card role="region" className="min-w-0 gap-0 p-card" aria-label="Open by severity">
      <h2 className="flex min-h-control items-center text-lg font-heading tracking-heading">Open by severity</h2>
      <div className="severity-content">
        <div className="severity-ring" aria-hidden>
          <svg viewBox="0 0 120 120" className="w-full" fill="none" strokeWidth={13}>
            {total === 0 && <circle cx={60} cy={60} r={50} stroke="var(--ag-line)" />}
            {ring.map((s, i) => {
              const start = ring.slice(0, i).reduce((n, v) => n + fraction(v), 0)
              return (
                <circle key={s} cx={60} cy={60} r={50} pathLength={100} stroke={SEVERITY_COLOR[s]}
                  strokeDasharray={`${fraction(s) - gap} 100`} strokeDashoffset={-start - gap / 2}
                  transform="rotate(-90 60 60)" strokeWidth={s === active ? 16 : 13}
                  opacity={active && active !== s ? 0.38 : 1}
                  onPointerEnter={() => setActive(s)} onPointerLeave={() => setActive(null)}
                  onClick={() => navigate(url(s))} />
              )
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <strong className="metric-value tnum">{active ? counts[active] : total}</strong>
            <span className="mt-1 text-xs text-fg-subtle">{active ? SEVERITY_LABEL[active] : 'Open findings'}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          {SEVERITIES.map((s) => (
            <Link key={s} to={url(s)} data-active={active === s} className="severity-link"
              onFocus={() => setActive(s)} onBlur={() => setActive(null)}
              onPointerEnter={() => setActive(s)} onPointerLeave={() => setActive(null)}>
              <span className="size-2.5 rounded-full" style={{ background: SEVERITY_COLOR[s] }} />
              <span>{SEVERITY_LABEL[s]}</span>
              <strong className="font-strong tnum">{counts[s]}</strong>
              <span className="text-right text-xs text-fg-subtle tnum">{Math.round(fraction(s))}%</span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  )
}
