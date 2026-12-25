// The ordering rules and the policy catalog: every entry of the engine's registry is
// explained, nothing is explained that the registry does not have, and a policy a reader
// can use says where.

import { describe, expect, it } from "vitest";
import { CATALOG_TEXT, POLICY_TYPE_TEXT } from "../policyText";
import { POLICY_PARAMS } from "@/components/policies/policyGridUi";
import { policyCatalog } from "@/lib/policies/registryAccess";
import { policyCategories } from "@/lib/policies/registryPolicyTypes";

describe("policy types", () => {
  const types = policyCategories().flatMap((c) => c.types.map((t) => t.value));

  it("explains every rule the engine has, and no other", () => {
    expect(types.length).toBeGreaterThan(0);
    expect(Object.keys(POLICY_TYPE_TEXT).sort()).toEqual([...types].sort());
  });

  it("explains the rules the grid offers", () => {
    expect(Object.keys(POLICY_PARAMS).filter((t) => !POLICY_TYPE_TEXT[t])).toEqual([]);
  });
});

describe("the policy catalog", () => {
  const all = policyCatalog();

  it("explains every policy, and no other", () => {
    expect(all.length).toBeGreaterThan(0);
    expect(Object.keys(CATALOG_TEXT).sort()).toEqual(all.map((p) => p.id).sort());
  });

  it("says where each implemented policy is set, and offers no place for a planned one", () => {
    for (const p of all) {
      const where = CATALOG_TEXT[p.id].where;
      if (p.status === "implemented") expect(where, `${p.id} works today and has no place`).toBeTruthy();
      else expect(where, `${p.id} is only planned and claims a place`).toBeUndefined();
    }
  });
});
