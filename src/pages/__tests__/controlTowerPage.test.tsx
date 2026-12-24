/**
 * WP CT1 (docs/design/control-tower-page.md): the Control Tower page tells the
 * quarter from the study's own files, within its text budget, and writes nothing.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, demo: false }) }));
vi.mock("recharts", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("recharts");
  return { ...actual, ResponsiveContainer: ({ children }: { children: unknown }) => children };
});

import ControlTower from "../ControlTower";
import { arm, headline, pct, signedMoney, study, type ArmKey, firm } from "@/lib/sim/demoStory";
import { TOWER_BASELINE } from "@/lib/sim/towerBaseline";
import { CHAPTERS } from "@/lib/sim/storyChapters";
import { recordedTrace } from "@/lib/sim/demoStoryTrace";
import { STEP_NAMES, customerFill, moments, scoreSoFar, weekState, weeksFile } from "@/lib/sim/towerReplay";
import { MECHANISM, TOWER_STEPS, stepExchange, stepFacts, towerStep } from "@/lib/sim/towerSteps";
import { STORY_WEEKS } from "@/components/demo/story/storyTheme";

const render = (url: string) => renderToStaticMarkup(
  createElement(MemoryRouter, { initialEntries: [url] },
    createElement(ControlTower, { isCollapsed: false, setIsCollapsed: () => undefined })));
const html = render("/control-tower?step=problem");
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const words = (s: string) => plain(s).split(" ").filter((w) => /[A-Za-z0-9]/.test(w));
/** One screen's own HTML, without its pictures and its small print. */
const screen = (name: string) => {
  const from = html.indexOf(`data-screen="${name}"`);
  const next = html.indexOf("data-screen=", from + 10);
  return html.slice(from, next < 0 ? undefined : next)
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<p[^>]*data-provenance[^>]*>[\s\S]*?<\/p>/g, " ");
};
const all = (re: RegExp, s: string) => [...s.matchAll(re)].map((m) => m[1]);

describe("the Control Tower page", () => {
  it("opens with no account and no project, on the study's numbers", () => {
    expect(plain(html)).toContain("SC Resilience Control Tower");
    const text = plain(render("/control-tower?step=result"));
    expect(text).toContain(pct(headline.usual.fill));
    expect(text).toContain(pct(headline.tower.fill));
    expect(text).toContain(signedMoney(headline.gain.mean));
    expect(text).toContain(pct(headline.tower.keyFill));
  });

  it("says that it is a replay, of what, and that the company is invented", () => {
    const text = plain(html);
    expect(text).toContain("Replayed from the study, not a live run");
    expect(text).toContain(`averages of ${study.replications} runs, seed ${study.seed}`);
    expect(text).toContain("invented");
  });

  it("shows where we are with the storyline's six chapters", () => {
    for (const c of CHAPTERS) expect(html).toContain(`data-chapter="${c.id}"`);
  });

  it("keeps the story as a view of the same page", () => {
    const story = plain(render("/control-tower?view=story"));
    expect(story).toContain("One bad quarter");
    expect(story).toContain("SC Resilience Control Tower");
  });

  it("writes nothing: no database call and no form on the page", () => {
    for (const f of ["src/pages/ControlTower.tsx", "src/components/tower/GuidedStory.tsx", "src/components/tower/AgentExchange.tsx", "src/lib/sim/towerReplay.ts"]) {
      const src = readFileSync(f, "utf8");
      expect(src).not.toMatch(/supabase|\.rpc\(|fetch\(/);
    }
    expect(html).not.toContain("<form");
  });

  it("is routed publicly and both of the story's old addresses lead to it", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toMatch(/<Route path="\/control-tower" element=\{<ControlTower /);
    expect(readFileSync("src/components/Navbar.tsx", "utf8")).toContain('to: "/control-tower"');
    expect(readFileSync("src/lib/demo/demoSession.ts", "utf8")).toContain('"/control-tower"');
  });
});

describe("the text budget (design document, question 5), on every step", () => {
  const pages = TOWER_STEPS.map((st) => ({ id: st.id, html: render(`/control-tower?step=${st.id}`) }));
  /** A step's own screen, without its pictures and its small print. */
  const body = (page: string) => {
    const from = page.indexOf("data-screen=");
    return page.slice(from)
      .replace(/<svg[\s\S]*?<\/svg>/g, " ")
      .replace(/<div[^>]*data-testid="exchange-list"[\s\S]*?<\/(ol|p)><\/div>/g, " ")
      .replace(/<p[^>]*data-provenance[^>]*>[\s\S]*?<\/p>/g, " ");
  };
  it("at most 90 words on a screen before a click, pictures and small print apart", () => {
    for (const pg of pages) expect(words(body(pg.html)).length, pg.id).toBeLessThanOrEqual(90);
  });
  it("headings of at most 6 words", () => {
    for (const pg of pages) for (const h of all(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/g, body(pg.html))) {
      expect(words(h).length, `${pg.id}: ${plain(h)}`).toBeLessThanOrEqual(6);
    }
  });
  it("buttons of at most 3 words (a row that quotes a recorded message is not a button label)", () => {
    for (const pg of pages) {
      const b0 = body(pg.html).replace(/<button[^>]*data-decision[\s\S]*?<\/button>/g, " ");
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, b0)) expect(words(b).length, plain(b)).toBeLessThanOrEqual(4);
      for (const b of all(/<button[^>]*>([\s\S]*?)<\/button>/g, b0).filter((x) => !/Compare step by step/.test(x))) {
        expect(words(b).length, plain(b)).toBeLessThanOrEqual(3);
      }
    }
  });
  it("one answer line of at most 12 words", () => {
    for (const st of TOWER_STEPS) expect(words(st.answer).length, st.id).toBeLessThanOrEqual(12);
    for (const pg of pages.filter((x) => x.id !== "result")) expect(all(/data-testid="(step-answer)"/g, pg.html), pg.id).toHaveLength(1);
  });
  it("one primary button on a step: the way forward", () => {
    for (const pg of pages) {
      const primary = all(/<button[^>]*class="([^"]*)"/g, body(pg.html)).filter((c) => /bg-primary/.test(c));
      expect(primary.length, pg.id).toBeLessThanOrEqual(1);
      if (pg.id !== "result") expect(pg.html, pg.id).toContain('data-testid="step-next"');
    }
  });
});

describe("the week-by-week file agrees with the study (one source)", () => {
  const last = study.measured_weeks.to;
  it("is the same study: engine, seed, runs", () => {
    expect(weeksFile.engine_version).toBe(study.engine_version);
    expect(weeksFile.seed).toBe(study.seed);
    expect(weeksFile.replications).toBe(study.replications);
  });
  it("the score so far ends on each plan's published result", () => {
    for (const k of Object.keys(STEP_NAMES) as ArmKey[]) {
      const end = scoreSoFar(k, last);
      // the study publishes three decimals, this file four
      expect(Math.abs(end.fill - arm(k).fill.mean), k).toBeLessThanOrEqual(0.0005 + 1e-9);
      expect(end.notDelivered, k).toBeCloseTo(arm(k).lost_sales.mean, 0);
    }
  });
  it("the key customer's line is the study's own", () => {
    const key = study.network.customers.find((c) => c.key)!.id;
    for (let w = STORY_WEEKS.from; w <= STORY_WEEKS.to; w += 1) {
      expect(customerFill("tower", key, w)).toBeCloseTo(arm("tower").weekly.key_fill[w], 4);
      expect(customerFill("static", key, w)).toBeCloseTo(arm("static").weekly.key_fill[w], 4);
    }
  });
  it("every label on the picture is a recorded decision, at its own week", () => {
    const ms = moments(recordedTrace);
    expect(ms.length).toBeGreaterThanOrEqual(5);
    for (const m of ms) {
      const week = recordedTrace.weeks.find((w) => w.week === m.week);
      expect(week, m.label).toBeDefined();
      expect(m.entry.week).toBe(m.week);
    }
  });
});

describe("the guided story (WP CT5)", () => {
  it("one step a screen, in the storyline's order, each with its own address", () => {
    expect(TOWER_STEPS.map((x) => x.id)).toEqual(CHAPTERS.map((c) => c.id));
    for (const st of TOWER_STEPS) expect(render(`/control-tower?step=${st.id}`)).toContain(st.id === "result" ? 'data-screen="result"' : `data-step="${st.id}"`);
    expect(html).toContain('data-step="problem"');
  });
  it("a headline's numbers are the study's", () => {
    const e = study.events;
    expect(towerStep("problem").headline).toContain(`${e.outage.weeks} weeks`);
    expect(towerStep("recover").headline).toContain(`${((e.surge.factor - 1) * 100).toFixed(0)} %`);
    expect(towerStep("nonsense").id).toBe("problem");
  });
  it("every line of a step's picture is a recorded message, between parties the picture shows", () => {
    const said = new Set(recordedTrace.weeks.flatMap((w) => w.records.map((r) => `${w.week}|${r.node}|${String(r.inputs.receiver)}|${r.rationale}`)));
    for (const st of TOWER_STEPS) {
      const x = stepExchange(st.id, recordedTrace);
      const lanes = new Set(x.lanes.map((l) => l.id));
      for (const l of x.lines) {
        expect(said.has(`${l.message.week}|${l.from}|${l.to}|msg_${l.message.performative}`), `${st.id} ${l.n}`).toBe(true);
        expect(lanes.has(l.from) && lanes.has(l.to), `${st.id} ${l.n}`).toBe(true);
        expect(words(l.text).length, l.text).toBeLessThanOrEqual(8);
        expect(l.text).not.toMatch(/undefined|NaN/);
      }
      if (st.acts.length) expect(x.lines.length, st.id).toBeGreaterThanOrEqual(3);
      expect(x.lines.length, st.id).toBeLessThanOrEqual(4);
    }
  });
  it("the usual plan has parties and no messages, and its picture says so", () => {
    expect(stepExchange("problem", recordedTrace).lines).toHaveLength(0);
    expect(html).toContain("No messages. Every order follows a fixed rule.");
    expect(html).toContain("Traditional planning: no coordination");
  });
  it("every one of our agents in a picture says what it is for, and every step names its mechanism", () => {
    for (const st of TOWER_STEPS.filter((x) => x.acts.length)) {
      for (const l of stepExchange(st.id, recordedTrace).lanes.filter((x) => x.ours)) {
        expect(l.role, `${st.id} ${l.id}`).toBeTruthy();
        expect(words(l.role!).length).toBeLessThanOrEqual(3);
      }
      expect(words(MECHANISM[st.id]).length, st.id).toBeLessThanOrEqual(7);
      expect(render(`/control-tower?step=${st.id}`)).toContain(MECHANISM[st.id]);
    }
  });
  it("a line's numbers are the message's own", () => {
    const x = stepExchange("respond", recordedTrace);
    const book = x.lines.find((l) => l.message.performative === "accept" && l.message.subject === "spare_capacity")!;
    expect(book.text).toContain(`${Number(book.message.content.units).toFixed(0)} units`);
    const offer = x.lines.find((l) => l.message.performative === "propose" && l.message.subject === "spare_capacity")!;
    expect(offer.text).toContain(`+${Number(offer.message.content.market_premium_pct).toFixed(0)} %`);
  });
  it("a step's effect is the study's: both plans in the same week", () => {
    const e = study.events;
    const f = stepFacts("recover", recordedTrace);
    const wk = e.surge.from_week + 4;
    expect(f.effects[0].value).toBe(`${(weekState("static", wk).fill * 100).toFixed(0)} %`);
    expect(f.effects[1].value).toBe(`${(weekState("tower", wk).fill * 100).toFixed(0)} %`);
    expect(stepFacts("problem", recordedTrace).effects[1].value)
      .toBe(String(study.ladder.find((a) => a.key === "static")!.weekly.fill.filter((v) => v < 0.05).length));
    expect(stepFacts("sense", recordedTrace).effects[0].value).toBe(`${e.outage.from_week - e.supply_warning.week} weeks`);
  });
  it("every step with decisions quotes the recorded run", () => {
    for (const id of ["prepare", "sense", "respond", "recover"]) expect(render(`/control-tower?step=${id}`), id).toContain("data-decision=");
  });
});

// ── WP CT9: the cockpit and use case 1 (docs/design/control-tower-use-cases.md) ──
import { TOWER_AGENTS, agentSettings } from "@/lib/sim/towerAgents";
import { RESOLVED_SETTINGS } from "@/lib/sim/coordination";
import { PREPARE_REACT, RECORDED_SCENARIO, TOWER_CASES, prepItems, prepSpend, runLog, sameScenario, weakPoints, PLAN, SENSE, planTests, recordedNumber, returnEstimates, warningPath } from "@/lib/sim/towerCases";
import { formatMoney } from "@/lib/sim/money";
import { strategist } from "@/lib/sim/demoJudgements";

describe("the cockpit overview", () => {
  const over = render("/control-tower");
  const text = plain(over);
  it("draws every supplier, material and customer of the demo project, and offers the three use cases", () => {
    const map = over.slice(over.indexOf('data-section="network"'), over.indexOf('data-section="cases"'));
    for (const x of [...study.network.suppliers, ...study.network.materials, ...study.network.customers]) expect(map).toContain(`data-node="${x.id}"`);
    for (const v of ["network", "prepare-react", "sense", "plan"]) expect(map).toContain(`data-view="${v}"`);
  });

  it("opens on the overview with the study's figures and says it is a replay", () => {
    expect(over).toContain('data-screen="overview"');
    expect(text).toContain(pct(headline.tower.fill));
    expect(text).toContain(pct(headline.usual.fill));
    expect(text).toContain(formatMoney(arm("tower").net_revenue.mean));
    expect(text).toContain("Recorded run. Each use case runs it live");
    expect(text).toContain("invented");
    expect(text).toContain(`scsim ${study.engine_version}`);
    expect(text).toContain(String(study.seed));
  });
  it("says for each decision the question, what the agents do in each stage, and what it gives", () => {
    expect(TOWER_CASES.map((c) => c.name)).toEqual(["Prepare and react", "Sense, assess, monitor", "Business as usual"]);
    expect(TOWER_CASES[0].stages.map((s) => s.name)).toEqual(["Prepare", "React"]);
    for (const c of TOWER_CASES) {
      expect(over).toContain(`data-case-card="${c.id}"`);
      expect(text).toContain(c.question);
      expect(c.question.split(" ").length).toBeLessThanOrEqual(16);
      for (const st of c.stages) {
        expect(text).toContain(st.does);
        expect(st.does.split(" ").length).toBeLessThanOrEqual(18);
        expect(st.agents.length).toBeGreaterThan(0);
        for (const a of st.agents) expect(TOWER_AGENTS.some((x) => x.id === a)).toBe(true);
      }
    }
    // a case that is not built is not a link and says so
    expect([...new Set(all(/href="\/control-tower\?case=([a-z-]+)"/g, over))]).toEqual(TOWER_CASES.filter((c) => c.built).map((c) => c.id));
    expect(text.match(/In progress/g)?.length ?? 0).toBe(TOWER_CASES.filter((c) => !c.built).length);
  });
  it("shows the whole team, every agent a button", () => {
    for (const a of TOWER_AGENTS) expect(over).toContain(`data-agent="${a.id}"`);
  });
  it("states the baseline and the simulation's technical facts from the study", () => {
    const trust = plain(over.slice(over.indexOf('data-section="trust"'), over.indexOf('data-section="replay"')));
    // the baseline card in the Simulation Lab's form, then the two rule tables
    expect((over.match(/data-trust/g) ?? []).length).toBe(3);
    for (const label of ["Data (simulation inputs)", "Policy", "Engine", "Run", "Steady state from", "Horizon", "Analysis window", "Validated", "Evidence"]) expect(trust).toContain(label);
    // The validated model, as the Simulation Lab states one: data and policies by hash, and the Lab's two tests.
    expect(TOWER_BASELINE.dataHash).toBe(TOWER_BASELINE.data.sha256.slice(0, 7));
    expect(trust).toContain(TOWER_BASELINE.dataHash);
    expect(trust).toContain(TOWER_BASELINE.policyHash);
    expect(TOWER_BASELINE.simulatedPoints).toBe(study.replications * (study.measured_weeks.to - study.measured_weeks.from + 1));
    expect(TOWER_BASELINE.observedWeeks).toBe(52);
    expect(TOWER_BASELINE.pass).toBe(TOWER_BASELINE.ks.p >= 0.05 && TOWER_BASELINE.t.p >= 0.05);
    expect(trust).toContain(`KS D ${TOWER_BASELINE.ks.d.toFixed(3)} (p ${TOWER_BASELINE.ks.p.toFixed(3)})`);
    expect(trust).toContain(TOWER_BASELINE.pass ? "passed" : "not passed");
    expect(trust).toContain(`scsim-${study.engine_version}`);
    expect(trust).toContain(`${study.replications} replications \u00b7 root seed ${study.seed} \u00b7 CRN on`);
    expect(trust).toContain(`week ${study.measured_weeks.from}`);
    expect(trust).toContain(`${study.horizon_weeks} weeks`);
    expect(trust).toContain(`${study.measured_weeks.to - study.measured_weeks.from + 1} weeks`);
    // no line for a project version or a validation the study does not have
    for (const absent of ["Snapshot", "not recorded"]) expect(trust).not.toContain(absent);
    expect(trust).toContain(study.generated_by);
    expect(trust).toContain(`${pct(arm("tower").fill.mean)} \u00b1 ${(arm("tower").fill.half_width * 100).toFixed(1)} pts`);
    expect(headline.gain.significant).toBe(true);
    expect(trust).toContain(`${formatMoney(study.preparedness_budget)} in total`);
    expect(trust).toContain(`menu of ${strategist.menu.length} settings`);
  });
  it("puts the replay note last, and keeps each part short", () => {
    const order = all(/data-section="([a-z]+)"/g, over);
    expect(order).toEqual(["network", "cases", "team", "trust", "replay"]);
    const part = (n: string, next: string | null) => words(over.slice(over.indexOf(`data-section="${n}"`), next ? over.indexOf(`data-section="${next}"`) : undefined)).length;
    // three decisions, eight stages: one sentence and the agents' names each
    expect(part("cases", "team")).toBeLessThanOrEqual(270);
    expect(part("team", "trust")).toBeLessThanOrEqual(60);
    // the baseline card and two tables of five rows
    expect(part("trust", "replay")).toBeLessThanOrEqual(270);
  });
});

describe("the agent cards", () => {
  it("name only settings the engine has, and jobs of three words", () => {
    for (const a of TOWER_AGENTS) {
      expect(a.job.split(" ").length).toBeLessThanOrEqual(3);
      expect(a.rules.length).toBeGreaterThan(0);
      expect(agentSettings(a).map((s) => s.def.key)).toEqual(a.settings);
      for (const k of a.settings) expect(RESOLVED_SETTINGS.some((s) => s.key === k)).toBe(true);
    }
    // no setting is owned twice
    const keys = TOWER_AGENTS.flatMap((a) => a.settings);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("offer generative AI only where the product has it", () => {
    expect(TOWER_AGENTS.filter((a) => a.judgement).map((a) => a.id).sort()).toEqual(["orchestrator", "risk"]);
  });
  it("say a value in words, with the run's value over the default", () => {
    const finance = TOWER_AGENTS.find((a) => a.id === "finance")!;
    const s = agentSettings(finance, { prep_budget: study.preparedness_budget }).find((x) => x.def.key === "prep_budget")!;
    expect(s.words).toBe(`${formatMoney(study.preparedness_budget)} in total`);
  });
});

describe("use case 1, prepare and react", () => {
  const page = render("/control-tower?case=prepare-react");
  const text = plain(page);
  it("has the five blocks in order", () => {
    expect(all(/data-block="([a-z]+)"/g, page)).toEqual(["scenario", "agents", "run", "result", "actions"]);
  });
  it("answers in the top band: the situation, what the agents do, one number", () => {
    const band = page.slice(page.indexOf('data-testid="top-band"'), page.indexOf('data-block="scenario"'));
    expect(words(band).length).toBeLessThanOrEqual(45);
    expect(plain(band)).toContain(`${firm(study.events.outage.supplier)} is disrupted for ${study.events.outage.weeks} weeks`);
    expect(plain(band)).toContain(pct(headline.usual.fill));
    expect(plain(band)).toContain(pct(headline.tower.fill));
  });
  it("starts from the recorded scenario, so nothing is stale", () => {
    expect(sameScenario(RECORDED_SCENARIO)).toBe(true);
    expect(sameScenario({ ...RECORDED_SCENARIO, week: 12 })).toBe(false);
    expect(page).not.toContain('data-testid="stale"');
    expect(page).toContain(`value="${study.events.outage.from_week}"`);
  });
  it("shows the preparation the run recorded, to the euro", () => {
    const items = prepItems(recordedTrace);
    const funded = recordedTrace.weeks.flatMap((w) => w.records).find((r) => r.rationale === "prep_funded");
    expect(prepSpend(items)).toBeCloseTo(Number(funded?.decision.spend_estimate), 1);
    expect(prepSpend(items)).toBeLessThanOrEqual(study.preparedness_budget);
    expect(text).toContain(`${formatMoney(prepSpend(items))} spent`);
    // On the demo project's data the budget covers every item, so nothing is refused.
    expect(items.every((i) => i.funded)).toBe(true);
    expect(text).not.toContain("Refused");
  });
  it("ranks the parts as the agents did", () => {
    const pts = weakPoints(recordedTrace);
    expect(pts[0].part).toBe(study.nexus.find((x) => x.kind === "material")!.target);
    expect(all(/data-part="([A-Za-z0-9-]+)"/g, page)).toEqual(pts.map((p) => p.part));
  });
  it("says what each phase adds, from the study's arms", () => {
    expect(PREPARE_REACT.reactOnly).toBe(arm("agents_v1").fill.mean);
    expect(PREPARE_REACT.prepared).toBe(arm("prepare").fill.mean);
    expect(text).toContain(pct(PREPARE_REACT.reactOnly));
    expect(text).toContain(pct(PREPARE_REACT.prepared));
    expect(text).toContain(signedMoney(headline.gain.mean));
  });
  it("names the data, the baseline and the engine, and labels the run a replay", () => {
    const run = plain(page.slice(page.indexOf('data-block="run"'), page.indexOf('data-block="result"')));
    expect(run).toContain(`scsim ${study.engine_version}`);
    expect(run).toContain(`seed ${study.seed}`);
    expect(run).toContain("Traditional planning, no agents");
    expect(run).toContain("The rest of this page shows the recorded run");
    // the run button is the live engine's (a lazy chunk, absent from static markup); no replay button remains
    expect(run).not.toContain("Replay run");
    expect(run).not.toMatch(/\bLive run\b|Run simulation/);
  });
  it("logs only recorded lines", () => {
    const log = runLog(recordedTrace, (w) => w === 10 || w === 30);
    expect(log.length).toBeGreaterThan(10);
    expect(new Set(log.map((l) => l.week))).toEqual(new Set([10, 30]));
    for (const l of log) expect(l.text.length).toBeGreaterThan(0);
  });
  it("ends on a recommendation and three actions that send nothing", () => {
    expect(all(/data-action="([a-z]+)"/g, page)).toEqual(["adopt", "message", "report"]);
    const actions = page.slice(page.indexOf('data-block="actions"'));
    for (const b of all(/<(?:button|a)[^>]*data-action[^>]*>([\s\S]*?)<\/(?:button|a)>/g, actions)) expect(words(b).length).toBeLessThanOrEqual(4);
  });
});

describe("use case 2, sense, assess, monitor", () => {
  const page = render("/control-tower?case=sense");
  const text = plain(page);
  const ev = study.events;
  it("has the five blocks in order and the same three actions", () => {
    expect(all(/data-block="([a-z]+)"/g, page)).toEqual(["scenario", "agents", "run", "result", "actions"]);
    expect(all(/data-action="([a-z]+)"/g, page)).toEqual(["adopt", "message", "report"]);
  });
  it("answers in the top band with the study's notice", () => {
    const band = page.slice(page.indexOf('data-testid="top-band"'), page.indexOf('data-block="scenario"'));
    expect(words(band).length).toBeLessThanOrEqual(45);
    expect(SENSE.notice).toBe(ev.outage.from_week - ev.supply_warning.week);
    expect(plain(band)).toContain(`${SENSE.notice} weeks`);
    // The number is what the notice is worth, not the notice itself: lost sales of the same outage, unwarned and warned.
    expect(plain(band)).toContain(formatMoney(SENSE.unwarned.lost_sales));
    expect(plain(band)).toContain(formatMoney(SENSE.warned.lost_sales));
    expect(SENSE.warned.lost_sales).toBeLessThan(SENSE.unwarned.lost_sales);
  });
  it("traces the warning along the study's own network", () => {
    const path = warningPath();
    expect(path.upstream).toBe(ev.supply_warning.upstream);
    expect(path.supplier).toBe(ev.supply_warning.supplier);
    expect(path.parts).toEqual(study.network.supply.filter((x) => x.supplier === path.supplier).map((x) => x.material));
    for (const p of path.products) expect(study.network.bom.some((b) => b.product === p && path.parts.includes(b.material))).toBe(true);
    expect(page).toContain('data-testid="warning-path"');
  });
  it("draws Risk's weekly estimate from the recorded run, one per week from the warning to the end of the stop", () => {
    const est = returnEstimates(recordedTrace);
    expect(est.map((p) => p.week)).toEqual(Array.from({ length: ev.outage.to_week - ev.supply_warning.week + 1 }, (_, i) => ev.supply_warning.week + i));
    expect(est[0].status).toBe("alerted");
    expect(est.find((p) => p.week === ev.outage.from_week + 1)?.status).toBe("disrupted");
    expect(SENSE.backWeek).toBe(ev.outage.to_week + 1);
    expect(page).toContain('data-testid="return-chart"');
  });
  it("starts from the recorded inputs, so nothing is stale, and says it is a replay", () => {
    expect(page).not.toContain('data-testid="stale"');
    expect(page).toContain(`value="${recordedNumber("alert_threshold") * 100}"`);
    expect(text).toContain("The rest of this page shows the recorded run");
    expect(text).not.toContain("NaN");
  });
  it("shows the false alarm from the study's own world", () => {
    expect(text).toContain(pct(study.worlds.find((w) => w.key === "false alarm")!.fill.control_tower.mean));
  });
  it("keeps the text short", () => {
    // A ratchet set when the page was built (406): every message is counted three times (screen reader, desktop, phone list).
    expect(words(page.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<section[^>]*data-testid="every-message"[\s\S]*?<\/section>/g, " ").replace(/<section[^>]*data-testid="project-evidence"[\s\S]*?<\/section>/g, " ")).length).toBeLessThanOrEqual(420); // +9 with the live step (WP CT21)
  });
});

describe("use case 3, plan a normal week", () => {
  const page = render("/control-tower?case=plan");
  const text = plain(page);
  // On the demo project nothing looks wrong before the warning, so the engine tests no plan in a calm week.
  const calm = planTests(recordedTrace);
  it("has the five blocks in order and the same three actions", () => {
    expect(all(/data-block="([a-z]+)"/g, page)).toEqual(["scenario", "agents", "run", "result", "actions"]);
    expect(all(/data-action="([a-z]+)"/g, page)).toEqual(["adopt", "message", "report"]);
  });
  it("takes its headline from the study's calm world", () => {
    const w = study.worlds.find((x) => x.key === "calm")!;
    const band = page.slice(page.indexOf('data-testid="top-band"'), page.indexOf('data-block="scenario"'));
    expect(words(band).length).toBeLessThanOrEqual(45);
    expect(plain(band)).toContain(pct(w.fill.static.mean));
    expect(plain(band)).toContain(pct(w.fill.control_tower.mean));
    expect(text).toContain(pct(study.worlds.find((x) => x.key === "demand only")!.fill.control_tower.mean));
  });
  it("reads every plan test from the recorded run: three plans, the kept one never worse than the standing plan", () => {
    expect(calm.length).toBeGreaterThan(0);
    expect(PLAN.calmUntil).toBe(study.events.supply_warning.week - 1);
    for (const t of calm) {
      expect(Object.keys(t.scores).sort()).toEqual(["aggressive", "as_planned", "cautious"]);
      expect(t.gain).toBeGreaterThanOrEqual(0);
      expect(t.scores[t.kept]).toBe(Math.max(...Object.values(t.scores)));
    }
    const switched = calm.filter((t) => t.kept !== "as_planned").length;
    expect(text).toContain(`The plan changed in ${switched} of ${calm.length} tested weeks`);
    expect(calm.every((t) => t.week > PLAN.calmUntil)).toBe(true);
    expect(page.match(/data-switched="true"/g)?.length ?? 0).toBe(switched);
  });
  it("shows one tested week with the plan it kept", () => {
    expect(page.match(/data-kept="true"/g)?.length).toBe(1);
    expect(page.match(/data-plan="/g)?.length).toBe(3);
  });
  it("uses the look-ahead the recorded run used", () => {
    const horizon = recordedTrace.weeks.flatMap((w) => w.records).find((r) => r.rationale === "plan_rehearsed")?.inputs.horizon_weeks;
    expect(recordedNumber("rehearsal_horizon_weeks")).toBe(horizon);
    expect(page).not.toContain('data-testid="stale"');
    expect(text).not.toContain("NaN");
  });
  it("keeps the text short", () => {
    // A ratchet set when the page was built (302).
    expect(words(page.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<section[^>]*data-testid="every-message"[\s\S]*?<\/section>/g, " ").replace(/<section[^>]*data-testid="project-evidence"[\s\S]*?<\/section>/g, " ")).length).toBeLessThanOrEqual(315); // +9 with the live step (WP CT21)
  });
});

describe("every message of the recorded run", () => {
  it("shows every message of a week, in order, with every party that spoke", async () => {
    const { messageWeeks, weekExchange } = await import("@/lib/sim/towerSteps");
    const { recordedTrace } = await import("@/lib/sim/demoStoryTrace");
    const { agentConversation } = await import("@/lib/sim/decisionTrace");
    const weeks = messageWeeks(recordedTrace);
    const all = agentConversation(recordedTrace).flatMap((w) => w.entries).filter((x) => x.kind === "message").length;
    expect(weeks.reduce((s, w) => s + w.messages, 0)).toBe(all);
    expect(all).toBeGreaterThan(500);
    for (const w of weeks) {
      const ex = weekExchange(recordedTrace, w.week);
      expect(ex.lines).toHaveLength(w.messages);
      const ids = new Set(ex.lanes.map((l) => l.id));
      for (const l of ex.lines) {
        expect(ids.has(l.from) && ids.has(l.to), `week ${w.week}`).toBe(true);
        expect(l.text, `week ${w.week}`).not.toMatch(/undefined|NaN/);
      }
    }
  });
  it("names every kind of message in plain words, not by its code", async () => {
    const { messageWeeks, weekExchange } = await import("@/lib/sim/towerSteps");
    const { recordedTrace } = await import("@/lib/sim/demoStoryTrace");
    const codes = new Set<string>();
    for (const w of messageWeeks(recordedTrace)) for (const l of weekExchange(recordedTrace, w.week).lines) {
      if (/_|\bcfp\b/.test(l.text)) codes.add(`${l.message.subject}/${l.message.performative}: ${l.text}`);
    }
    expect([...codes]).toEqual([]);
  });
});
