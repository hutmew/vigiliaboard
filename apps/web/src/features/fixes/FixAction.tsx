import { Link, useNavigate } from 'react-router'
import { Wrench } from 'lucide-react'
import { FIX_ACTION } from '@/data/display'
import { canStartFix, startFix } from '@/data/store'
import type { Finding } from '@/data/types'
import { useAppHref } from '@/lib/url'
import { Button, buttonVariants } from '@/components/ui/button'

export function FixAction({ finding: f }: { finding: Finding }) {
  const href = useAppHref()
  const navigate = useNavigate()
  if (canStartFix(f)) {
    return (
      <Button variant="outline" onClick={() => navigate(href(`/fixes/${startFix([f.id])}`))}>
        <Wrench className="size-icon" />
        {f.state.fixStatus === 'verify_failed' ? 'Retry fix' : 'Fix'}
      </Button>
    )
  }
  const action = FIX_ACTION[f.state.fixStatus]
  if (!action || !f.fixId || f.state.workflow === 'closed') return null
  return (
    <Link to={href(`/fixes/${f.fixId}`)} className={buttonVariants({ variant: action.variant })}>
      {action.variant !== 'ghost' && <Wrench className="size-icon" />}
      {action.label}
    </Link>
  )
}
