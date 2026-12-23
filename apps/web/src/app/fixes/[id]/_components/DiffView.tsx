import { useState, type ReactNode } from 'react'
import type { DiffFile, DiffLine } from '@/data/types'
import { cn } from '@/lib/utils'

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
