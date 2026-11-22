import { describe, expect, it } from "vitest";
import { judgeTarget, resolveDisruptionNode, supplierTarget, targetChoices } from "../disruptionEvents";
import { matchTargetChoice } from "@/components/sim/DisruptionFields";

const suppliers = [
  { supplier_id: "S-MCU", name: "Kestrel Microsystems" },
  { supplier_id: "S-PCB", name: "Lumora Circuit Works" },
];
const UUID = "1f00b27e-8bd4-5b04-8b2e-302f1c7961ad";

describe("resolveDisruptionNode: the firm page names a firm by a uuid, the engine by a supplier id", () => {
  it("leaves a node the engine already knows exactly as it is (the product and process pages)", () => {
    expect(resolveDisruptionNode({ nodeId: "S-MCU", suppliers, plantName: "Stuttgart Plant" })).toEqual({ id: "S-MCU", shown: "S-MCU" });
    expect(resolveDisruptionNode({ nodeId: "stuttgart plant", suppliers, plantName: "Stuttgart Plant" }).id).toBe("stuttgart plant");
  });

  it("finds a Tier 1 firm by its name among the suppliers", () => {
    const r = resolveDisruptionNode({ nodeId: UUID, nodeLabel: "kestrel microsystems", nodeTier: "Tier 1", suppliers });
    expect(r.id).toBe("S-MCU");
    expect(r.shown).toContain("S-MCU");
    // and the engine accepts it as a supplier
    expect(judgeTarget(supplierTarget(r.id), ["S-MCU", "S-PCB"]).reason).toBeNull();
  });

  it("maps the plant firm to the project's plant", () => {
    const r = resolveDisruptionNode({ nodeId: UUID, nodeLabel: "Stuttgart Control Systems GmbH", nodeTier: "Plant", plantName: "Stuttgart Plant", suppliers });
    expect(r.id).toBe("Stuttgart Plant");
  });

  it("does not resolve a firm that is in no supplier list (Tier 2 and Tier 3), and names it by its name, not its uuid", () => {
    const r = resolveDisruptionNode({ nodeId: UUID, nodeLabel: "Aurelia Wafer Foundry", nodeTier: "Tier 2", suppliers });
    expect(r.id).toBe(UUID);
    expect(r.shown).toBe("Aurelia Wafer Foundry");
    expect(judgeTarget(r.id, ["S-MCU", "S-PCB"]).reason).not.toBeNull();
  });

  it("does not take a Tier 2 firm for the plant, even if it were called that", () => {
    const r = resolveDisruptionNode({ nodeId: UUID, nodeLabel: "Somebody", nodeTier: "Tier 3", plantName: "Stuttgart Plant", suppliers });
    expect(r.id).toBe(UUID);
  });

  it("returns nothing for no node", () => {
    expect(resolveDisruptionNode({ nodeId: null, suppliers })).toEqual({ id: "", shown: "" });
  });
});

describe("matchTargetChoice: a stored target is matched the way the engine reads it", () => {
  const choices = targetChoices(["S-MCU", "S-PCB"]);
  it("takes the exact value, and the bare spelling the API and the demo seed store", () => {
    expect(matchTargetChoice(choices, "supplier:S-MCU")?.value).toBe("supplier:S-MCU");
    expect(matchTargetChoice(choices, "S-MCU")?.value).toBe("supplier:S-MCU");
    expect(matchTargetChoice(choices, "s-mcu")?.value).toBe("supplier:S-MCU");
    expect(matchTargetChoice(choices, "plant")?.value).toBe("node:plant");
    expect(matchTargetChoice(choices, "node:plant")?.value).toBe("node:plant");
  });
  it("leaves a name that is not a supplier of the project unmatched, so it is still flagged", () => {
    expect(matchTargetChoice(choices, "S-GHOST")).toBeUndefined();
    expect(matchTargetChoice(choices, "")).toBeUndefined();
  });
});
