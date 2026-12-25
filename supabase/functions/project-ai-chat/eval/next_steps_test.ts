// ai-agents.md section 33: the next step under a plain answer. Every question
// a button can send is one a fixed skill claims, so pressing it never leads
// to a guess; the rule is deterministic and capped at two.

import { assert, assertEquals } from "./harness/asserts.ts";
import "../agentTurn.ts";
import { matchSkill } from "../skills/index.ts";
import { registeredToolDeclaration } from "../tools.ts";
import { MAX_NEXT_STEPS, NEXT_AFTER, nextStepsAfter } from "../../_shared/nextSteps.ts";

Deno.test("next steps: every question a button sends is claimed by a fixed skill", () => {
  const sends = new Set(Object.values(NEXT_AFTER).flat().map((s) => s.send));
  assert(sends.size > 0);
  for (const q of sends) assert(matchSkill({ utterance: q, history: [] }), `no skill claims "${q}"`);
});

Deno.test("next steps: every tool the rule names is a registered tool", () => {
  for (const name of Object.keys(NEXT_AFTER)) assert(registeredToolDeclaration(name), `${name} is not a registered tool`);
});

Deno.test("next steps: at most two, in the order read, no repeats, failed reads ignored, none without a read", () => {
  assertEquals(nextStepsAfter([]), []);
  assertEquals(nextStepsAfter([{ name: "update_task_plan", ok: true }]), []);
  assertEquals(nextStepsAfter([{ name: "get_stress_results", ok: false }]), []);
  const two = nextStepsAfter([{ name: "get_supplier_risk", ok: true }, { name: "get_critical_nodes", ok: true }, { name: "get_policy_config", ok: true }]);
  assertEquals(two.length, MAX_NEXT_STEPS);
  assertEquals(two.map((s) => s.send), ["Which supplier is most critical?", "What did the stress test show?"]);
  for (const s of Object.values(NEXT_AFTER).flat()) assert(s.label.length <= 24, `"${s.label}" is too long for a button`);
});

Deno.test("next steps: after the agents' messages, why another supplier; not again under that answer", () => {
  const after = (agent?: string) => nextStepsAfter([{ name: "get_agent_conversation", ok: true, args: { run_id: "r", ...(agent ? { agent } : {}) } }]).map((s) => s.label);
  assertEquals(after(), ["Why another supplier?", "Where to invest"]);
  assertEquals(after("procurement"), ["Where to invest"]);
});
