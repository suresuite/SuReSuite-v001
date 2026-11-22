// What happens on screen in each shot of the Simulation Lab video.
//
// The words come from script.md, by shot id. This file holds only the actions. Each shot is independent: a fresh
// page on the Simulation Lab page, its own `setup` (cut from the clip), then `run`. The tour only EXPLAINS: the Lab saves every
// edit at once, so nothing in it clicks an editor on a saved scenario. P12 to P12C work on a NEW scenario made from a stress
// test and are UNTESTED: they need the super user. Read ../README.md (Rules for every video) before changing it.
import { see, share, centre, around, weekBand } from "../common.mjs";

export const startPage = { label: "Simulation Lab", ready: "text=Stress-test experiments" };

// the stage bar: a stage is clicked by its name
const stage = (d, name) => see(d.page.getByText(name, { exact: true }).first());
const cardOf = async (d, title) => d.cardRect(see(d.page.getByText(title, { exact: true })));


// A scenario is chosen with a VISIBLE click in the list (the pointer glides to it), never in a hidden set-up.
const pick = async (d, re) => {
  const item = see(d.page.getByText(re).first());
  await d.click(item);
  await d.beat(1400);
};
// the scenario a stress test makes is named "[Stress] <preset>"; the newest one is listed first, after the baseline
const MCU = /^Microcontroller outa/, PLANT = /^Plant shutdown/, NEW = /^\[Stress\] Single-supplier outage/;
const row = (d, re) => see(d.page.locator("tr").filter({ hasText: re }).first());
const title = (d, re) => see(d.page.getByText(re).first());

// A stage is entered with a visible click that is easy to follow: the stage card is outlined, clicked, and the new window is
// given time to show before anything is explained.
const stageCard = (d, name) => see(d.page.getByRole("button", { name: new RegExp(`^\\d\\s*${name}`) }));
const goStage = async (d, name) => {
  await d.callout(stageCard(d, name), {}, 1100); // the card to click, outlined
  await d.click(stageCard(d, name));
  await d.beat(2200); // the new window
};

/** Pick a saved scenario and open one of its stages, both with visible clicks. */
const open = async (d, scenario, stageName) => {
  await pick(d, scenario);
  await goStage(d, stageName);
};

/** The strategy card of the Recovery playbook (its header is a button; the card is its parent). */
const strategyHeader = (d, name) => see(d.page.getByRole("button", { name: new RegExp(`^${name}`) }));
const strategy = (d, name) => strategyHeader(d, name).locator("xpath=..");

/** The selected effect of the first event ("Lead-time delay" or "Capacity reduction"). */
const currentEffect = async (d) => {
  for (const n of ["Lead-time delay", "Capacity reduction"]) {
    if ((await see(d.page.getByRole("radio", { name: n })).getAttribute("aria-checked").catch(() => null)) === "true") return n;
  }
  return "Lead-time delay";
};


export const shots = {
  P01: {
    async run(d, t) {
      await d.card(t.card, Math.max(7000, t.voiceSec * 1000 + 1500));
    },
  },

  // ── P02 · the five stages ───────────────────────────────────────────────────
  P02: {
    async run(d, t) {
      // the whole bar: the first stage card to the last one (each stage is a button: "1 Setup ...", "5 Compare ...")
      const bar = await around(see(d.page.getByRole("button", { name: /^1\s*Setup/ })), see(d.page.getByRole("button", { name: /^5\s*Compare/ })));
      await d.callout(bar, { ...t.boxes[0], width: 460, side: "below" }, share(t, 1, 8000));
    },
  },

  // ── P03 · scenarios: the whole list card, with its buttons and its row icons ───────────────────────────────────
  P03: {
    async run(d, t) {
      const head = see(d.page.getByText("Scenarios", { exact: true }));
      // the card of the list: the nearest ancestor of its title that is a bordered box taller than the title block
      const box = await head.evaluate((el) => {
        let n = el.parentElement;
        while (n && n.parentElement) {
          const r = n.getBoundingClientRect(), cs = getComputedStyle(n);
          if (r.height > 200 && (parseFloat(cs.borderTopWidth) > 0 || /shadow|card/i.test(n.className))) return { x: r.x, y: r.y, width: r.width, height: r.height };
          n = n.parentElement;
        }
        return null;
      });
      if (!box) throw new Error("the scenarios card was not found");
      await d.callout(box, { ...t.boxes[0], width: 460, side: "right", pad: 4 }, share(t, 1, 8000));
    },
  },

  // ── P04 · model, engine, protocol ───────────────────────────────────────────
  P04: {
    async run(d, t) {
      const model = see(d.page.getByText("Model", { exact: true }).first());
      const unlock = see(d.page.getByRole("button", { name: "Unlock settings" }));
      await d.callout(await around(model, unlock), { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 9000));
    },
  },

  // ── P05 · parameters: the two cards, then the whole Objective card ───────────────────────────────────────────
  P05: {
    async run(d, t) {
      await centre(see(d.page.getByText("Run window", { exact: true })));
      await d.beat(700);
      const cards = [await cardOf(d, "Run window"), await cardOf(d, "Precision")];
      await d.callout(cards, { ...t.boxes[0], width: 480, side: "above" }, share(t, 2, 5000));
      await centre(see(d.page.getByText("Objective", { exact: true })));
      await d.beat(700);
      const x = Math.min(...cards.map((c) => c.x)), right = Math.max(...cards.map((c) => c.x + c.width));
      const o = await around(see(d.page.getByText("Objective", { exact: true })), see(d.page.getByText("Primary KPI", { exact: true })));
      await d.callout({ x, y: o.y, width: right - x, height: o.height }, { ...t.boxes[1], width: 460, side: "above" }, share(t, 2, 5000));
    },
  },

  // ── P06 · the disruption schedule of the Microcontroller outage ────────────────────────────────────────────
  P06: {
    async run(d, t) {
      await open(d, MCU, "Recovery playbook");
      const card = await d.cardRect(see(d.page.getByText("Disruption schedule", { exact: true })));
      await d.callout(card, { ...t.boxes[0], width: 480, side: "above" }, share(t, 1, 9000));
    },
  },

  // ── P06A · the 2 effects, each CLICKED, with the parameters it needs. It edits the saved scenario for a moment and ALWAYS
  //    puts the effect back (in a finally), so the scenario ends as it began. ───────────────────────────────────────────
  P06A: {
    async run(d, t) {
      await open(d, MCU, "Recovery playbook");
      const g = (re) => see(d.page.getByText(re).first());
      const effect = async () => around(g(/^Effect$/), see(d.page.getByRole("radio", { name: "Capacity reduction" })));
      const node = async () => around(g("Disrupted node"), see(d.page.getByRole("combobox", { name: "Disrupted node" })));
      const start = async () => around(g("Disruption event start time"), g(/Week 1.103 of the run/));
      const duration = async () => around(g("Disruption event duration"), g(/^1.52 weeks$/));
      const lost = async () => around(g("Capacity lost"), g(/weekly capacity remains/));
      const radio = (n) => see(d.page.getByRole("radio", { name: n }));
      const original = await currentEffect(d);
      try {
        // 1 · the two effects
        await d.callout(await effect(), { ...t.boxes[0], width: 520, side: "below" }, share(t, 3, 6000));
        // 2 · Capacity reduction: click it; the 4 parameters it needs are outlined
        await d.click(radio("Capacity reduction"));
        await d.beat(1800);
        await d.callout([await node(), await start(), await duration(), await lost()], { ...t.boxes[1], width: 520, side: "above", merge: false, gap: 130 }, share(t, 3, 7500));
        // 3 · Lead-time delay: click it; it needs 3
        await d.click(radio("Lead-time delay"));
        await d.beat(1800);
        await d.callout([await node(), await start(), await duration()], { ...t.boxes[2], width: 520, side: "above", merge: false, gap: 130 }, share(t, 3, 6500));
      } finally {
        if ((await currentEffect(d)) !== original) {
          await radio(original).click();
          await d.beat(1500);
        }
      }
    },
  },

  // ── P06B · the recovery playbook: list, Save as new, Recovery enabled ───────────────────────────────────────
  P06B: {
    async run(d, t) {
      await open(d, MCU, "Recovery playbook");
      const head = see(d.page.getByText("Recovery playbook", { exact: true }).last());
      await centre(head);
      await d.beat(700);
      const top = await around(head, see(d.page.getByRole("button", { name: "Save as new" })));
      const enabled = see(d.page.getByText("Recovery enabled", { exact: true })).locator("xpath=..");
      await d.callout([top, enabled], { ...t.boxes[0], width: 480, side: "above" }, share(t, 1, 8000));
    },
  },

  // ── P06C · the 5 response strategies: each one is CLICKED on, its parameters show, then it is switched off again ──
  P06C: {
    async run(d, t) {
      await open(d, MCU, "Recovery playbook");
      const names = ["Backup supplier", "Safety stock", "Overtime production", "Material reallocation", "Expedite shipments"];
      let on = null;
      try {
        for (let i = 0; i < names.length; i++) {
          const header = strategyHeader(d, names[i]);
          await centre(header);
          await d.beat(600);
          await d.click(header); // switch it on: its parameters appear in the card
          on = names[i];
          await d.beat(1600);
          await centre(strategy(d, names[i]));
          await d.beat(500);
          await d.callout(strategy(d, names[i]), { ...t.boxes[i], width: 540, side: i < 2 ? "below" : "above" }, share(t, 5, 6000));
          await d.click(strategyHeader(d, names[i])); // and off again: the scenario ends as it began
          on = null;
          await d.beat(900);
        }
      } finally {
        if (on) await strategyHeader(d, on).click().catch(() => {});
      }
    },
  },

  // ── P07 · run ───────────────────────────────────────────────────────────────
  P07: {
    async run(d, t) {
      await goStage(d, "Run");
      const vm = see(d.page.getByText(/^Validated Model/).first());
      const pre = see(d.page.getByText("Pre-run check", { exact: true }));
      await d.callout(await around(vm, pre), { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 7000));
    },
  },

  // ── P08 · results: how to read the page ─────────────────────────────────────────────────────────────────────
  P08: {
    async run(d, t) {
      await open(d, MCU, "Results");
      const chip = see(d.page.getByText(/^Monte Carlo result/));
      const kept = see(d.page.getByText(/^Series kept until/));
      await d.callout(await around(chip, kept), { ...t.boxes[0], width: 560, side: "below" }, share(t, 1, 9000));
    },
  },

  // ── P08A · inventory over time, and the weeks of the outage ──────────────────────────────────────────────────
  P08A: {
    async run(d, t) {
      await open(d, MCU, "Results");
      const head = title(d, /^Inventory over time/);
      await centre(head);
      await d.beat(900);
      await d.callout(await d.cardRect(head), { ...t.boxes[0], width: 540, side: "above" }, share(t, 2, 6000));
      await d.callout(await weekBand(head, 75, 83), { ...t.boxes[1], width: 460, side: "above" }, share(t, 2, 6500));
    },
  },

  // ── P08B · capacity utilization ──────────────────────────────────────────────────────────────────────────────
  P08B: {
    async run(d, t) {
      await open(d, MCU, "Results");
      const head = title(d, /^Capacity utilization/);
      await centre(head);
      await d.beat(900);
      await d.callout(await d.cardRect(head), { ...t.boxes[0], width: 540, side: "above" }, share(t, 2, 6000));
      await d.callout(await weekBand(head, 75, 85), { ...t.boxes[1], width: 460, side: "above" }, share(t, 2, 6500));
    },
  },

  // ── P08C · convergence and weekly traces ─────────────────────────────────────────────────────────────────────
  P08C: {
    async run(d, t) {
      await open(d, MCU, "Results");
      const conv = title(d, /^Convergence/);
      await centre(conv);
      await d.beat(900);
      await d.callout(await d.cardRect(conv), { ...t.boxes[0], width: 520, side: "above" }, share(t, 2, 6000));
      const weekly = title(d, /^Weekly traces by replication/);
      await centre(weekly);
      await d.beat(900);
      await d.callout(await d.cardRect(weekly), { ...t.boxes[1], width: 540, side: "above" }, share(t, 2, 7000));
    },
  },

  // ── P08D · the KPI summary: header, first rows, cost and recovery rows ──────────────────────────────────────
  P08D: {
    async run(d, t) {
      await open(d, MCU, "Results");
      const table = see(d.page.locator("table").filter({ hasText: /95%\s*CI/i })); // (see() already takes the first visible one)
      await centre(table);
      await d.beat(900);
      await d.callout(table.locator("thead").first(), { ...t.boxes[0], width: 520, side: "below" }, share(t, 3, 6000));
      // the first rows, hugging them (pad 0) so the rectangle does not cover the header above; the box goes left, over the
      // scenario list, because above it would cover the header
      await d.callout(await around(row(d, /^\s*Fill rate/), row(d, /^\s*Plant capacity utilization/)), { ...t.boxes[1], width: 440, side: "left", pad: -2 }, share(t, 3, 6500));
      const cost = row(d, /^\s*Cost of resilience/);
      await centre(cost);
      await d.beat(700);
      await d.callout([cost, row(d, /^\s*Time to recover/), row(d, /^\s*Time to survive/)], { ...t.boxes[2], width: 440, side: "left", pad: -2 }, share(t, 3, 7000));
    },
  },

  // ── P08E · the plant shutdown: the opposite pattern ──────────────────────────────────────────────────────────
  P08E: {
    async run(d, t) {
      await open(d, PLANT, "Results");
      const head = title(d, /^Inventory over time/);
      await centre(head);
      await d.beat(900);
      await d.callout(await weekBand(head, 69, 77), { ...t.boxes[0], width: 540, side: "above" }, share(t, 1, 9000));
    },
  },

  // ── P09 · compare: the header, then the Fill rate row, then the Cost of resilience row ─────────────────────
  P09: {
    async run(d, t) {
      await goStage(d, "Compare");
      const head = see(d.page.getByText("Scenario comparison", { exact: true }));
      await centre(head);
      await d.beat(900);
      // the header strip: the title and the Baseline and Rank by selectors, across the card
      const h = await head.boundingBox();
      const rank = await see(d.page.getByText("Rank by", { exact: true })).boundingBox();
      const other = await see(d.page.getByText(/other models/i)).boundingBox(); // the last control of the strip, at its right end
      const k = d.scale ?? 1;
      const strip = { x: h.x - 6 * k, y: h.y - 8 * k, width: other.x + other.width + 6 * k - (h.x - 6 * k), height: rank.y + rank.height - h.y + 16 * k };
      await d.callout(strip, { ...t.boxes[0], width: 520, side: "below" }, share(t, 3, 5000));
      const fill = row(d, /^\s*Fill rate/);
      await centre(fill);
      await d.beat(600);
      await d.callout(fill, { ...t.boxes[1], width: 460, side: "below" }, share(t, 3, 4500));
      const cost = row(d, /^\s*Cost of resilience/);
      await centre(cost); // the row is far down the table: bring it to the middle of the screen before outlining it
      await d.beat(600);
      await d.callout(cost, { ...t.boxes[2], width: 460, side: "above" }, share(t, 3, 4500));
    },
  },

  // ── P10 · stress-test experiments: the 2 that run, then the 5 that do not yet ───────────────────────────────
  P10: {
    async run(d, t) {
      await d.click(see(d.page.getByText("Stress-test experiments", { exact: true })));
      await d.beat(2500);
      const sheet = d.page.locator('[data-testid="stress-test-sheet"]');
      const btn = (name) => see(sheet.getByRole("button", { name: new RegExp(`^${name}`) }));
      const working = await around(btn("Single-supplier outage"), btn("Plant shutdown"));
      await d.callout(working, { ...t.boxes[0], width: 440, side: "left" }, share(t, 2, 6500));
      const notYet = await around(btn("Material shortage"), btn("Nexus-node attack"));
      await d.callout(notYet, { ...t.boxes[1], width: 440, side: "left" }, share(t, 2, 6500));
      await d.page.keyboard.press("Escape");
      await d.beat(800);
    },
  },

  // ── P11 · surrogate model ───────────────────────────────────────────────────
  P11: {
    async run(d, t) {
      const card = see(d.page.getByText("Surrogate model", { exact: true }).first());
      await d.callout(await d.cardRect(card), { ...t.boxes[0], width: 440, side: "right" }, share(t, 1, 5000));
      await d.click(card);
      await d.beat(4000);
    },
  },

  // ════════ P12 to P12C · a stress test, step by step, on a NEW scenario. UNTESTED: they need the super user. ════════

  // ── P12 · pick a preset: it creates the scenario ─────────────────────────────────────────────────────────────
  P12: {
    async run(d, t) {
      const stressCount = () => d.page.getByText(NEW).count();
      const before = await stressCount();
      await d.click(see(d.page.getByText("Stress-test experiments", { exact: true })));
      await d.beat(2500);
      const sheet = d.page.locator('[data-testid="stress-test-sheet"]');
      const preset = see(sheet.getByRole("button", { name: /^Single-supplier outage/ }));
      await d.click(preset);
      await sheet.waitFor({ state: "hidden", timeout: 30000 }); // the sheet closes once the scenario is made
      // a scenario named "[Stress] ..." is added to the list (older ones from earlier takes may be there too)
      const t0 = Date.now();
      while ((await stressCount()) <= before) {
        if (Date.now() - t0 > 30000) throw new Error(`no new "[Stress] Single-supplier outage" scenario appeared in the list (there were ${before}, still ${await stressCount()})`);
        await d.page.waitForTimeout(500);
      }
      await d.beat(1500);
      await d.callout(see(d.page.getByText(NEW).first()), { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 6000));
    },
  },

  // ── P12A · both effects on the new scenario ──────────────────────────────────────────────────────────────────
  P12A: {
    async run(d, t) {
      await open(d, NEW, "Recovery playbook");
      await d.click(see(d.page.getByRole("radio", { name: "Capacity reduction" })));
      await d.beat(1500);
      const lost = await around(see(d.page.getByText("Capacity lost", { exact: true })), see(d.page.getByText(/weekly capacity remains/)));
      await d.callout(lost, { ...t.boxes[0], width: 460, side: "above" }, share(t, 2, 6000));
      await d.click(see(d.page.getByRole("radio", { name: "Lead-time delay" })));
      await d.beat(1500);
      await d.callout(see(d.page.getByText(/Deliveries from the node are delayed/)), { ...t.boxes[1], width: 460, side: "below" }, share(t, 2, 5500));
    },
  },

  // ── P12B · two recovery strategies on the new scenario ───────────────────────────────────────────────────────
  P12B: {
    async run(d, t) {
      await open(d, NEW, "Recovery playbook");
      for (const [name, i] of [["Backup supplier", 0], ["Overtime production", 1]]) {
        const header = see(d.page.getByRole("button", { name: new RegExp(`^${name}`) }));
        await centre(header);
        await d.beat(500);
        await d.click(header); // switches the strategy on: its parameters appear
        await d.beat(1500);
        await d.callout(strategy(d, name), { ...t.boxes[i], width: 520, side: i === 0 ? "below" : "above" }, share(t, 2, 5500));
      }
    },
  },

  // ── P12C · run the new scenario ──────────────────────────────────────────────────────────────────────────────
  P12C: {
    async run(d, t) {
      await open(d, NEW, "Run");
      const run = see(d.page.getByRole("button", { name: /^Run$/ }));
      await d.callout(run, { ...t.boxes[0], width: 460, side: "above" }, share(t, 1, 6000));
      await d.click(run);
      // The "Latest run" card shows the run's status as a badge: queued, running, done. Wait for it to go through running and
      // come back to done (an earlier run also says done, so "done" alone proves nothing). The app can refuse a run with a
      // message, and then waiting would only burn minutes: a refusal ends the shot with the app's own words.
      const refusal = d.page.getByText(/does not include Run Simulations|not permitted|isn't enabled for your account|re-validate|Run verification/i);
      const body = () => d.page.evaluate(() => document.body.innerText);
      let started = false;
      const t0 = Date.now();
      for (;;) {
        const txt = await body();
        const busy = /^\s*(QUEUED|RUNNING)\s*$/im.test(txt);
        const done = /^\s*DONE\s*$/im.test(txt);
        if (busy) started = true;
        if (started && !busy && done) break;
        if (!started && Date.now() - t0 > 90000) {
          const why = (await refusal.first().isVisible().catch(() => false)) ? (await refusal.first().innerText()).trim() : "no queued or running status appeared";
          throw new Error(`the run did not start: ${why}`);
        }
        if (Date.now() - t0 > 20 * 60 * 1000) throw new Error("the run did not finish within 20 minutes");
        await d.page.waitForTimeout(2500);
      }
      await d.beat(2500);
    },
  },

  P13: {
    async run(d, t) {
      await d.card(t.card, 6000);
    },
  },
};
