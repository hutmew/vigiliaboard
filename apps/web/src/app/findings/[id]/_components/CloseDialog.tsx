import { useState } from 'react'
import { CLOSE_REASONS, CLOSE_REASON_LABEL } from '@/data/display'
import { closeFindings } from '@/data/store'
import type { CloseReason, Finding } from '@/data/types'
import { NoteField } from '@/components/form'
import { ConfirmDialog } from '@/components/overlays'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { CLOSE_REASON_HINT } from '../_lib/workflow'

/** Asks for a close reason and a note, both required, then closes the finding. Starts from the current ones when it is already closed. */
export function CloseDialog({ finding: f, onDone }: { finding: Finding; onDone: () => void }) {
  const [reason, setReason] = useState<CloseReason | null>(f.state.closeReason)
  const [note, setNote] = useState(f.state.closeNote ?? '')
  const ready = reason !== null && note.trim() !== ''

  return (
    <ConfirmDialog
      title={f.state.workflow === 'closed' ? `Change why ${f.id} is closed` : `Close ${f.id}`}
      confirmLabel="Close finding"
      confirmDisabled={!ready}
      onCancel={onDone}
      onConfirm={() => {
        if (!reason) return
        closeFindings([f.id], reason, note)
        onDone()
      }}
    >
      <p>Closed findings leave the open list. A later scan that reports this one again marks it Reopened.</p>
      <RadioGroup name="close-reason" aria-label="Reason" value={reason} onValueChange={setReason}>
        <span className="text-sm font-medium text-fg">Reason</span>
        {CLOSE_REASONS.map((r) => (
          <Label key={r} className="cursor-pointer rounded-sm px-1.5 py-1 leading-normal hover:bg-hover has-data-checked:bg-selected">
            <RadioGroupItem value={r} aria-label={CLOSE_REASON_LABEL[r]} />
            <span className="text-fg">{CLOSE_REASON_LABEL[r]}</span>
            <span className="text-xs font-normal text-fg-subtle">{CLOSE_REASON_HINT[r]}</span>
          </Label>
        ))}
      </RadioGroup>
      <NoteField value={note} onChange={setNote} placeholder="Why it is closed, and where to look (a PR, a ticket, a rule)." />
    </ConfirmDialog>
  )
}
