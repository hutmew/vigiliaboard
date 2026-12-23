import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowDownUp, FilterX, Plus, SearchX } from 'lucide-react'
import { SearchField, Segmented } from '@/components/controls'
import { DropdownMenu } from '@/components/menu'
import { ConfirmDialog } from '@/components/overlays'
import { EmptyState } from '@/components/page'
import { Pagination } from '@/components/data-table/Pagination'
import { DataTable, TableCard } from '@/components/data-table/DataTable'
import { Button, TextButton } from '@/components/ui'
import { repositories, repositoryById } from '@/data/base'
import { removeRule, useSettings, type ExclusionRule } from '@/data/settings'
import { plural } from '@/lib/format'
import { useRepoScope } from '@/lib/scope'
import { useUpdateParams } from '@/lib/url'
import { countLabel } from '@/app/settings/_lib/countLabel'
import { SORT_LABEL, queryRules } from './_lib/query'
import { EXCLUSION_KIND } from './_lib/rules'
import { AddRulePanel } from './AddRulePanel'
import { RuleRow } from './RuleRow'

const COLUMNS = ['Rule', 'Applies to', 'Reason', 'Added', { label: 'Excluded, 30 days', align: 'right' as const }, { label: 'Remove', srOnly: true }]

/** Exclusion rules under the repository scope: search, type, sort, add and remove. */
export function ExclusionsSection() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const scope = useRepoScope()
  const { rules } = useSettings()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<ExclusionRule | null>(null)

  const { query, scoped, searched, results, view, sum } = queryRules(rules, scope, sp)
  const scopeName = scope ? (repositoryById(scope)?.fullName ?? scope) : null
  const clear = () => update({ q: null, type: null, page: null })

  return (
    <>
      <p className="text-sm text-fg-muted">
        {scoped.length === 0
          ? `No exclusion rule applies to ${scopeName ?? 'any repository'}.`
          : scopeName
            ? `${plural(scoped.length, 'exclusion rule')} ${scoped.length === 1 ? 'applies' : 'apply'} to ${scopeName}.`
            : `${plural(scoped.length, 'exclusion rule')} across ${repositories.length} repositories.`}
        {scoped.length > 0 &&
          ` Sample exclusions over the last 30 days include ${countLabel(sum.path, 'file')} and ${countLabel(sum.rule, 'candidate')}.`}
        {' '}Changes reset when you reload the page.
      </p>

      <div className="list-toolbar flex flex-wrap items-center gap-2">
        <SearchField
          value={query.q}
          onChange={(q) => update({ q, page: null })}
          label="Search exclusion rules"
          placeholder="Search pattern or reason"
        />
        <Segmented
          label="Rule type"
          options={[
            { value: 'all', label: 'All', count: searched.length },
            { value: 'path', label: EXCLUSION_KIND.path.plural, count: searched.filter((r) => r.kind === 'path').length },
            { value: 'rule', label: EXCLUSION_KIND.rule.plural, count: searched.filter((r) => r.kind === 'rule').length },
          ]}
          value={query.kind}
          onChange={(kind) => update({ type: kind === 'all' ? null : kind, page: null })}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DropdownMenu
            label={`Sort: ${SORT_LABEL[query.sort]}`}
            icon={ArrowDownUp}
            items={(['newest', 'excluded'] as const).map((s) => ({
              label: SORT_LABEL[s],
              checked: query.sort === s,
              onSelect: () => update({ sort: s === 'newest' ? null : s, page: null }),
            }))}
          />
          <Button kind="primary" onClick={() => setAdding(true)}>
            <Plus className="size-icon" />
            Add rule
          </Button>
        </div>
      </div>

      {scoped.length === 0 ? (
        <EmptyState
          testId="empty-no-rules"
          icon={FilterX}
          title="No exclusion rules"
          body={`Scans of ${scopeName ?? 'every repository'} review every file and report every candidate.`}
          action={<TextButton onClick={() => setAdding(true)}>Add rule</TextButton>}
        />
      ) : results.length === 0 ? (
        <EmptyState
          testId="empty-no-match"
          icon={SearchX}
          title="No rules match"
          body="Nothing matches this search and type."
          action={<TextButton onClick={clear}>Clear search and type</TextButton>}
        />
      ) : (
        <TableCard label="Exclusion rules">
          <DataTable className="stack-list rule-list" columns={COLUMNS}>
            {view.pageItems.map((r) => (
              <RuleRow key={r.id} rule={r} scope={scope} onRemove={() => setRemoving(r)} />
            ))}
          </DataTable>
          <Pagination
            page={view.page}
            pageCount={view.pageCount}
            rows={query.rows}
            total={results.length}
            onPage={(page) => update({ page: String(page) })}
            onRows={(rows) => update({ rows: rows === 10 ? null : String(rows), page: null })}
          />
        </TableCard>
      )}

      {adding && (
        <AddRulePanel
          scope={scope}
          rules={rules}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            update({ q: null, type: null, sort: null, page: null })
          }}
        />
      )}
      {removing && <RemoveRuleDialog rule={removing} onDone={() => setRemoving(null)} />}
    </>
  )
}

function RemoveRuleDialog({ rule: r, onDone }: { rule: ExclusionRule; onDone: () => void }) {
  const where = r.repositoryId ? (repositoryById(r.repositoryId)?.fullName ?? r.repositoryId) : 'every repository'
  return (
    <ConfirmDialog
      title="Remove exclusion rule?"
      confirmLabel="Remove rule"
      onConfirm={() => {
        removeRule(r.id)
        onDone()
      }}
      onCancel={onDone}
    >
      <p>
        Remove <code className="text-fg">{r.pattern}</code> from the rules for {where}? Existing results stay the same.
      </p>
    </ConfirmDialog>
  )
}
