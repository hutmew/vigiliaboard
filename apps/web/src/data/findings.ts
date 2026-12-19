import { buildFinding } from './findings.build'
import { detailedSeeds } from './findings.detailed'
import { summarySeeds } from './findings.summary'
import type { Finding } from './types'

/** All findings. The first six carry full analysis and source evidence. */
export const findings: Finding[] = [...detailedSeeds, ...summarySeeds].map(buildFinding)
