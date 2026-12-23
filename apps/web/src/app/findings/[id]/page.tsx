import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useFinding } from '@/data/store'
import { ExpandableCard } from '@/components/ExpandableCard'
import { JsonView } from '@/features/findings/JsonView'
import { NotFound, SectionCard } from '@/components/page'
import { plural } from '@/lib/format'
import { Activity } from './_components/Activity'
import { AffectedAreas } from './_components/AffectedAreas'
import { CloseDialog } from './_components/CloseDialog'
import { FindingHeader } from './_components/FindingHeader'
import { FindingProperties } from './_components/FindingProperties'
import { Observations } from './_components/Observations'
import { SourceEvidence } from './_components/SourceEvidence'
import { StateBand } from './_components/StateBand'
import { TechnicalAnalysis } from './_components/TechnicalAnalysis'
import './detail.css'

export default function FindingDetailPage() {
  const { id } = useParams()
  const f = useFinding(id)
  const [closing, setClosing] = useState(false)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [picked, setPicked] = useState(0)
  const evidenceRef = useRef<HTMLDivElement>(null)

  if (!f) return <NotFound what="This finding" />

  const evidence = f.codeEvidence ?? []

  /** Opens Source evidence on the file an affected area points at. */
  const showEvidence = (index: number) => {
    setPicked(index)
    setEvidenceOpen(true)
    evidenceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="finding-detail flex flex-col gap-section">
      <FindingHeader finding={f} onClose={() => setClosing(true)} />
      <StateBand finding={f} />

      <div className="finding-body flex items-start gap-section">
        <div className="flex min-w-0 flex-1 flex-col gap-section">
          <SectionCard title="Summary">
            <div className="finding-prose flex flex-col gap-3 text-md">
              {f.summary.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <AffectedAreas finding={f} onShow={showEvidence} />
          </SectionCard>

          <div ref={evidenceRef} className="scroll-mt-20">
            <ExpandableCard
              title="Source evidence"
              meta={evidence.length ? plural(evidence.length, 'excerpt') : 'None extracted'}
              open={evidenceOpen}
              onOpenChange={setEvidenceOpen}
            >
              <SourceEvidence evidence={evidence} picked={picked} onPick={setPicked} />
            </ExpandableCard>
          </div>
          <TechnicalAnalysis finding={f} />
          <Observations finding={f} />
          <Activity finding={f} />
          <ExpandableCard title={<span>Raw finding data</span>} meta="JSON">
            <JsonView value={f} className="max-h-96 break-words whitespace-pre-wrap" />
          </ExpandableCard>
        </div>

        <FindingProperties finding={f} onClose={() => setClosing(true)} />
      </div>

      {closing && <CloseDialog finding={f} onDone={() => setClosing(false)} />}
    </div>
  )
}
