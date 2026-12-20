// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/agent-observation.ts
var GOAL = "Turn on the lights, then tap family members to make them sing along.";
var WAIT = { id: "wait", does: "Wait and watch for 1 second.", act: [{ type: "wait", ms: 1e3 }] };
function buildAgentObservation(s) {
  if (!s.lightsOn) {
    return {
      goal: GOAL,
      phase: "intro",
      options: [
        { id: "lights-on", does: "Turn on the lights and start the carol.", act: [{ type: "click", x: s.canvasW / 2, y: s.canvasH / 2 }] },
        WAIT
      ]
    };
  }
  return {
    goal: GOAL,
    phase: s.editing ? "edit" : "card",
    facts: { singing: s.singing },
    options: [WAIT]
  };
}

export {
  buildAgentObservation
};
