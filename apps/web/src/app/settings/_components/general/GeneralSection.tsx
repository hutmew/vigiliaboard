import { Card } from '@/components/ui/card'
import { useId, type ReactNode } from 'react'
import { Appearance } from './Appearance'
import { ReviewPreferences, TimeSettings } from './Preferences'
import { ProfileForm } from './ProfileForm'

export function GeneralSection() {
  return (
    <Card className="settings-sheet gap-0 py-0">
      <Setting title="Profile" description="Your name and photo appear on findings and in workspace activity.">
        <ProfileForm />
      </Setting>
      <Setting title="Appearance" description="Choose a theme or follow your system settings.">
        <Appearance />
      </Setting>
      <Setting title="Findings" description="Choose what opens when you select Findings in the sidebar or search.">
        <ReviewPreferences />
      </Setting>
      <Setting title="Date and time" description="Choose how dates and times appear in reports and activity.">
        <TimeSettings />
      </Setting>
    </Card>
  )
}

function Setting({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="settings-row" aria-labelledby={id}>
      <div>
        <h2 className="text-lg font-strong tracking-heading" id={id}>{title}</h2>
        <p className="mt-1.5 text-sm text-fg-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
