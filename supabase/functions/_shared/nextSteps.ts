// The next step after a plain answer (ai-agents.md section 33).
//
// An Answer Card and a Decision Brief carry their own next steps. A plain
// answer has none, so the thread ended in nothing to press. This is the one
// rule for it: the project data the turn READ names the question that
// usually follows. Deterministic, at most two, and every question here is
// one a fixed skill answers (eval/next_steps_test.ts holds that), so the
// button never leads to a guess.
//
// Shared by the server's tests and the client, like answerCard.ts.

export interface NextStep {
  label: string;
  /** Posted as the user's next message, exactly as if typed. */
  send: string;
}

export const MAX_NEXT_STEPS = 2;

const CRITICAL: NextStep = { label: "Most critical supplier", send: "Which supplier is most critical?" };
const STRESS: NextStep = { label: "Stress test results", send: "What did the stress test show?" };
const INVEST: NextStep = { label: "Where to invest", send: "Where should I invest to make this supply chain more resilient?" };
const READY: NextStep = { label: "Can I run the model?", send: "Can I run my model?" };
const LAST_RUN: NextStep = { label: "Last run", send: "What did the last run show?" };
const NETWORK: NextStep = { label: "Describe the network", send: "Describe my supply chain network" };

const WHY_ORDER: NextStep = { label: "Why another supplier?", send: "Why did procurement order from another supplier?" };

/** Tool read in the turn -> the questions that usually follow, best first. */
export const NEXT_AFTER: Readonly<Record<string, readonly NextStep[]>> = {
  get_network_structure: [CRITICAL, STRESS],
  list_project_entities: [NETWORK, CRITICAL],
  get_entity_detail: [CRITICAL],
  get_bom_relations: [CRITICAL],
  get_supplier_materials: [CRITICAL],
  get_material_suppliers: [CRITICAL],
  get_supplier_risk: [CRITICAL, STRESS],
  get_material_risk: [CRITICAL, STRESS],
  get_procurement_spend: [CRITICAL],
  get_critical_nodes: [STRESS, INVEST],
  get_network_metrics: [CRITICAL, STRESS],
  get_stress_results: [INVEST],
  get_policy_config: [READY],
  get_policy_catalog: [READY],
  get_validation_status: [READY, LAST_RUN],
  get_run_results: [INVEST],
  find_completed_run: [LAST_RUN],
  get_agent_conversation: [WHY_ORDER, INVEST],
};

/** The next steps after a turn that read these tools (successful reads only). */
export function nextStepsAfter(tools: ReadonlyArray<{ name: string; ok?: boolean; args?: unknown }>): NextStep[] {
  const out: NextStep[] = [];
  for (const t of tools) {
    if (t.ok === false) continue;
    for (const s of NEXT_AFTER[t.name] ?? []) {
      // The answer that read procurement's own messages IS that question's.
      if (s === WHY_ORDER && (t.args as { agent?: unknown } | undefined)?.agent === "procurement") continue;
      if (out.length < MAX_NEXT_STEPS && !out.some((o) => o.send === s.send)) out.push(s);
    }
  }
  return out;
}

/** A choice a stop offers, in the words the server's own stops use. */
const OFFERED = /"((?:run (?:it )?as (?:validated|exploratory))|extend the horizon|start at week \d{1,3})"/gi;

/**
 * The choices an assistant message asks the user to make ("run as
 * validated", "extend the horizon"), as buttons that send exactly those
 * words. Empty when the message asks for none. eval/next_steps_test.ts holds
 * that every phrase here is one the answer parser reads.
 */
export function offeredChoices(reply: string): NextStep[] {
  const out: NextStep[] = [];
  for (const m of String(reply ?? "").matchAll(OFFERED)) {
    const send = m[1].toLowerCase();
    if (!out.some((o) => o.send === send)) out.push({ label: send.charAt(0).toUpperCase() + send.slice(1), send });
  }
  return out.slice(0, MAX_NEXT_STEPS);
}
