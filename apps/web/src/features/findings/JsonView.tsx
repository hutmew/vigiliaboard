import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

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
