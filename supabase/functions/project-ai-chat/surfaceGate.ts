// The handler-side kill switch of a read tool (ai-agents.md section 30.5
// TC-10): with every flag that puts the tool on a surface off, its handler
// refuses - typed, naming those flags - instead of answering.
//
// WHY IN THE HANDLER. A surface flag only decides what the model is TOLD it
// may call. The provider loops (providers.ts) execute whatever registered name
// a model sends back, declared on that turn or not, so a tool whose every
// surface is switched off was still one hallucinated call away from returning
// the project's data. The refusal here makes "off" true at the last point
// every call passes.
//
// WHY A LIST OF GATES, NOT ONE FLAG. Suite TC recorded eleven tools with "no
// kill switch of its own" against COVERAGE_TOOLS_ENABLED. That flag joins
// them to the PERSONA surface (section 19.3); it was never their only door.
// get_run_results is also the V&V Analyst's, the Experiment Designer's and
// the Report Builder's own read, and the skills run it in code. Refusing on
// COVERAGE_TOOLS_ENABLED alone would switch the V&V Analyst - enabled in
// production - off with a persona flag. So a tool lists every gate that puts
// it on a surface, and it refuses only when none is open: "off" means off
// everywhere, and a flag never reaches past its own surface.
//
// WHAT A GATE READS. Flags only, never the user or the thread: this answers
// "can anything in this deployment call this tool?", not "may this user".
// An agent gate reads AGENT_ENABLED_IDS alone, as every agent's draft tool
// already does (the router must also be on for the agent to be routed to,
// so the gate is never stricter than the surface). The skill gate reads
// MODELER_SKILLS as skills/nextStep.ts does: anything but off/false/none
// leaves the skill layer on. eval/tool_args_test.ts holds every gate list
// against the surfaces suite TC computes from the real declaration lists,
// flag state by flag state, so a gate cannot drift from its surfaces.

import { coverageToolsEnabled, type ToolEnvelope } from "./tools.ts";
import { deploymentEnabledAgents, routerEnabled, routerV2Enabled } from "./router.ts";

export interface SurfaceGate {
  /** The flags that open this gate, as an operator would set them, and the
   * surface they open - printed in the refusal. */
  flags: string;
  open(): boolean;
}

/** Every persona turn: the section 19.3 coverage reads. */
export const PERSONA_GATE: SurfaceGate = {
  flags: "COVERAGE_TOOLS_ENABLED=true (every persona turn)",
  open: () => coverageToolsEnabled(),
};

/** A cache-checkable persona turn (section 6.6 rule 1): router v2 only. */
export const CACHE_CHECK_GATE: SurfaceGate = {
  flags: "AGENT_ROUTER_ENABLED=true with ROUTER_V2_SIGNALS=true (a cache-checkable persona turn)",
  open: () => routerEnabled() && routerV2Enabled(),
};

/** The skill layer, which runs these reads in code (section 26). */
export const SKILL_GATE: SurfaceGate = {
  flags: "MODELER_SKILLS not set to off (the skills that run it in code)",
  open: () => {
    const raw = (Deno.env.get("MODELER_SKILLS") ?? "").trim().toLowerCase();
    return !(raw === "off" || raw === "false" || raw === "none");
  },
};

/** One routed agent whose least-privilege surface declares the tool. */
export function agentGate(agentId: string): SurfaceGate {
  return {
    flags: `AGENT_ENABLED_IDS naming ${agentId} (that agent's turn)`,
    open: () => deploymentEnabledAgents().includes(agentId),
  };
}

/** null while any gate is open; else the typed refusal (note
 * "tool_disabled") naming every flag that would put the tool back on a
 * surface. */
export function offEverySurface(tool: string, gates: ReadonlyArray<SurfaceGate>): ToolEnvelope | null {
  if (gates.some((g) => g.open())) return null;
  return {
    kind: "text",
    data: `${tool} is switched off in this deployment: no surface that may call it is on. It is available only with ` +
      `${gates.map((g) => g.flags).join("; or ")}. Tell the user this read is not available here; do not call it again.`,
    meta: { tool, row_count: 0, note: "tool_disabled" },
  };
}
