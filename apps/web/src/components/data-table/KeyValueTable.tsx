import { Table, TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table'
import type { ReactNode } from 'react'

/** Two columns: a label and its value per row (Reachability, Remediation, Validation). */
export function KeyValueTable({ rows, caption }: { rows: readonly { label: string; value: ReactNode }[]; caption?: string }) {
  return (
    <Table>
      {caption && <caption className="sr-only">{caption}</caption>}
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.label}>
            <TableHead scope="row" className="w-1/3 py-2 pl-0 align-top whitespace-normal text-muted-foreground">
              {r.label}
            </TableHead>
            <TableCell className="pr-0 align-top whitespace-normal">{r.value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
