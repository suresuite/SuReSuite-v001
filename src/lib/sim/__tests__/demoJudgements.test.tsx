/**
 * WP D6/D7 (docs/demo/plan.md §8): the two kinds of agents and the thinking
 * moments, on screen. Held to the storyline's own table and to the study's
 * recording; an example is never shown as a model's answer.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("recharts", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("recharts");
  return { ...actual, ResponsiveContainer: ({ children }: { children: unknown }) => children };
});

import ResilienceStory from "@/pages/ResilienceStory";
import { ConversationView, JudgementRow } from "@/components/sim/AgentConversation";
import { AGENT_KINDS, KIND_WORDS } from "@/lib/sim/agentKinds";
import { EXAMPLE_LABEL, JUDGEMENTS, SETTING_WORDS, strategist } from "@/lib/sim/demoJudgements";
import { CHAPTERS, CHAPTER_LINE, chaptersLit, firstWeekOf, stepAtWeek } from "@/lib/sim/storyChapters";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { study } from "@/lib/sim/demoStory";

const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
  .replace(/&amp;/g, "&").replace(/\s+/g, " ");
const storyline = readFileSync("docs/demo/storyline.md", "utf8");
const page = plain(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ResilienceStory))));
const recording = JSON.parse(readFileSync("docs/research/control-tower-llm-decisions.json", "utf8"));

describe("two kinds of agents", () => {
  it("is the storyline's table: the same agents, the same kind", () => {
    const table = storyline.slice(storyline.indexOf("| Agent | Kind | Why |"), storyline.indexOf("- **The LLM thinks slowly**"));
    const rows = table.split("\n").filter((l) => l.startsWith("|")).slice(2)
      .map((l) => l.split("|").slice(1, 3).map((c) => c.replace(/\*\*/g, "").trim()));
    expect(rows.map((r) => r[0])).toEqual(AGENT_KINDS.map((a) => a.agents));
    expect(rows.map((r) => (r[1].startsWith("LLM") ? "judgement" : "rules"))).toEqual(AGENT_KINDS.map((a) => a.kind));
  });

  it("the screen names every agent with its kind, in the words the video uses", () => {
    expect(KIND_WORDS).toEqual({ judgement: "reasons with an LLM", rules: "follows fixed rules" });
    for (const a of AGENT_KINDS) expect(page).toContain(`${a.agents} ${KIND_WORDS[a.kind]}, ${a.when}`);
    expect(page).toContain("Every number in the steps above comes from the agents that follow fixed rules.");
  });

  it("answers the fourth question with the three layers", () => {
    expect(storyline).toContain("Why not let an LLM run everything?");
    expect(page).toContain("Why not let an LLM run everything?");
    const at = ["The LLM thinks", "The rules act", "The simulator checks"].map((s) => page.indexOf(s));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe("the thinking moments", () => {
  it("are the recording's three answers, at the study's two weeks", () => {
    expect(JUDGEMENTS.map((j) => [j.id, j.week, j.agent])).toEqual([
      ["risk-22", 22, "Risk agent"], ["lead-22", 22, "Orchestrator agent"], ["lead-26", 26, "Orchestrator agent"],
    ]);
    expect(strategist.moments).toEqual([study.events.supply_warning.week, study.events.demand_forecast.week]);
    for (const j of JUDGEMENTS) {
      const rec = recording.entries.find((e: { id: string }) => e.id === j.id);
      expect(j.reasoning).toBe(rec.parsed.reasoning);
      expect(strategist.decisions.find((d) => d.id === j.id)!.hash).toBe(rec.hash);
    }
  });

  it("every setting on the menu has plain words, and no answer shows a raw setting name", () => {
    expect(Object.keys(SETTING_WORDS).sort()).toEqual([...strategist.menu].sort());
    for (const j of JUDGEMENTS) for (const k of strategist.menu) expect(j.said).not.toContain(k);
  });

  it("a strategy says what the simulator's test did with it; the warning says what checked it", () => {
    const storm = strategist.worlds.find((w) => w.key === "perfect storm")!;
    for (const j of JUDGEMENTS.filter((x) => x.agent === "Orchestrator agent")) {
      const t = storm.briefed_replication_test[String(j.week)];
      const all = storm.simulator_test[String(j.week)];
      // A week in which the model kept the plan proposed no strategy, so there is no test to report.
      if (!t) { expect(j.check).toContain("Kept the plan"); continue; }
      expect(j.check).toContain("Tested in the simulator before use");
      expect(j.check).toContain(t.used ? "so it was used" : "plan stayed");
      expect(j.check).toContain(`used in ${all.used} and turned down in ${all.runs - all.used}`);
    }
    expect(JUDGEMENTS[0].check).toContain("only suppliers on the company's own supply map");
  });

  it("an example is never shown as a model's answer", () => {
    expect(strategist.fixture).toBe(recording.fixture);
    const row = plain(renderToStaticMarkup(createElement("ol", null, createElement(JudgementRow, { j: JUDGEMENTS[1] }))));
    expect(row).toContain("Orchestrator agent judgement");
    if (strategist.fixture) {
      expect(strategist.model).toBeNull();
      expect(JUDGEMENTS.every((j) => j.example && j.model === null)).toBe(true);
      expect(row).toContain(`${EXAMPLE_LABEL}.`);
      expect(row).toContain("No model has been asked yet.");
      expect(page).toContain(`${EXAMPLE_LABEL}. No language model has been asked yet`);
      expect(page.split(EXAMPLE_LABEL).length - 1).toBeGreaterThanOrEqual(1 + JUDGEMENTS.length);
      expect(storyline).toContain("not recorded yet");
    } else {
      expect(strategist.model).toBeTruthy();
      expect(page).not.toContain(EXAMPLE_LABEL);
      expect(row).toContain(`Recorded answer of ${strategist.model}`);
    }
  });

  it("the conversation marks a judgement in its week and says every other entry follows fixed rules", () => {
    const view = (week: number) => plain(renderToStaticMarkup(createElement(ConversationView, {
      trace: recordedTrace, status: "ready", repCountTarget: 1, initialWeek: week, judgements: JUDGEMENTS,
    })));
    const w22 = view(22);
    expect(w22.split(" judgement ").length - 1).toBe(2);
    expect(w22).toContain("Every other entry is an agent that follows fixed rules.");
    expect(view(26).split(" judgement ").length - 1).toBe(1);
    expect(view(30)).not.toContain("Orchestrator agent judgement");
    const without = plain(renderToStaticMarkup(createElement(ConversationView, {
      trace: recordedTrace, status: "ready", repCountTarget: 1, initialWeek: 22,
    })));
    expect(without).not.toContain("judgement");
  });
});

describe("the chapter tracker", () => {
  it("is the storyline's line, word for word", () => {
    expect(CHAPTER_LINE).toBe("The problem \u00b7 1 Prepare \u00b7 2 Sense \u00b7 3 Respond \u00b7 4 Recover \u00b7 The result");
    expect(storyline.replace(/\s+/g, " ")).toContain(CHAPTER_LINE);
  });

  it("numbers the steps as the act cards do", () => {
    for (const a of STORY_ACTS.filter((x) => x.number !== null)) {
      expect(CHAPTERS.find((c) => c.id === a.act)!.label).toBe(`${a.number} ${a.title}`);
      expect(firstWeekOf(a.act as never)).toBe(a.weeks.from);
    }
  });

  it("lights one chapter at a time, by section and by week", () => {
    expect(chaptersLit("threat", null)).toEqual(["problem"]);
    expect(chaptersLit("acts", null)).toEqual(["prepare", "sense", "respond", "recover"]);
    expect(chaptersLit("acts", 22)).toEqual(["sense"]);
    expect(chaptersLit("acts", 30)).toEqual(["respond"]);
    expect(chaptersLit("result", 30)).toEqual(["result"]);
    expect(chaptersLit("questions", null)).toEqual(["result"]);
    expect(stepAtWeek(0)).toBe("problem");
  });

  it("is on the story screen, with the problem lit first", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ResilienceStory)));
    expect(html).toContain('data-testid="chapter-tracker"');
    expect(html).toMatch(/aria-current="step" data-chapter="problem"/);
    expect((html.match(/aria-current="step"/g) ?? []).length).toBe(1);
    for (const c of CHAPTERS) expect(html).toContain(`data-chapter="${c.id}"`);
  });
});
