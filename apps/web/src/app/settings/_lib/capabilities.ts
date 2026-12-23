import { CAPABILITY_LABEL } from '@/data/display'
import type { CapabilitySupport, Engine, EngineId } from '@/data/types'

export type CapabilityKey = keyof typeof CAPABILITY_LABEL | 'readOnly'

/** The rows of the capability table, in order, with what each one buys the person running scans. */
export const CAPABILITIES: readonly { key: CapabilityKey; label: string; about: string }[] = [
  { key: 'structuredOutput', label: CAPABILITY_LABEL.structuredOutput, about: 'Results arrive in Vigilia Board’s finding schema' },
  { key: 'costReporting', label: CAPABILITY_LABEL.costReporting, about: 'Each run’s cost, for Usage and budgets' },
  { key: 'budgetLimit', label: CAPABILITY_LABEL.budgetLimit, about: 'A scan stops at its budget' },
  { key: 'readOnly', label: 'Read-only enforcement', about: 'The engine cannot change files or run commands' },
]

const READ_ONLY: Record<EngineId, { support: CapabilitySupport; note?: string }> = {
  'claude-code': { support: 'yes', note: 'Tools limited to Read, Grep and Glob; the engine refuses the rest' },
  antigravity: { support: 'partial', note: 'No read-only switch; Vigilia Board mounts the snapshot read-only and checks it after each run' },
  'agent-engine': { support: 'yes' },
}

export function capabilityOf(engine: Engine, key: CapabilityKey): { support: CapabilitySupport; note?: string } {
  return key === 'readOnly' ? READ_ONLY[engine.id] : { support: engine.capabilities[key], note: engine.capabilityNotes[key] }
}
