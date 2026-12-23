import type { ReactNode } from 'react'
import { LEVEL_LABEL, VALIDATION_LABEL, VALIDATION_METHOD_LABEL } from '@/data/display'
import type { Finding } from '@/data/types'
import { ExpandableCard } from '@/components/ExpandableCard'
import { DataTable } from '@/components/data-table/DataTable'
import { TableCell, TableRow } from '@/components/ui/table'
import { KeyValueTable } from '@/components/data-table/KeyValueTable'
import { cn } from '@/lib/utils'
import { plural } from '@/lib/format'

interface Block {
  title: string
  body: ReactNode
}

const prose = (text: string) => <p className="max-w-3xl">{text}</p>
const filled = (items: readonly string[] | undefined): items is readonly string[] => !!items && items.length > 0

/** The analysis blocks this finding has data for, in reading order. Validation and confidence are always there. */
function analysisBlocks(f: Finding): Block[] {
  const a = f.analysis
  const v = f.validation
  const blocks: (Block | false | '' | undefined)[] = [
    a?.rootCause && { title: 'Root cause', body: prose(a.rootCause) },
    a?.impact && { title: 'Impact', body: prose(a.impact) },
    filled(a?.preconditions) && { title: 'Preconditions', body: <Bullets items={a.preconditions} /> },
    a && {
      title: 'Reachability',
      body: (
        <KeyValueTable
          caption="Reachability"
          rows={[
            { label: 'Attacker', value: a.reachability.attacker },
            { label: 'Entry point', value: a.reachability.entrypoint },
            { label: 'Preconditions', value: a.reachability.preconditions },
            { label: 'Source', value: a.reachability.source },
            { label: 'Sink', value: a.reachability.sink },
            { label: 'Outcome', value: a.reachability.outcome },
          ].filter((r) => r.value)}
        />
      ),
    },
    a && a.dataFlow.length > 0 && {
      title: 'Data flow',
      body: (
        <div className="overflow-x-auto rounded-md border border-line">
          <DataTable columns={['Step', 'Location', 'Detail']} caption="Data flow">
            {a.dataFlow.map((d) => (
              <TableRow key={`${d.step}-${d.location}`}>
                <TableCell className="w-0 text-sm font-medium whitespace-nowrap">{d.step}</TableCell>
                <TableCell className="w-0 font-mono text-xs whitespace-nowrap">{d.location}</TableCell>
                <TableCell className="whitespace-normal text-sm text-fg-muted">{d.detail}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        </div>
      ),
    },
    filled(a?.reviewChecklist) && { title: 'Review checklist', body: <Bullets items={a.reviewChecklist} ordered /> },
    filled(a?.blindSpots) && { title: 'Blind spots', body: <Bullets items={a.blindSpots} /> },
    filled(a?.existingControls) && { title: 'Existing controls', body: <Bullets items={a.existingControls} /> },
    a?.likelihoodNote && { title: 'Likelihood', body: prose(a.likelihoodNote) },
    filled(a?.limitations) && { title: 'Limitations', body: <Bullets items={a.limitations} /> },
    a && {
      title: 'Remediation',
      body: (
        <div className="flex flex-col gap-2">
          {prose(a.remediation.summary)}
          <KeyValueTable
            caption="Remediation"
            rows={[
              filled(a.remediation.tests) && { label: 'Remediation tests', value: <Bullets items={a.remediation.tests} /> },
              filled(a.remediation.preventiveControls) && { label: 'Preventive controls', value: <Bullets items={a.remediation.preventiveControls} /> },
            ].filter((r) => r !== false)}
          />
        </div>
      ),
    },
    {
      title: 'Validation and confidence',
      body: (
        <KeyValueTable
          caption="Validation and confidence"
          rows={[
            { label: 'Validation status', value: VALIDATION_LABEL[v.status] },
            { label: 'Method', value: VALIDATION_METHOD_LABEL[v.method] },
            v.summary && { label: 'Summary', value: v.summary },
            filled(v.assertions) && { label: 'Assertions', value: <Bullets items={v.assertions} /> },
            filled(v.counterEvidence) && { label: 'Counter-evidence', value: <Bullets items={v.counterEvidence} /> },
            filled(v.limitations) && { label: 'Limitations', value: <Bullets items={v.limitations} /> },
            // The analysis note already opens with the level ("High. Two engines …").
            { label: 'Confidence', value: a?.confidenceNote ?? [LEVEL_LABEL[f.confidence.level], f.confidence.rationale].filter(Boolean).join('. ') },
          ].filter((r) => !!r)}
        />
      ),
    },
  ]
  return blocks.filter((b): b is Block => !!b)
}

export function TechnicalAnalysis({ finding }: { finding: Finding }) {
  const blocks = analysisBlocks(finding)
  return (
    <ExpandableCard title={<span>Technical analysis</span>} meta={plural(blocks.length, 'section')}>
      <div className="flex flex-col gap-5 text-sm text-fg">
        {blocks.map((b) => (
          <div key={b.title}>
            <h3 className="mb-1.5 label-caps">{b.title}</h3>
            {b.body}
          </div>
        ))}
      </div>
    </ExpandableCard>
  )
}

/** A bulleted list of plain sentences. */
function Bullets({ items, ordered = false }: { items: readonly string[]; ordered?: boolean }) {
  const List = ordered ? 'ol' : 'ul'
  return (
    <List className={cn('flex flex-col gap-1 pl-5 marker:text-fg-subtle', ordered ? 'list-decimal' : 'list-disc')}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </List>
  )
}
