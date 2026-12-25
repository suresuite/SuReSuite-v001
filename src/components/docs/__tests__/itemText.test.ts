// The page about single materials and finished goods: every line an inspection run
// records is explained, and nothing is explained that a run does not record.

import { describe, expect, it } from "vitest";
import { ITEM_LINE_GROUPS, ITEM_LINE_TEXT } from "../itemText";
import { ITEM_SERIES } from "../generated/policy.generated";

const kindOf = new Map(ITEM_SERIES.map((s) => [s.key, s.kind]));

describe("the lines of an inspection run", () => {
  it("explains every line the engine writes, and no other", () => {
    expect(ITEM_SERIES.length).toBeGreaterThan(10);
    expect(Object.keys(ITEM_LINE_TEXT).sort()).toEqual([...kindOf.keys()].sort());
  });

  it("puts every line in one group, beside others of the same kind", () => {
    const grouped = ITEM_LINE_GROUPS.flatMap((g) => g.keys);
    expect([...grouped].sort()).toEqual([...kindOf.keys()].sort());
    for (const g of ITEM_LINE_GROUPS) {
      const kind = g.title.includes("material") ? "material" : "product";
      expect(g.keys.map((k) => kindOf.get(k)), g.title).toEqual(g.keys.map(() => kind));
    }
  });
});
