/**
 * Who drafted a proposal, on the phone (review R4; ai-agents.md §4.5).
 *
 * `proposals.agent_id` stores the specialist that drafted the card. The phone
 * used to badge it through `getIntel`, whose fallback is the LAST of its five
 * intelligences — so an experiment spec read "DQ · data quality". `drafterOf`
 * names the drafter the proposal carries and never another specialist.
 */
import { describe, expect, it } from "vitest";
import { act, create } from "react-test-renderer";
import { DRAFTER_NAMES } from "@/lib/chat/drafters";
import { SC_INTEL, drafterOf } from "../intel";
import { DrafterBadge } from "../primitives";

describe("drafterOf", () => {
  it("an intelligence wears its own badge", () => {
    for (const intel of SC_INTEL) {
      const d = drafterOf(intel.id);
      expect(d.intel).toBe(intel);
      expect(d.badge).toBe(intel.badge);
    }
  });

  it.each([
    ["experiment-designer", "Experiment Designer", "ED"],
    ["cost-estimator", "Cost Estimator", "CE"],
    ["explainer", "Explainer", "E"],
    ["report-builder", "Report Builder", "RB"],
  ])("%s is named by its own name and initials", (id, name, badge) => {
    const d = drafterOf(id);
    expect(d.intel).toBeNull();
    expect(d.name).toBe(name);
    expect(d.badge).toBe(badge);
  });

  it("no specialist is ever given another intelligence's identity", () => {
    const badges = new Set(SC_INTEL.map((i) => i.badge));
    for (const id of Object.keys(DRAFTER_NAMES)) {
      const d = drafterOf(id);
      if (d.intel) expect(d.intel.id).toBe(id);
      else expect(badges.has(d.badge)).toBe(false);
    }
  });

  it("an id this build does not know is printed as stored; none recorded says so", () => {
    expect(drafterOf("supply-oracle").name).toBe("supply-oracle");
    expect(drafterOf(null).name).toBe("Drafter not recorded");
    expect(drafterOf(undefined).badge).toBe("—");
  });

  it("the badge prints the drafter's initials", () => {
    let view!: ReturnType<typeof create>;
    act(() => {
      view = create(<DrafterBadge agentId="experiment-designer" />);
    });
    expect(JSON.stringify(view.toJSON())).toContain('"ED"');
  });
});
