import { useState, type ReactNode } from 'react'
import { EVIDENCE_ROLE, type Tone } from '@/data/display'
import type { DiffFile, DiffLine, EvidenceRole } from '@/data/types'
import { cn } from '@/lib/cn'
import { ToneBadge } from './badges'

const TONE_FILL: Record<Tone, string> = {
  accent: 'bg-accent-soft',
  warning: 'bg-warning-soft',
  danger: 'bg-danger-soft',
  success: 'bg-success-soft',
  neutral: 'bg-neutral-soft',
}

const TONE_EDGE: Record<Tone, string> = {
  accent: 'border-accent',
  warning: 'border-warning',
  danger: 'border-danger',
  success: 'border-success',
  neutral: 'border-neutral',
}

// ── Code with annotated ranges ──────────────────────────────────────────────

export interface CodeAnnotation {
  /** Absolute line numbers, inclusive. */
  startLine: number
  endLine: number
  role: EvidenceRole
  note: ReactNode
}

/**
 * Source lines with line numbers. Each annotation tints its line range in its
 * role's tone and is listed under the code with the role (Entry point,
 * Missing control, Sensitive operation, Context) and the range.
 */
export function CodeView({
  code,
  startLine = 1,
  annotations = [],
  redactions = [],
  footer,
}: {
  code: string
  /** Line number of the first line of `code`. */
  startLine?: number
  annotations?: readonly CodeAnnotation[]
  /** Line numbers where a secret was masked. */
  redactions?: readonly number[]
  footer?: ReactNode
}) {
  const lines = code.split('\n')
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-canvas">
      <pre className="overflow-x-auto py-2 font-mono text-xs leading-normal">
        <code className="inline-block min-w-full">
          {lines.map((text, i) => {
            const n = startLine + i
            const note = annotations.find((a) => n >= a.startLine && n <= a.endLine)
            const tone = note ? EVIDENCE_ROLE[note.role].tone : null
            return (
              <div key={n} className={cn('flex', tone && TONE_FILL[tone])}>
                <span
                  aria-hidden
                  className={cn('w-12 shrink-0 border-l-2 pr-3 text-right text-fg-subtle select-none tnum', tone ? TONE_EDGE[tone] : 'border-transparent')}
                >
                  {n}
                </span>
                <span className="flex-1 pr-4 whitespace-pre text-fg">{text || ' '}</span>
                {redactions.includes(n) && <span className="mr-3 font-sans text-label text-fg-subtle">Secret masked</span>}
              </div>
            )
          })}
        </code>
      </pre>
      {annotations.length > 0 && (
        <ul className="border-t border-line">
          {annotations.map((a) => (
            <li key={`${a.startLine}-${a.endLine}-${a.role}`} className="flex items-baseline gap-3 border-t border-line px-3 py-2 text-sm first:border-t-0">
              <ToneBadge tone={EVIDENCE_ROLE[a.role].tone}>{EVIDENCE_ROLE[a.role].label}</ToneBadge>
              <span className="shrink-0 text-xs text-fg-subtle tnum">
                {a.startLine === a.endLine ? `Line ${a.startLine}` : `Lines ${a.startLine}–${a.endLine}`}
              </span>
              <div className="min-w-0 text-fg-muted">{a.note}</div>
            </li>
          ))}
        </ul>
      )}
      {footer && <figcaption className="border-t border-line px-3 py-2 text-xs text-fg-subtle">{footer}</figcaption>}
    </figure>
  )
}

// ── Diff: file list + unified diff ──────────────────────────────────────────

const FILE_STATUS: Record<DiffFile['status'], { letter: string; label: string }> = {
  modified: { letter: 'M', label: 'Modified' },
  added: { letter: 'A', label: 'Added' },
  deleted: { letter: 'D', label: 'Deleted' },
}

const LINE_STYLE: Record<DiffLine['kind'], { mark: string; row: string; markColor: string }> = {
  context: { mark: ' ', row: '', markColor: 'text-fg-subtle' },
  add: { mark: '+', row: 'bg-success-soft', markColor: 'text-success' },
  del: { mark: '-', row: 'bg-danger-soft', markColor: 'text-danger' },
}

function Counts({ file }: { file: DiffFile }) {
  return (
    <span className="shrink-0 font-mono text-xs tnum">
      <span className="text-success">+{file.additions}</span> <span className="text-danger">−{file.deletions}</span>
    </span>
  )
}

/** Changed files on the left with their +/− counts; the picked file's unified diff on the right. */
export function DiffView({ files }: { files: readonly DiffFile[] }) {
  const [picked, setPicked] = useState(0)
  const file = files[Math.min(picked, files.length - 1)]
  if (!file) return <p className="text-sm text-fg-muted">No changes yet.</p>

  return (
    <div className="flex flex-col overflow-hidden rounded-md md:flex-row border border-line">
      <ul aria-label="Changed files" className="w-full shrink-0 border-b md:w-64 md:border-r border-line bg-surface py-1">
        {files.map((f, i) => (
          <li key={f.path}>
            <button
              type="button"
              aria-current={f === file}
              onClick={() => setPicked(i)}
              title={f.path}
              className={cn('flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs', f === file ? 'bg-selected text-fg' : 'text-fg-muted hover:bg-hover')}
            >
              <span title={FILE_STATUS[f.status].label} className="w-3 shrink-0 font-mono text-fg-subtle">
                {FILE_STATUS[f.status].letter}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono">{f.path}</span>
              <Counts file={f} />
            </button>
          </li>
        ))}
      </ul>
      <div className="min-w-0 flex-1 bg-canvas">
        <div className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg">{file.path}</span>
          <Counts file={file} />
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse font-mono text-xs leading-normal">
            <tbody>{file.hunks.flatMap((hunk, h) => hunkRows(hunk, `${file.path}-${h}`))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function hunkRows(hunk: DiffFile['hunks'][number], key: string): ReactNode[] {
  let oldLine = hunk.oldStart
  let newLine = hunk.newStart
  const oldCount = hunk.lines.filter((l) => l.kind !== 'add').length
  const newCount = hunk.lines.filter((l) => l.kind !== 'del').length
  const head = (
    <tr key={`${key}-head`} className="bg-raised text-fg-subtle">
      <td colSpan={4} className="px-3 py-1 whitespace-pre">
        @@ -{hunk.oldStart},{oldCount} +{hunk.newStart},{newCount} @@{hunk.header ? ` ${hunk.header}` : ''}
      </td>
    </tr>
  )
  const body = hunk.lines.map((line, i) => {
    const style = LINE_STYLE[line.kind]
    const left = line.kind === 'add' ? '' : oldLine++
    const right = line.kind === 'del' ? '' : newLine++
    return (
      <tr key={`${key}-${i}`} className={style.row}>
        <td aria-hidden className="w-10 min-w-10 pr-2 text-right whitespace-nowrap text-fg-subtle select-none tnum">{left}</td>
        <td aria-hidden className="w-10 min-w-10 pr-2 text-right whitespace-nowrap text-fg-subtle select-none tnum">{right}</td>
        <td className={cn('w-4 select-none', style.markColor)}>{style.mark}</td>
        <td className="pr-4 whitespace-pre text-fg">
          <code>{line.text || ' '}</code>
        </td>
      </tr>
    )
  })
  return [head, ...body]
}

// ── JSON ────────────────────────────────────────────────────────────────────

const JSON_TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g

/** Pretty-printed JSON with keys, strings, numbers and literals coloured. */
export function JsonView({ value, className }: { value: unknown; className?: string }) {
  const text = JSON.stringify(value, null, 2)
  const parts: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(JSON_TOKEN)) {
    const at = m.index ?? 0
    if (at > last) parts.push(text.slice(last, at))
    const [whole, str, colon, literal, num] = m
    const color = str ? (colon ? 'text-syntax-key' : 'text-syntax-string') : literal ? 'text-syntax-literal' : num ? 'text-syntax-number' : ''
    parts.push(
      <span key={at} className={color}>
        {str ?? whole}
      </span>,
    )
    if (colon) parts.push(colon)
    last = at + whole.length
  }
  parts.push(text.slice(last))
  return (
    <pre className={cn('overflow-auto rounded-md border border-line bg-canvas p-3 font-mono text-xs leading-normal text-fg-muted', className)}>
      <code>{parts}</code>
    </pre>
  )
}
