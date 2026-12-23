import type { ReactNode } from 'react'
import { SEVERITIES, SEVERITY_LABEL, STAGES, STAGE_LABEL, type Stage } from '@/data/display'
import type { Severity } from '@/data/types'
import { SeverityGlyph } from '@/components/badges'
import { cn } from '@/lib/utils'
import { plural } from '@/lib/format'
import { CLOSED_STAGES, OPEN_STAGES, hasMatrixSelection, inSelection, isPicked, type Matrix, type Pick } from '../_lib/matrix'
import type { Selection } from '@/features/findings/model'

/** Column heads under the Open / Closed group heads, where "Closed (other)" reads as "Other". */
const COLUMN_LABEL: Record<Stage, string> = { ...STAGE_LABEL, closed_other: 'Other' }

/**
 * Fill strength as multiples of --ag-tint (the soft-fill strength): the
 * smallest count gets a third of a soft fill, the largest a third more than
 * one. Zero gets none.
 */
const FILL_MIN = 1 / 3
const FILL_MAX = 4 / 3

/** A column that starts a group gets a rule on its left. */
const startsGroup = (t: Stage) => t === CLOSED_STAGES[0]

interface SeverityStatusMatrixProps {
  matrix: Matrix
  selected: Selection
  onPick: (p: Pick) => void
}

/** Severity (rows) × status (columns) counts. Each count is a button that narrows the list to it. */
export function SeverityStatusMatrix({ matrix, selected, onPick }: SeverityStatusMatrixProps) {
  const closedListed = matrix.listed.includes('fixed')
  const narrowed = hasMatrixSelection(selected)

  return (
    <table className="w-full table-fixed border-collapse text-sm tnum">
      <caption className="sr-only">Findings by severity and status. Pick a count to list those findings below.</caption>
      <colgroup>
        <col className="w-40" />
        {STAGES.map((t) => (
          <col key={t} />
        ))}
        <col className="w-24" />
      </colgroup>
      <thead>
        <tr>
          <td />
          <th scope="colgroup" colSpan={OPEN_STAGES.length} className="pb-1 pl-1 text-left label-caps">
            Open
          </th>
          <th scope="colgroup" colSpan={CLOSED_STAGES.length} className="border-l border-line pb-1 pl-2 text-left label-caps">
            Closed{closedListed ? '' : ' · not listed'}
          </th>
          <td className="border-l border-line" />
        </tr>
        <tr className="border-b border-line">
          <th scope="col" className="pb-1.5 text-left label-caps">
            Severity
          </th>
          {STAGES.map((t) => (
            <th key={t} scope="col" className={cn('px-0.5 pb-1.5', startsGroup(t) && 'border-l border-line pl-2')}>
              <HeadButton pressed={isPicked(selected, { severity: null, stage: t })} onClick={() => onPick({ severity: null, stage: t })}>
                {COLUMN_LABEL[t]}
              </HeadButton>
            </th>
          ))}
          <th scope="col" className="border-l border-line pb-1.5 text-right label-caps">
            {closedListed ? 'Total' : 'Open'}
          </th>
        </tr>
      </thead>
      <tbody>
        {SEVERITIES.map((s) => (
          <tr key={s}>
            <th scope="row" className="py-0.5 pr-2 text-left">
              <HeadButton pressed={isPicked(selected, { severity: s, stage: null })} onClick={() => onPick({ severity: s, stage: null })}>
                <SeverityGlyph severity={s} />
                {SEVERITY_LABEL[s]}
              </HeadButton>
            </th>
            {STAGES.map((t) => (
              <td key={t} className={cn('p-0.5', startsGroup(t) && 'border-l border-line pl-2')}>
                <CountCell
                  severity={s}
                  stage={t}
                  count={matrix.cells[s][t]}
                  max={matrix.max}
                  listed={matrix.listed.includes(t)}
                  dimmed={narrowed && !inSelection(selected, s, t)}
                  pressed={isPicked(selected, { severity: s, stage: t })}
                  onPick={() => onPick({ severity: s, stage: t })}
                />
              </td>
            ))}
            <td className="border-l border-line pr-1 text-right font-strong">{matrix.rowTotal[s] || <Dash />}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-line">
          <th scope="row" className="pt-1.5 text-left text-xs font-medium text-fg-muted">
            All severities
          </th>
          {STAGES.map((t) => (
            <td
              key={t}
              className={cn(
                'pt-1.5 text-center',
                startsGroup(t) && 'border-l border-line pl-2',
                matrix.listed.includes(t) ? 'font-strong' : 'text-fg-subtle',
              )}
            >
              {matrix.colTotal[t] || <Dash />}
            </td>
          ))}
          <td className="border-l border-line pt-1.5 pr-1 text-right text-md font-heading">{matrix.total}</td>
        </tr>
      </tfoot>
    </table>
  )
}

const Dash = () => (
  <span className="font-regular text-fg-subtle">
    <span aria-hidden>–</span>
    <span className="sr-only">0</span>
  </span>
)

function HeadButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex h-control max-w-full items-center gap-1.5 truncate rounded-sm px-1.5 text-xs whitespace-nowrap',
        pressed ? 'bg-selected font-strong text-fg' : 'font-medium text-fg-muted hover:bg-hover hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

interface CountCellProps {
  severity: Severity
  stage: Stage
  count: number
  /** The largest listed count; the fill scales to it. */
  max: number
  /** The list shows this stage under the current view. Unlisted cells get no fill. */
  listed: boolean
  /** Outside the current selection. */
  dimmed: boolean
  /** This cell alone is the selection. */
  pressed: boolean
  onPick: () => void
}

function CountCell({ severity, stage, count, max, listed, dimmed, pressed, onPick }: CountCellProps) {
  const fill = listed && count > 0 ? FILL_MIN + (FILL_MAX - FILL_MIN) * (count / max) : 0
  const what = `${SEVERITY_LABEL[severity]} · ${STAGE_LABEL[stage]}: ${plural(count, 'finding')}`
  const hint = pressed ? 'Selected. Press again to show every cell.' : listed ? 'Press to list them.' : 'Press to list them with closed findings.'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${what}. ${hint}`}
      title={`${what}\n${hint}`}
      disabled={count === 0 && !pressed}
      onClick={onPick}
      className={cn(
        'relative flex h-control w-full items-center justify-center rounded-sm transition-opacity',
        count === 0 ? 'text-fg-subtle' : listed ? 'font-medium text-fg' : 'text-fg-muted',
        pressed ? 'ring-1 ring-primary ring-inset' : count > 0 && 'hover:ring-1 hover:ring-line-strong hover:ring-inset',
        dimmed && !pressed && 'opacity-40',
      )}
    >
      {fill > 0 && (
        <span aria-hidden className="absolute inset-0 rounded-sm bg-primary" style={{ opacity: `calc(var(--ag-tint) * ${fill.toFixed(3)})` }} />
      )}
      <span className="relative">{count || '–'}</span>
    </button>
  )
}
