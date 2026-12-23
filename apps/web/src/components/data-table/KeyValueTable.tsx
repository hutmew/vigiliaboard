import type { ReactNode } from 'react'

/** Two columns: a label and its value per row (Reachability, Remediation, Validation). */
export function KeyValueTable({ rows, caption }: { rows: readonly { label: string; value: ReactNode }[]; caption?: string }) {
  return (
    <table className="w-full border-collapse text-left text-sm">
      {caption && <caption className="sr-only">{caption}</caption>}
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-t border-line first:border-t-0">
            <th scope="row" className="w-1/3 py-cell-y pr-cell-x align-top font-medium text-fg-muted">
              {r.label}
            </th>
            <td className="py-cell-y align-top text-fg">{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
