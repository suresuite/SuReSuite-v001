// Suite TC-R - reachability (ai-agents.md section 30.3-6, 30.5; closes the
// roster half of section 30.1 F10).
//
// WHY. A tool that is registered but on no surface production runs is a
// promise: the picker, the router and the docs describe it, and no user can
// reach it. F10 was twelve such tools, an agent the router could pick with
// nothing to run it, and get_risk_alerts on no persona or skill surface -
// all invisible because every suite set the flags it wanted. So the flags
// here are READ from the deploy workflow (harness/production_flags.ts) and
// the surfaces are computed from the code, never listed.
//
// THE SURFACES, under production flags (harness/tool_contract.ts
// currentSurfaces): the persona surface every persona turn declares; the
// cache-checkable persona surface (only with the router's v2 signals on);
// each ENABLED routed agent that has a turn runner; and the skills, which
// call executeTool directly (when any skill is enabled).
//
// THE RULE. A registered tool or a routable agent (router.ts
// AGENT_PRECEDENCE) on no surface is listed in eval/reachability.json with
// its reason and owner. The test fails for an unreachable name that is not
// listed, AND for a listed name that has become reachable - so enabling an
// agent forces the list to shrink in the same change.

import { assert, assertEquals } from "./harness/asserts.ts";
import { productionFlags } from "./harness/production_flags.ts";
import { currentSurfaces, inFlags, reachableTools, registeredToolNames } from "./harness/tool_contract.ts";
import { AGENT_PRECEDENCE } from "../router.ts";

interface Entry { reason: string; owner: string }
interface Reachability { tools: Record<string, Entry>; agents: Record<string, Entry> }

const LISTED: Reachability = JSON.parse(await Deno.readTextFile(new URL("./reachability.json", import.meta.url)));
const REGISTERED = await registeredToolNames();
const SURFACES = inFlags(productionFlags(), () => currentSurfaces());
const REACHABLE = reachableTools(SURFACES);

function entryProblems(kind: string, entries: Record<string, Entry>): string[] {
  const out: string[] = [];
  for (const [name, e] of Object.entries(entries)) {
    if (typeof e?.reason !== "string" || e.reason.trim().length < 10) out.push(`${kind} ${name}: no reason`);
    if (typeof e?.owner !== "string" || e.owner.trim().length < 5) out.push(`${kind} ${name}: no owner`);
  }
  return out;
}

Deno.test("TC-R tools: every registered tool is on a production surface, or listed in reachability.json with its reason and owner", () => {
  const unreachable = REGISTERED.filter((t) => !REACHABLE.has(t)).sort();
  const listed = Object.keys(LISTED.tools).sort();
  console.log(
    `TC-R: ${REGISTERED.length - unreachable.length} of ${REGISTERED.length} registered tools reachable under production flags; unreachable: ${unreachable.join(", ")}`,
  );
  assertEquals(unreachable.filter((t) => !listed.includes(t)), [], "unreachable under production flags and NOT listed in reachability.json");
  assertEquals(listed.filter((t) => REACHABLE.has(t)), [], "listed in reachability.json but now REACHABLE - remove the entry");
  assertEquals(listed.filter((t) => !REGISTERED.includes(t)), [], "listed in reachability.json but not a registered tool");
  assertEquals(entryProblems("tool", LISTED.tools), []);
});

Deno.test("TC-R agents: every routable agent is enabled in production with a turn runner, or listed with its reason and owner", () => {
  const reachable = new Set(Object.keys(SURFACES.agents));
  const unreachable = AGENT_PRECEDENCE.filter((a) => !reachable.has(a)).sort();
  const listed = Object.keys(LISTED.agents).sort();
  console.log(`TC-R: ${reachable.size} of ${AGENT_PRECEDENCE.length} routable agents reachable under production flags: ${[...reachable].join(", ")}`);
  assertEquals(unreachable.filter((a) => !listed.includes(a)), [], "unreachable routable agents NOT listed in reachability.json");
  assertEquals(listed.filter((a) => reachable.has(a)), [], "listed in reachability.json but now REACHABLE - remove the entry");
  assertEquals(listed.filter((a) => !(AGENT_PRECEDENCE as readonly string[]).includes(a)), [], "listed but not a routable agent");
  assertEquals(entryProblems("agent", LISTED.agents), []);
  // An enabled agent with no runner is the explainer's failure shape: it
  // must be listed even if production enables it one day.
  for (const id of SURFACES.agents_without_runner) assert(id in LISTED.agents, `${id} is enabled with no turn runner and is not listed`);
});

Deno.test("TC-R: every name on a production surface is a registered tool (no surface declares what executeTool cannot run)", () => {
  const all = [...REACHABLE].sort();
  assertEquals(all.filter((t) => !REGISTERED.includes(t)), []);
  // The measurement is not vacuous: production has a persona surface, at
  // least one routed agent and the skill layer.
  assert(SURFACES.persona.length > 0, "no persona surface under production flags");
  assert(Object.keys(SURFACES.agents).length > 0, "no routed agent under production flags");
  assert(SURFACES.skills.length > 0, "no skill surface under production flags");
});
