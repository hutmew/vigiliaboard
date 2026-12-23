import { useNavigate } from 'react-router'
import { Wrench } from 'lucide-react'
import { FIX_ACTION } from '@/data/display'
import { canStartFix, startFix } from '@/data/store'
import type { Finding } from '@/data/types'
import { useAppHref } from '@/lib/url'
import { Button, ButtonLink } from '@/components/ui'

export function FixAction({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const navigate = useNavigate()
  if (canStartFix(f)) {
    return (
      <Button onClick={() => navigate(href(`/fixes/${startFix([f.id])}`))}>
        <Wrench className="size-icon" />
        {f.state.fixStatus === 'verify_failed' ? 'Retry fix' : 'Fix'}
      </Button>
    )
  }
  const action = FIX_ACTION[f.state.fixStatus]
  if (!action || !f.fixId || f.state.workflow === 'closed') return null
  return (
    <ButtonLink to={href(`/fixes/${f.fixId}`)} kind={action.kind}>
      {action.kind !== 'quiet' && <Wrench className="size-icon" />}
      {action.label}
    </ButtonLink>
  )
}
