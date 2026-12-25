// The pages about responses and stress tests against the application itself.
//
// Both pages make a promise that depends on the engine: "these five responses
// work" and "these two tests work, build the others by hand". The engine's side
// is generated (`RECOVERY_LEVERS`, `STRESS_PRESETS`); these tests fail when it
// moves and the page does not.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { DOC_BODIES } from "../bodies";
import { RECOVERY_LEVERS, STRESS_PRESETS, STRESS_TESTS } from "../generated/policy.generated";

const page = (slug: string) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(DOC_BODIES[slug])))
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

describe("Recovery playbooks", () => {
  const text = page("recovery-playbooks");

  it("describes every response the Lab offers, under the name on the screen", () => {
    for (const l of RECOVERY_LEVERS.levers) expect(text, l.label).toContain(l.label);
  });

  it("offers no response that the engine ignores", () => {
    const ignored = RECOVERY_LEVERS.levers.filter((l) => !l.plugin).map((l) => l.label);
    expect(ignored).toEqual([]);
  });

  it("states the starting values of the form", () => {
    expect(text).toContain("starts at 5% of the product price");
    expect(text).toContain("starts at 3% of the material cost");
    expect(text).toContain("starts at 4 weeks");
    expect(text).toContain("at €6,240");
  });
});

describe("Stress tests", () => {
  const text = page("stress-tests");

  it("says how to build each test that is switched off, and no other", () => {
    const [working, byHand] = [
      text.slice(text.indexOf("tests that work"), text.indexOf("Build the others by hand")),
      text.slice(text.indexOf("Build the others by hand"), text.indexOf("Good to know")),
    ];
    for (const p of STRESS_PRESETS) {
      expect(p.reachesEngine ? working : byHand, p.label).toContain(p.label);
      expect(p.reachesEngine ? byHand : working, p.label).not.toContain(p.label);
    }
  });

  it("names only the engine series that exist", () => {
    for (const t of STRESS_TESTS) {
      if (t.runnable) expect(text).toContain(t.entrypoint!);
      else expect(text).not.toContain(`${t.id} `);
    }
  });
});
