// The three stage pages must explain the grid that is on screen, no more and no less.
//
// The pages list the columns themselves from `STAGE_TABLE_SPEC`. What a test has to hold
// is the sentence beside each: a column added to the grid without one would reach the
// manual as a heading with nothing under it.

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { DOC_BODIES } from "../bodies";
import { columnFacts, stageColumns } from "../stageFacts";
import { STAGE_GROUPS, STAGE_TEXT, type PolicyStage } from "../stageText";

const STAGES: PolicyStage[] = ["supplier", "plant", "customer"];

describe("the stage pages describe the grid", () => {
  it.each(STAGES)("%s: every column has a text and one place on the page", (stage) => {
    const fields = stageColumns(stage).map((c) => c.field);
    expect(fields.length).toBeGreaterThan(5);
    const grouped = STAGE_GROUPS[stage].flatMap((g) => g.fields);

    expect(fields.filter((f) => !STAGE_TEXT[stage][f]), "grid column without a text").toEqual([]);
    expect(fields.filter((f) => !grouped.includes(f)), "grid column in no group").toEqual([]);
    expect(Object.keys(STAGE_TEXT[stage]).filter((f) => !fields.includes(f)), "text without a column").toEqual([]);
    expect(grouped.filter((f) => !fields.includes(f)), "grouped field without a column").toEqual([]);
    expect(new Set(grouped).size, "a field in two groups").toBe(grouped.length);
  });

  it.each(STAGES)("%s: every column is on the page under its heading on screen", (stage) => {
    const html = renderToStaticMarkup(
      createElement(StaticRouter, { location: `/docs/${stage}-stage` }, createElement(DOC_BODIES[`${stage}-stage`])),
    );
    for (const col of stageColumns(stage)) {
      expect(html, `${stage}.${col.field}`).toContain(`id="${stage}.${col.field}"`);
      expect(columnFacts(stage, col).heading.length, col.field).toBeGreaterThan(0);
    }
  });

  it("says so where a run does not read a column", () => {
    for (const stage of STAGES) {
      const html = renderToStaticMarkup(
        createElement(StaticRouter, { location: `/docs/${stage}-stage` }, createElement(DOC_BODIES[`${stage}-stage`])),
      );
      for (const col of stageColumns(stage).filter((c) => !columnFacts(stage, c).reaches)) {
        const from = html.indexOf(`id="${stage}.${col.field}"`);
        expect(html.slice(from, from + 1200), `${stage}.${col.field}`).toContain("not simulated");
      }
    }
  });
});
