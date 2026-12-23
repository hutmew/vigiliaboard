import { useState } from 'react'
import { useNavigate } from 'react-router'
import { GitPullRequestArrow, RotateCcw, TriangleAlert } from 'lucide-react'
import { repositoryById } from '@/data/base'
import { WORKFLOWS, WORKFLOW_LABEL } from '@/data/display'
import { canStartFix, closeFindings, createPr, setWorkflow, startFix, type OpenWorkflow } from '@/data/store'
import type { Finding, Fix } from '@/data/types'
import { NoteField } from '@/components/form'
import { DropdownMenu, type MenuEntry } from '@/components/menu'
import { ConfirmDialog } from '@/components/overlays'
import { Button } from '@/components/ui'
import { plural } from '@/lib/format'
import { useAppHref } from '@/lib/url'
import { failedChecks, type FixItem } from '@/features/fixes/model'

const OPEN_WORKFLOWS = WORKFLOWS.filter((w): w is OpenWorkflow => w !== 'closed')

/** The page's actions: Mark as (for the affected findings) and the step that moves the fix on. */
export function FixActions({ item: { fix, findings } }: { item: FixItem }) {
  const [dialog, setDialog] = useState<'create-pr' | 'close' | null>(null)
  const done = () => setDialog(null)
  return (
    <>
      <MarkAs findings={findings} onCloseAsFixed={() => setDialog('close')} />
      <NextStep fix={fix} findings={findings} onCreatePr={() => setDialog('create-pr')} />
      {dialog === 'create-pr' && <CreatePrDialog fix={fix} onDone={done} />}
      {dialog === 'close' && <CloseAsFixedDialog findings={findings} onDone={done} />}
    </>
  )
}

/** Sets the workflow of every affected finding at once. A value is checked when all of them have it. */
function MarkAs({ findings, onCloseAsFixed }: { findings: readonly Finding[]; onCloseAsFixed: () => void }) {
  const ids = findings.map((f) => f.id)
  const all = (test: (f: Finding) => boolean) => findings.length > 0 && findings.every(test)
  const items: MenuEntry[] = [
    { heading: findings.length === 1 ? 'Affected finding' : plural(findings.length, 'affected finding') },
    ...OPEN_WORKFLOWS.map((w) => ({
      label: WORKFLOW_LABEL[w],
      checked: all((f) => f.state.workflow === w),
      onSelect: () => setWorkflow(ids, w),
    })),
    { separator: true },
    {
      label: 'Closed · Fixed…',
      checked: all((f) => f.state.workflow === 'closed' && f.state.closeReason === 'fixed'),
      onSelect: onCloseAsFixed,
    },
  ]
  return <DropdownMenu label="Mark as" items={items} />
}

/** Create PR while the fix waits for review (shown, disabled, while it is prepared); Retry fix once it failed or its PR closed. */
function NextStep({ fix, findings, onCreatePr }: { fix: Fix; findings: readonly Finding[]; onCreatePr: () => void }) {
  const navigate = useNavigate()
  const href = useAppHref()
  switch (fix.status) {
    case 'preparing':
    case 'proposed':
      return (
        <Button kind="primary" disabled={fix.status === 'preparing'} title={fix.status === 'preparing' ? 'Available when the change is ready' : undefined} onClick={onCreatePr}>
          <GitPullRequestArrow className="size-icon" />
          Create PR
        </Button>
      )
    case 'failed':
    case 'pr_closed':
      if (findings.length === 0 || !findings.every(canStartFix)) return null
      return (
        <Button kind="primary" onClick={() => navigate(href(`/fixes/${startFix(findings.map((f) => f.id))}`))}>
          <RotateCcw className="size-icon" />
          Retry fix
        </Button>
      )
    case 'pr_open':
    case 'pr_merged':
      return null
  }
}

function CreatePrDialog({ fix, onDone }: { fix: Fix; onDone: () => void }) {
  const repo = repositoryById(fix.repositoryId)
  const failed = failedChecks(fix)
  return (
    <ConfirmDialog
      title="Create a pull request for this fix"
      confirmLabel="Create pull request"
      onConfirm={() => {
        createPr(fix.id)
        onDone()
      }}
      onCancel={onDone}
    >
      <p>
        Vigilia Board pushes <code className="text-xs text-fg">{fix.branch}</code> to {repo?.fullName ?? fix.repositoryId} and opens a pull request against{' '}
        <code className="text-xs text-fg">{repo?.defaultBranch ?? 'main'}</code>. The affected findings move to PR open.
      </p>
      {failed.length > 0 && (
        <p className="flex items-start gap-2 text-fg">
          <TriangleAlert aria-hidden className="mt-0.5 size-icon shrink-0 text-warning" />
          <span>
            {failed.length === 1 ? '1 static check failed' : `${failed.length} static checks failed`}: {failed.map((c) => c.name).join(', ')}. The pull request
            opens with {failed.length === 1 ? 'it' : 'them'} unresolved.
          </span>
        </p>
      )}
    </ConfirmDialog>
  )
}

function CloseAsFixedDialog({ findings, onDone }: { findings: readonly Finding[]; onDone: () => void }) {
  const [note, setNote] = useState('')
  return (
    <ConfirmDialog
      title={`Close ${findings.length === 1 ? 'the finding' : plural(findings.length, 'finding')} as fixed`}
      confirmLabel="Close as fixed"
      confirmDisabled={note.trim() === ''}
      onConfirm={() => {
        closeFindings(
          findings.map((f) => f.id),
          'fixed',
          note,
        )
        onDone()
      }}
      onCancel={onDone}
    >
      <p>Closing records that the problem is gone. If a later scan detects it again, the finding reopens.</p>
      <NoteField value={note} onChange={setNote} placeholder="What confirms the fix, such as the merged pull request" />
    </ConfirmDialog>
  )
}
