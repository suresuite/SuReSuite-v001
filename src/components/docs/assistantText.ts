/**
 * What each kind of card, each label of a card and each kind of note means, in
 * the reader's words.
 *
 * The keys are the stored names; the lists themselves come from `INTELLIGENCE`
 * (read from the database rules), and which kinds of card are switched on from
 * `ASSISTANT.agents[].on` (read from the deploy workflow).
 * `assistantText.test.ts` fails when a stored name has no text here, or a text
 * no longer has a stored name.
 */

/** `trace_explanation` is allowed by the database, but no function writes one. */
export const NOT_IN_USE = ["trace_explanation"] as const;

export const CARD_KINDS: Record<string, { name: string; text: string }> = {
  experiment_spec: {
    name: "Simulation runs",
    text: "One run of a disruption, or a study with two to six variants that are compared with each other.",
  },
  model_card_draft: {
    name: "A validation card",
    text: "A Validated Model with a warm-up and a number of repeats, based on a run that exists. Ask “how many replications do I need?” first, then “adopt the recommended settings”.",
  },
  item_master_diff: {
    name: "Changes to your data",
    text: "New values for costs, stock, capacity or demand of materials, products and suppliers.",
  },
  policy_bundle_diff: {
    name: "Changes to policies",
    text: "New project defaults and values for single rows.",
  },
  decision_report: {
    name: "A report",
    text: "A document and a workbook about a decision.",
  },
  parameter_estimate: {
    name: "Estimated values",
    text: "Estimates for costs and similar values that are missing in your data, each with a range.",
  },
  network_map_diff: {
    name: "New companies in your network",
    text: "Suppliers and connections read from documents you provide.",
  },
  risk_alert: {
    name: "A risk alert",
    text: "A real event, checked against news and warning services, with a simulation of its effect.",
  },
};

/** The three labels as the card prints them (`PROVENANCE_LABEL` in ProposalCard.tsx). */
export const CARD_ORIGINS: Record<string, { label: string; text: string }> = {
  deterministic: {
    label: "computed from your data",
    text: "Fixed calculations produced the values. No AI model chose them.",
  },
  llm_drafted: {
    label: "AI-drafted — verify",
    text: "The assistant chose or read out the values. Check each one before you approve.",
  },
  user_supplied: {
    label: "as you specified",
    text: "The values are the ones from your own message.",
  },
};

/** The kinds of a project-memory note, chosen by `classifyMemoryKind` in memory.ts. */
export const NOTE_KINDS: Record<string, string> = {
  fact: "Anything else that is true about the project.",
  preference: "How you want something done. Words such as “always”, “never”, “prefer” or “by default” lead here.",
  decision: "Something you settled. Words such as “we decided” or “we are going with” lead here.",
};
