// The pages about the assistant explain every kind of card, every label of a card and
// every kind of note there is, with the words the screen prints.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARD_KINDS, CARD_ORIGINS, NOTE_KINDS, NOT_IN_USE } from "../assistantText";
import { ASSISTANT, INTELLIGENCE } from "../generated/policy.generated";

const ROOT = join(__dirname, "..", "..", "..", "..");
const sorted = (x: Iterable<string>) => [...x].sort();

describe("the pages about the assistant", () => {
  const kinds = INTELLIGENCE.proposal.pairs.map((p) => p.artifact);

  it("explains every kind of card, and no other", () => {
    expect(kinds.length).toBeGreaterThan(5);
    expect(sorted([...Object.keys(CARD_KINDS), ...NOT_IN_USE])).toEqual(sorted(kinds));
  });

  it("knows for each kind whether it is switched on", () => {
    // An unknown agent would be printed as "switched off" without anybody having said so.
    const agents = new Set(ASSISTANT.agents.map((a) => a.slug));
    for (const p of INTELLIGENCE.proposal.pairs) {
      if (CARD_KINDS[p.artifact]) expect(agents.has(p.agent), p.agent).toBe(true);
    }
    // The page says that data, policies and the network cannot be changed by a card.
    const on = new Set(ASSISTANT.agents.filter((a) => a.on).map((a) => a.slug));
    const switchedOn = INTELLIGENCE.proposal.pairs.filter((p) => on.has(p.agent)).map((p) => p.artifact);
    expect(sorted(switchedOn)).toEqual(["experiment_spec", "model_card_draft"]);
  });

  it("prints the labels of the card as the card prints them", () => {
    expect(sorted(Object.keys(CARD_ORIGINS))).toEqual(sorted(INTELLIGENCE.proposal.provenance));
    const card = readFileSync(join(ROOT, "src", "components", "chat", "ProposalCard.tsx"), "utf8");
    for (const [key, { label }] of Object.entries(CARD_ORIGINS)) {
      expect(card, key).toContain(`${key}: "${label}"`);
    }
  });

  it("explains every kind of note, and no other", () => {
    expect(sorted(Object.keys(NOTE_KINDS))).toEqual(sorted(INTELLIGENCE.memory.kinds));
  });
});
