// The page "Control Tower" against the application.
//
// It quotes three kinds of facts that live elsewhere: the figures of a recorded study
// (`towerCases.ts`, read from the study's own file), assumptions of the engine that no
// screen shows (the generated policy registry), and messages of two screens. It also
// says that two inputs change nothing. Each of these can move without the page.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { formatMoney } from "@/lib/sim/money";
import { pct, study } from "@/lib/sim/demoStory";
import { PLAN, PREPARE_REACT, SENSE, TOWER_CASES } from "@/lib/sim/towerCases";
import { CONTROL_TOWER_PRESET, towerNotes } from "@/lib/sim/coordination";
import { DOC_BODIES } from "../bodies";

// The study's modules import the database client, which needs a browser.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const ROOT = join(__dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

/** The manual writes "96%", the screens write "96 %". */
const percent = (share: number) => pct(share).replace(/\s%/, "%");

const text = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(DOC_BODIES["control-tower"])))
  .replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/&#x27;/g, "'")
  .replace(/\s+/g, " ")
  .replace(/ ([.,;:”])/g, "$1");

describe("the page Control Tower", () => {
  it("quotes the figures of the recorded study", () => {
    for (const c of TOWER_CASES) expect(text, c.name).toContain(`${c.n} · ${c.name}`);
    expect(text).toContain(`stops for ${study.events.outage.weeks} weeks, and a key customer orders more`);
    expect(text).toContain(
      `The fill rate is ${percent(PREPARE_REACT.usual)} with traditional planning and ${percent(PREPARE_REACT.agents)} with the agents.`,
    );
    expect(text).toContain(`reports a problem ${SENSE.notice} weeks before the stop`);
    expect(text).toContain(
      `lost sales are ${formatMoney(SENSE.unwarned.lost_sales)} without this warning and ${formatMoney(SENSE.warned.lost_sales)} with it`,
    );
    expect(text).toContain(
      `The fill rate is ${percent(PLAN.demandOnly.static.mean)} with traditional planning and ${percent(PLAN.demandOnly.control_tower.mean)} with the agents.`,
    );
  });

  it("states the engine's own assumptions", () => {
    const registry = JSON.parse(read("supabase", "functions", "_shared", "registry.generated.json")) as {
      policies: { id: string; params_schema: { properties: Record<string, { default?: unknown }> } }[];
    };
    const params = registry.policies.find((p) => p.id === "coordinated_planning")!.params_schema.properties;
    const value = (key: string) => params[key]?.default;
    expect({
      later: value("customer_pushout_flex_mean"), early: value("customer_pullin_flex_mean"), spread: value("customer_flex_sd"),
      understated: value("supplier_eta_bias_mean"), understatedSpread: value("supplier_eta_bias_sd"), noise: value("supplier_eta_noise_sd"),
      alert: value("alert_threshold"), weeksLater: value("pushout_weeks"), discount: value("pushout_discount_pct"),
      confirming: value("confirmation_fee_pct"),
    }, "Rewrite `what-they-need`, `worked-example` and the box for researchers: they state these values.").toEqual({
      later: 0.5, early: 0.3, spread: 0.15,
      understated: 0.2, understatedSpread: 0.1, noise: 0.5,
      alert: 0.5, weeksLater: 4, discount: 5,
      confirming: 1,
    });
  });

  it("quotes the messages of the screens as they are written", () => {
    const [noBudget] = towerNotes({ enabled: true, prep_ranking: "nexus" }, []);
    expect(noBudget).toContain("Preparation is on but its budget is 0, so nothing will be bought in advance.");
    expect(text).toContain("“Preparation is on but its budget is 0, so nothing will be bought in advance.”");
    const [noRanking] = towerNotes({ enabled: true, prep_ranking: "nexus", prep_budget: 5000 }, []);
    expect(text).toContain(`“${noRanking}”`);

    const tower = join("src", "components", "tower");
    const sources = [
      ...readdirSync(join(ROOT, tower)).filter((f) => f.endsWith(".tsx")).map((f) => read(tower, f)),
      read("src", "components", "sim", "CoordinationPanel.tsx"),
      read("src", "pages", "SimulationLab.tsx"),
      read("src", "lib", "sim", "demoStory.ts"),
    ].join("\n").replace(/\\u2014/g, "—");
    for (const message of [
      "Recovery is switched off above, so the agents do not run either.",
      "Run paused — acknowledge the warnings in the findings panel to run.",
      "Your inputs differ from the recorded run. Run live to compute them.",
      "A small invented network. It shows how the agents work, not how much a real company saves.",
    ]) {
      expect(text, message).toContain(`“${message}”`);
      expect(sources, `no screen says this any more: ${message}`).toContain(message);
    }
  });

  it("says of two inputs that they change nothing, as long as that is true", () => {
    expect(text).toContain("Two choices change nothing at the moment: Other buyers (units a week), and Generative AI in an agent’s window.");
    const plan = read("src", "components", "tower", "CasePrepareReact.tsx").match(/const livePlan = \{.*\};/)?.[0];
    expect(plan).toBeTruthy();
    expect(plan, "use case 1 passes the other buyers to the live run now: take them off the page").not.toMatch(/rival/i);
    for (const file of ["CasePrepareReact.tsx", "CaseSense.tsx", "CasePlan.tsx"]) {
      const live = read("src", "components", "tower", file).match(/const livePlan = \{.*\};/)?.[0] ?? "";
      expect(live, `${file}: the choice of an AI model reaches the live run now`).not.toMatch(/mind/i);
    }
  });

  it("warns about saving from the Control Tower as long as it works that way", () => {
    expect(CONTROL_TOWER_PRESET.prep_ranking, "saving no longer goes back to the stress test").toBe("nexus");
    for (const file of ["LiveRun.tsx", "YourCompany.tsx"]) {
      expect(read("src", "components", "tower", file), `${file}: another scenario is chosen first now`).toMatch(
        /scenarios\.find\(\(s\) => s\.id === scenarioId\) \?\? scenarios\[0\]/,
      );
    }
  });
});
