import { useId, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowDownUp, FilterX, Plus, SearchX, Trash2 } from 'lucide-react'
import { repositories, repositoryById } from '@/data/base'
import { useUser } from '@/data/profile'
import { SearchField, Segmented } from '@/components/controls'
import { Field, TextField } from '@/components/form'
import { DropdownMenu } from '@/components/menu'
import { ConfirmDialog, SidePanel } from '@/components/overlays'
import { EmptyState } from '@/components/page'
import { Cell, Pagination, Row, Table, TableCard, paginate, parsePage, parseRows, type Rows } from '@/components/table'
import { Button, IconButton, TextButton } from '@/components/ui'
import { formatFullDate, formatShortDate, plural } from '@/lib/format'
import { useRepoScope } from '@/lib/scope'
import { useUpdateParams } from '@/lib/url'
import { addRule, removeRule, useSettings, type ExclusionKind, type ExclusionRule } from '@/data/settings'
import { EXCLUSION_KIND, appliesIn, excludedIn } from './data'
import { countLabel } from './parts'

// ── Query (kept in the URL, like the Findings list) ─────────────────────────

type KindFilter = 'all' | ExclusionKind
type Sort = 'newest' | 'excluded'

const SORT_LABEL: Record<Sort, string> = { newest: 'Newest', excluded: 'Most excluded' }

interface Query {
  q: string
  kind: KindFilter
  sort: Sort
  page: number
  rows: Rows
}

function parseQuery(sp: URLSearchParams): Query {
  const kind = sp.get('type')
  return {
    q: sp.get('q') ?? '',
    kind: kind === 'path' || kind === 'rule' ? kind : 'all',
    sort: sp.get('sort') === 'excluded' ? 'excluded' : 'newest',
    page: parsePage(sp.get('page')),
    rows: parseRows(sp.get('rows')),
  }
}

const matches = (r: ExclusionRule, q: string): boolean => {
  const needle = q.trim().toLowerCase()
  return !needle || r.pattern.toLowerCase().includes(needle) || r.reason.toLowerCase().includes(needle)
}

/** Newest first; or most excluded first, with rules no scan has applied yet last. */
function sortRules(rules: readonly ExclusionRule[], sort: Sort, scope: string | null): ExclusionRule[] {
  const newest = (a: ExclusionRule, b: ExclusionRule) => b.addedAt.localeCompare(a.addedAt)
  if (sort === 'newest') return [...rules].sort(newest)
  return [...rules].sort((a, b) => (excludedIn(b, scope) ?? -1) - (excludedIn(a, scope) ?? -1) || newest(a, b))
}

/** Files or candidates the rules removed under the scope, by kind. */
function totals(rules: readonly ExclusionRule[], scope: string | null): Record<ExclusionKind, number> {
  const sum = (kind: ExclusionKind) => rules.filter((r) => r.kind === kind).reduce((n, r) => n + (excludedIn(r, scope) ?? 0), 0)
  return { path: sum('path'), rule: sum('rule') }
}

// ── Section ─────────────────────────────────────────────────────────────────

/** Exclusion rules under the repository scope: search, type, sort, add and remove. */
export function ExclusionsSection() {
  const [sp] = useSearchParams()
  const update = useUpdateParams()
  const scope = useRepoScope()
  const { rules } = useSettings()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<ExclusionRule | null>(null)

  const query = parseQuery(sp)
  const scoped = rules.filter((r) => appliesIn(r, scope))
  const searched = scoped.filter((r) => matches(r, query.q))
  const results = sortRules(
    searched.filter((r) => query.kind === 'all' || r.kind === query.kind),
    query.sort,
    scope,
  )
  const view = paginate(results, query.page, query.rows)
  const sum = totals(scoped, scope)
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
          <Table className="stack-list rule-list" columns={COLUMNS}>
            {view.pageItems.map((r) => (
              <RuleRow key={r.id} rule={r} scope={scope} onRemove={() => setRemoving(r)} />
            ))}
          </Table>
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
            // Show the new rule: it is the newest, and a search or type could hide it.
            update({ q: null, type: null, page: null })
          }}
        />
      )}
      {removing && <RemoveRuleDialog rule={removing} onDone={() => setRemoving(null)} />}
    </>
  )
}

const COLUMNS = ['Rule', 'Applies to', 'Reason', 'Added', { label: 'Excluded, 30 days', align: 'right' as const }, { label: 'Remove', srOnly: true }]

function RuleRow({ rule: r, scope, onRemove }: { rule: ExclusionRule; scope: string | null; onRemove: () => void }) {
  const kind = EXCLUSION_KIND[r.kind]
  const excluded = excludedIn(r, scope)
  const addedBy = useUser(r.addedBy)
  return (
    <Row>
      <Cell className="min-w-56">
        <code className="text-sm font-medium text-fg">{r.pattern}</code>
        <div className="mt-0.5 text-xs text-fg-subtle">{kind.label}</div>
      </Cell>
      <Cell className="text-sm whitespace-nowrap">
        {r.repositoryId ? (repositoryById(r.repositoryId)?.fullName ?? r.repositoryId) : <span className="text-fg-muted">All repositories</span>}
      </Cell>
      <Cell className="text-sm text-fg-muted">{r.reason}</Cell>
      <Cell className="whitespace-nowrap">
        <time dateTime={r.addedAt} title={formatFullDate(r.addedAt)} className="text-sm text-fg-muted tnum">
          {formatShortDate(r.addedAt)}
        </time>
        {addedBy && <div className="mt-0.5 max-w-40 truncate text-xs text-fg-subtle" title={addedBy.name}>{addedBy.name}</div>}
      </Cell>
      <Cell data-label="Excluded, 30 days" className="text-right text-sm whitespace-nowrap tnum">
        {excluded === null ? <span className="text-fg-subtle">Not applied yet</span> : countLabel(excluded, kind.unit)}
      </Cell>
      <Cell className="w-0 text-right">
        <IconButton kind="quiet" label={`Remove rule ${r.pattern}`} onClick={onRemove}>
          <Trash2 className="size-icon" />
        </IconButton>
      </Cell>
    </Row>
  )
}

// ── Add and remove ──────────────────────────────────────────────────────────

const RULE_ID = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

/** Why the pattern cannot be added, or null when it can. */
function patternError(kind: ExclusionKind, pattern: string, repositoryId: string | null, rules: readonly ExclusionRule[]): string | null {
  if (!pattern) return null
  if (kind === 'path' && pattern.startsWith('/')) return 'Write the path from the repository root, without a leading /.'
  if (kind === 'rule' && !RULE_ID.test(pattern)) return 'Write the rule ID as findings show it, such as injection.sql.'
  const same = rules.filter((r) => r.kind === kind && r.pattern === pattern)
  if (same.some((r) => r.repositoryId === null)) return 'A rule for every repository already excludes this.'
  if (same.some((r) => r.repositoryId === repositoryId)) return 'This rule already exists.'
  return null
}

function AddRulePanel({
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
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" form={formId} disabled={!valid}>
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
