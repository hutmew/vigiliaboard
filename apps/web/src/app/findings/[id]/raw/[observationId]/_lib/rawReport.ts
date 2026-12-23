import type { Finding, Observation } from '@/data/types'

export function rawReport(f: Finding, o: Observation) {
  const representative = o.id === f.representativeObservationId
  return {
    schemaVersion: f.schemaVersion,
    report: {
      ruleId: f.ruleId,
      anchor: f.anchor,
      title: o.reportedTitle ?? f.title,
      status: o.reportedStatus,
      severity: o.reportedSeverity,
      location: o.location,
      ...(representative && {
        category: f.category,
        cwe: f.cwe,
        summary: f.summary,
        confidence: f.confidence,
        likelihood: f.likelihood,
        validation: f.validation,
        ...(f.analysis && { analysis: f.analysis }),
        ...(f.codeEvidence && { evidenceRefs: f.codeEvidence.map((e) => e.id) }),
      }),
    },
    observationId: o.id,
    findingId: f.id,
    scanId: o.scanId,
    provenance: {
      engine: o.engine,
      engineVersion: o.engineVersion,
      model: o.model,
      effort: o.effort,
      scanMethod: o.scanMethod,
      commitSha: o.commitSha,
      observedAt: o.observedAt,
    },
    match: { basis: o.matchBasis, key: o.matchKey },
  }
}
