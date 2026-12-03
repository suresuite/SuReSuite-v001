// Suite TC - a contract for every registered chat tool (ai-agents.md section
// 30.5; closes section 30.1 T4). The runner and the fixture format are in
// harness/tool_contract.ts; the fixtures are eval/fixtures/tools/<tool>.json.
//
// Two kinds of test live here.
//
// THE RATCHET. The registered tools are read from the LIVE registry (the
// modules index.ts loads, probed through executeTool), never from a list in
// this file: a tool added tomorrow without a fixture fails here the day it
// is registered. Every fixture must carry all ten cases - as calls, as an
// n/a with its reason, or as a known_red finding - because an omitted case
// reads as a covered one. Tools whose fixture is still being written are
// listed in fixtures/tools/_index.json under "pending" with the share that
// owns them; a pending tool FAILS unless TC_ALLOW_PENDING=1, and the list is
// printed either way, so "green while pending" is never mistaken for done.
//
// THE CASES. One Deno test per tool per case. A case recorded as passing
// must pass; a case recorded as known_red must still fail on exactly the
// calls marked red - so a fix turns the suite red until the marker goes,
// and the recorded findings can only shrink (the typecheck-baseline rule).

import { assert, assertEquals } from "./harness/asserts.ts";
import {
  CASE_IDS,
  caseShapeProblems,
  loadFixtures,
  loadIndex,
  registeredToolNames,
  runCase,
  verdictOf,
} from "./harness/tool_contract.ts";

const REGISTERED = await registeredToolNames();
const FIXTURES = await loadFixtures();
const INDEX = await loadIndex();
const ALLOW_PENDING = (Deno.env.get("TC_ALLOW_PENDING") ?? "") === "1";

Deno.test("TC ratchet: every registered tool has a fixture with all ten cases, or is pending with an owner", () => {
  const problems: string[] = [];
  const pending = INDEX.pending ?? {};

  assert(REGISTERED.length >= 30, `the live registry enumerated ${REGISTERED.length} tools - it is reading the wrong place`);

  for (const tool of REGISTERED) {
    const fx = FIXTURES.get(tool);
    if (fx) {
      if (fx.tool !== tool) problems.push(`fixtures/tools/${tool}.json names tool "${fx.tool}"`);
      if (!["TC1", "TC2", "TC3"].includes(fx.owner)) problems.push(`${tool}: owner "${fx.owner}" is not TC1, TC2 or TC3`);
      if (!fx.tables || typeof fx.tables !== "object") problems.push(`${tool}: no base tables`);
      for (const k of Object.keys(fx.cases ?? {})) {
        if (!(CASE_IDS as readonly string[]).includes(k)) problems.push(`${tool}: "${k}" is not one of the ten cases`);
      }
      for (const id of CASE_IDS) for (const p of caseShapeProblems(id, fx.cases?.[id])) problems.push(`${tool}: ${p}`);
      if (tool in pending) problems.push(`${tool} has a fixture and is still listed as pending - remove it from _index.json`);
    } else if (!(tool in pending)) {
      problems.push(`${tool} is registered and has no fixture (add fixtures/tools/${tool}.json, or list it as pending with its owner)`);
    }
  }
  for (const name of FIXTURES.keys()) {
    if (!REGISTERED.includes(name)) problems.push(`fixtures/tools/${name}.json covers a tool the registry does not have`);
  }
  for (const [name, owner] of Object.entries(pending)) {
    if (!REGISTERED.includes(name)) problems.push(`pending "${name}" is not a registered tool`);
    if (owner !== "TC2" && owner !== "TC3") problems.push(`pending "${name}": owner "${owner}" is not TC2 or TC3`);
  }

  const pendingNames = Object.keys(pending).filter((n) => REGISTERED.includes(n));
  console.log(
    `suite TC: ${REGISTERED.length} registered tools; ${FIXTURES.size} with a fixture; ${pendingNames.length} pending` +
      (pendingNames.length > 0
        ? ` (${ALLOW_PENDING ? "allowed by TC_ALLOW_PENDING=1" : "NOT allowed"}):\n  ` +
          pendingNames.map((n) => `${n} [${pending[n]}]`).join("\n  ")
        : ""),
  );
  if (pendingNames.length > 0 && !ALLOW_PENDING) {
    problems.push(`${pendingNames.length} registered tools are pending - write their fixtures (or set TC_ALLOW_PENDING=1 while the shares are still writing)`);
  }

  // The tally, per tool: what the suite asserts today.
  for (const [name, fx] of [...FIXTURES].sort(([a], [b]) => a.localeCompare(b))) {
    const v = CASE_IDS.map((id) => (fx.cases?.[id] ? verdictOf(fx.cases[id]) : "missing"));
    const count = (x: string) => v.filter((y) => y === x).length;
    const red = CASE_IDS.filter((_, i) => v[i] === "known_red").join(" ");
    console.log(`  ${name.padEnd(32)} pass ${count("pass")}  n/a ${count("n/a")}  known_red ${count("known_red")}${red ? `  (${red})` : ""}`);
  }

  assertEquals(problems, []);
});

for (const [name, fx] of [...FIXTURES].sort(([a], [b]) => a.localeCompare(b))) {
  for (const id of CASE_IDS) {
    const c = fx.cases?.[id];
    const label = c ? verdictOf(c) : "missing";
    Deno.test(`TC ${name} ${id} [${label}]`, async () => {
      const result = await runCase(fx, id);
      assert(result.failures.length === 0, `${name} ${id}:\n  ${result.failures.join("\n  ")}`);
    });
  }
}
