import type { AgentObservation, AgentObservationOption } from '@/lib/engine/blocks/agent-playbook'

/** Minimal text view of the card for play agents: intro → card → edit mode, each with a way forward. */
export type ObservationInput = {
  lightsOn: boolean
  editing: boolean
  singing: Record<string, boolean>
  canvasW: number
  canvasH: number
}

const GOAL = 'Turn on the lights, then tap family members to make them sing along.'
const WAIT: AgentObservationOption = { id: 'wait', does: 'Wait and watch for 1 second.', act: [{ type: 'wait', ms: 1000 }] }

export function buildAgentObservation(s: ObservationInput): AgentObservation {
  if (!s.lightsOn) {
    return {
      goal: GOAL,
      phase: 'intro',
      options: [
        { id: 'lights-on', does: 'Turn on the lights and start the carol.', act: [{ type: 'click', x: s.canvasW / 2, y: s.canvasH / 2 }] },
        WAIT,
      ],
    }
  }
  // Edit mode is switched only by the gameplay parameter `editMode`, never by a key or button.
  return {
    goal: GOAL,
    phase: s.editing ? 'edit' : 'card',
    facts: { singing: s.singing },
    options: [WAIT],
  }
}
