import { useState } from 'react'
import { Check } from 'lucide-react'
import { ToneBadge } from '@/components/badges'
import { SectionCard } from '@/components/page'
import { KeyValueTable } from '@/components/data-table/KeyValueTable'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { builtInEnginesSupported, engines } from '@/data/base'
import { CAPABILITY_SUPPORT } from '@/data/display'
import { saveBudgets, useSettings, type BudgetScope } from '@/data/settings'
import { useRepoScope } from '@/lib/scope'
import { useUnsavedSettings } from '@/lib/unsaved'
import { capabilityOf } from '@/app/settings/_lib/capabilities'
import { ALERT_RATIO, BUDGET_SCOPES, readDraft, toDraft, type Draft } from './_lib/limits'
import { MONTH_SO_FAR, useSpend } from './_lib/useSpend'
import { BudgetRow } from './BudgetRow'

/** Spending limits: per scan, per repository a month, and for the workspace a month, each against this month's spend. */
export function BudgetsSection() {
  const { budgets } = useSettings()
  const scope = useRepoScope()
  const spend = useSpend(scope)
  const [draft, setDraft] = useState<Draft>(() => toDraft(budgets))
  const [saved, setSaved] = useState(false)
  const { values, errors } = readDraft(draft)
  const invalid = Object.keys(errors).length > 0
  const dirty = BUDGET_SCOPES.some((s) => values[s] !== budgets[s])
  useUnsavedSettings('budget', dirty)

  const edit = (s: BudgetScope, text: string) => {
    setDraft((d) => ({ ...d, [s]: text }))
    setSaved(false)
  }
  const save = () => {
    if (invalid) return
    const next = { ...budgets, ...values }
    saveBudgets(next)
    setDraft(toDraft(next))
    setSaved(true)
  }

  return (
    <>
      <p className="text-sm text-fg-muted">
        Compare sample costs for {MONTH_SO_FAR} against your limits. The meter shows a warning at {ALERT_RATIO * 100}%.
        Changes reset when you reload the page.
      </p>

      <TableCard label="Budgets">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <DataTable className="stack-list budgets" columns={['Budget', 'Limit', 'This month', 'Used']}>
            {BUDGET_SCOPES.map((s) => (
              <BudgetRow
                key={s}
                scope={s}
                draft={draft[s]}
                error={errors[s]}
                limit={values[s] ?? budgets[s]}
                spend={spend[s]}
                onEdit={(text) => edit(s, text)}
              />
            ))}
          </DataTable>
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-cell-x py-2.5 text-sm">
            <span className="text-fg-muted" role="status">
              {invalid ? (
                'Fix the highlighted limits to save.'
              ) : dirty ? (
                'Unsaved changes. The Used column shows the new limits.'
              ) : saved ? (
                <span className="inline-flex items-center gap-1.5 text-fg">
                  <Check className="size-icon text-success" />
                  Limits saved
                </span>
              ) : null}
            </span>
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                disabled={!dirty}
                onClick={() => {
                  setDraft(toDraft(budgets))
                  setSaved(false)
                }}
              >
                Discard
              </Button>
              <Button type="submit" disabled={!dirty || invalid}>
                Save limits
              </Button>
            </div>
          </div>
        </form>
      </TableCard>

      {builtInEnginesSupported && <SectionCard title="How each engine keeps to a limit" description="Subscription usage counts at its estimated value in US dollars." flush>
        <div className="px-card py-1">
          <KeyValueTable
            caption="Budget enforcement by engine"
            rows={engines
              .filter((e) => e.installed)
              .map((e) => {
                const cap = capabilityOf(e, 'budgetLimit')
                const support = CAPABILITY_SUPPORT[cap.support]
                return {
                  label: e.name,
                  value: (
                    <span className="flex flex-wrap items-center gap-2">
                      <ToneBadge tone={support.tone}>{support.label}</ToneBadge>
                      {cap.note && <span className="text-fg-muted">{cap.note}</span>}
                    </span>
                  ),
                }
              })}
          />
        </div>
      </SectionCard>}
    </>
  )
}
