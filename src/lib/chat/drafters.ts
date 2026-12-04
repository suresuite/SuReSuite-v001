/**
 * Who drafted a proposal (ai-agents.md §4.5) — ONE table, read by the desktop
 * card and by the phone.
 *
 * `proposals.agent_id` stores the SPECIALIST that drafted the card. The page's
 * card and the phone's screens each used to resolve it on their own: the card
 * from a table of its own, the phone through its five-badge inventory, which
 * has no entry for four of the nine specialists and fell back to the last
 * badge it knows — so an experiment spec was badged "DQ · data quality". A
 * drafter is named by what the proposal carries, or by the id as stored; it is
 * never given another specialist's name.
 */

/** agent_id → display name (§4.5). */
export const DRAFTER_NAMES: Record<string, string> = {
  "data-steward": "Data Steward",
  "cost-estimator": "Cost Estimator",
  "network-cartographer": "Network Cartographer",
  "disruption-sentinel": "Disruption Sentinel",
  "policy-configurator": "Policy Configurator",
  "vv-analyst": "V&V Analyst",
  "experiment-designer": "Experiment Designer",
  explainer: "Explainer",
  "report-builder": "Report Builder",
};

/** The drafter's name: the specialist's display name, else the id exactly as
 * the proposal stores it. Empty when the proposal names nobody. */
export function drafterName(agentId: string | null | undefined): string {
  if (!agentId) return "";
  return DRAFTER_NAMES[agentId] ?? agentId;
}

/** Two initials from a name, for the mono badge: "Experiment Designer" → ED,
 * "V&V Analyst" → VV. Punctuation is not an initial. */
export function drafterInitials(name: string): string {
  return (name.match(/[A-Za-z0-9]+/g) ?? [])
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
