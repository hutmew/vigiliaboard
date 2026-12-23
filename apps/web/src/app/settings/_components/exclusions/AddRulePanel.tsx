import { useId, useState } from 'react'
import { Segmented } from '@/components/controls'
import { Field, TextField } from '@/components/form'
import { SidePanel } from '@/components/overlays'
import { Button } from '@/components/ui/button'
import { repositoryById } from '@/data/base'
import { addRule, type ExclusionKind, type ExclusionRule } from '@/data/settings'
import { EXCLUSION_KIND, patternError } from './_lib/rules'

export function AddRulePanel({
  scope,
  rules,
  onClose,
  onAdded,
}: {
  scope: string | null
  rules: readonly ExclusionRule[]
  onClose: () => void
  onAdded: () => void
}) {
  const formId = useId()
  const [kind, setKind] = useState<ExclusionKind>('path')
  const [pattern, setPattern] = useState('')
  const [reason, setReason] = useState('')
  const [repositoryId, setRepositoryId] = useState<string | null>(scope)
  const meta = EXCLUSION_KIND[kind]
  const error = patternError(kind, pattern.trim(), repositoryId, rules)
  const valid = pattern.trim() !== '' && reason.trim() !== '' && !error
  const scopeName = scope ? (repositoryById(scope)?.fullName ?? scope) : null

  const submit = () => {
    if (!valid) return
    addRule({ kind, pattern: pattern.trim(), reason: reason.trim(), repositoryId })
    onAdded()
  }

  return (
    <SidePanel
      title="Add exclusion rule"
      description="Adding a rule leaves existing results unchanged."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} disabled={!valid}>
            Add rule
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Type" hint={meta.hint}>
          <div>
            <Segmented
              label="Type"
              options={(['path', 'rule'] as const).map((k) => ({ value: k, label: EXCLUSION_KIND[k].label }))}
              value={kind}
              onChange={setKind}
            />
          </div>
        </Field>
        <TextField
          label={meta.field}
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder={meta.placeholder}
          error={error}
          mono
          autoComplete="off"
          spellCheck={false}
        />
        <TextField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why scans should skip it"
          hint="Shown alongside the rule."
        />
        <Field
          label="Applies to"
          hint={scopeName ? undefined : 'To add a rule for one repository, pick that repository at the top of the page first.'}
        >
          {scope && scopeName ? (
            <div>
              <Segmented
                label="Applies to"
                options={[
                  { value: scope, label: scopeName },
                  { value: '*', label: 'All repositories' },
                ]}
                value={repositoryId ?? '*'}
                onChange={(v) => setRepositoryId(v === '*' ? null : v)}
              />
            </div>
          ) : (
            <p className="text-sm text-fg">All repositories</p>
          )}
        </Field>
      </form>
    </SidePanel>
  )
}
