// What happens on screen in each shot of the Supply Chain Policies video.
//
// The words come from script.md, by shot id. This file holds only the actions. Each shot is independent: a fresh
// page on the Policies page, its own `setup` (cut from the clip), then `run`. Part 2 (P10 to P15) writes data and
// is UNTESTED: it needs the super user. Read ../README.md (Rules for every video) before changing it.
import { see, share, centre, around, columnRect } from "../common.mjs";

export const startPage = { label: "Policies", ready: "text=Supply chain policies" };

const tab = (d, name) => see(d.page.getByRole("button", { name, exact: true }));
const stage = (d, name) => see(d.page.getByText(name, { exact: true }));
// a stage card in the stepper: its name and the line under it
const stageCard = async (d, name, sub) => around(stage(d, name), see(d.page.getByText(sub)));
const STAGES = [["Supplier", /lines resolved/], ["Focal plant", /lines? resolved/], ["Customer", /lines? resolved/], ["Run & validate", /evidence complete|done/]];

// A stage or step is a card (a button): "1 Supplier 14 lines resolved", "2 Run simulation 10 replication(s)". Outline the WHOLE card.
const card = (d, name) => see(d.page.getByRole("button", { name: new RegExp(`^\\d\\s*${name}`) }));
const cardsRow = async (d, first, last) => around(card(d, first), card(d, last)); // one rectangle round the whole row of cards
const CELL = 'tbody [role="combobox"]';

export const shots = {
  P01: {
    async run(d, t) {
      await d.card(t.card, Math.max(7000, t.voiceSec * 1000 + 1500));
    },
  },

  // ── P02 · the three tabs ────────────────────────────────────────────────────
  P02: {
    async run(d, t) {
      await d.callout([tab(d, "Policies"), tab(d, "Guide"), tab(d, "Data map")], { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 7000));
    },
  },
  P02A: {
    async run(d, t) {
      await d.callout(tab(d, "Guide"), { ...t.boxes[0], width: 440, align: "end" }, share(t, 1, 5000));
      await d.click(tab(d, "Guide"));
      await d.beat(3500);
    },
  },
  P02B: {
    async run(d, t) {
      await d.callout(tab(d, "Data map"), { ...t.boxes[0], width: 440, align: "end" }, share(t, 1, 5000));
      await d.click(tab(d, "Data map"));
      await d.beat(4500);
    },
  },

  // ── P02C · the Guide, with an example: two answers, then the recommendation (nothing is applied) ────────────
  P02C: {
    async setup(d) {
      await d.click(tab(d, "Guide"));
      await d.beat(2500);
    },
    async run(d, t) {
      const opt = (re) => see(d.page.getByRole("button", { name: re }));
      const q1 = [opt(/^Service level/), opt(/^Total cost/), opt(/^Resilience/), opt(/^Sustainability/)];
      await d.callout(q1, { ...t.boxes[0], width: 440, side: "right" }, share(t, 3, 5000));
      await d.click(opt(/^Resilience/));
      await d.beat(1500);
      const q2 = [opt(/Supplier side feels fragile/), opt(/Plant struggles to keep up/), opt(/Customer service is slipping/)];
      await d.callout(q2, { ...t.boxes[1], width: 440, side: "right" }, share(t, 3, 4500));
      await d.click(opt(/Supplier side feels fragile/));
      await d.beat(1800);
      // the whole recommendation block: from its heading down to the button, across the width of the Guide card
      const head = see(d.page.getByText("Recommendation", { exact: true }));
      const guide = await d.cardRect(head); // the Guide card, for its left and right edges
      const r = await around(head, opt(/Go to supplier stage/));
      const k = d.scale ?? 1;
      const rec = { x: r.x - 4 * k, y: r.y - 6 * k, width: guide.x + guide.width - 12 * k - (r.x - 4 * k), height: r.height + 12 * k };
      await d.callout(rec, { ...t.boxes[2], width: 440, side: "right" }, share(t, 3, 5500));
    },
  },

  // ── P02D · the Data map, first view: the badges, the 6 columns, one example row ─────────────────────────────
  P02D: {
    async setup(d) {
      await d.click(tab(d, "Data map"));
      await d.beat(3500);
    },
    async run(d, t) {
      const legend = await around(see(d.page.getByText(/^The column list is read from/)), see(d.page.getByText("· information", { exact: true }))); // the first one is the legend's
      await d.callout(legend, { ...t.boxes[0], width: 520, side: "below" }, share(t, 3, 6000));
      await d.callout(see(d.page.locator("thead").first()), { ...t.boxes[1], width: 540, side: "below" }, share(t, 3, 6500));
      await d.callout(see(d.page.locator("tbody tr").first()), { ...t.boxes[2], width: 500, side: "below" }, share(t, 3, 5000));
    },
  },

  // ── P02E · the Data map, second view: from uploaded data to the engine ──────────────────────────────────────
  P02E: {
    async setup(d) {
      await d.click(tab(d, "Data map"));
      await d.beat(3000);
    },
    async run(d, t) {
      await d.click(see(d.page.getByRole("button", { name: /Uploaded data/ })));
      await d.beat(3000);
      await d.callout(see(d.page.getByText(/^How every uploaded column reaches/)), { ...t.boxes[0], width: 540, side: "below" }, share(t, 2, 6500));
      const row = (name) => see(d.page.locator("tbody tr").filter({ hasText: new RegExp(`^\\s*${name}`) }));
      await d.callout([row("unit_price"), row("lead_time_unit")], { ...t.boxes[1], width: 520, side: "below" }, share(t, 2, 6000));
    },
  },

  // ── P03 · model setup ───────────────────────────────────────────────────────
  P03: {
    async run(d, t) {
      const title = see(d.page.getByText("Model setup", { exact: true }));
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 520, side: "below" }, share(t, 1, 8000));
    },
  },
  P03B: {
    async run(d, t) {
      const save = see(d.page.getByRole("button", { name: "Save model version" }));
      const history = see(d.page.getByRole("button", { name: /^History/ }));
      await d.callout([save, history], { ...t.boxes[0], width: 420, align: "end" }, share(t, 1, 7000));
    },
  },

  // ── P04 · the four stages ───────────────────────────────────────────────────
  P04: {
    async run(d, t) {
      await d.callout(await cardsRow(d, "Supplier", "Run & validate"), { ...t.boxes[0], width: 460, side: "below" }, share(t, 1, 8000));
    },
  },

  // ── P05 · the supplier stage ────────────────────────────────────────────────
  P05: {
    async run(d, t) {
      const tree = see(d.page.getByRole("button", { name: "BOM tree", exact: true }));
      const flat = see(d.page.getByRole("button", { name: "flat", exact: true }));
      await d.callout([tree, flat], { ...t.boxes[0], width: 440, side: "below" }, share(t, 1, 6500));
      await d.click(flat);
      await d.beat(2200);
      await d.click(tree);
      await d.beat(1500);
    },
  },
  P05B: {
    async run(d, t) {
      // the three group buttons above the grid (the page writes "Sourcing" and shows it in capitals; the grid's own
      // group headers say the same words lower down, so take the match nearest the top)
      const g = async (n) => {
        const all = d.page.getByText(new RegExp(`^${n}\\b`, "i"));
        let best = null;
        for (let i = 0; i < (await all.count()); i++) {
          const b = await all.nth(i).boundingBox();
          if (b && (await all.nth(i).isVisible()) && (!best || b.y < best.b.y)) best = { loc: all.nth(i), b };
        }
        if (!best) throw new Error(`group button ${n} not found`);
        return best.loc;
      };
      await d.callout([await g("Sourcing"), await g("Inventory"), await g("Transport")], { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 8000));
    },
  },
  P05C: {
    async run(d, t) {
      const first = see(d.page.getByText(/from project data/));
      const last = see(d.page.getByText("edited", { exact: true }));
      await d.callout(await around(first, last), { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 7000));
    },
  },

  // ── P05D · the supplier stage's policies: two dropdowns opened and closed (nothing is chosen) ───────────────
  P05D: {
    async setup(d) {
      await d.click(see(d.page.getByRole("button", { name: "M-MCU", exact: true }))); // opens its 2 lines
      await d.beat(1500);
    },
    async run(d, t) {
      const line = d.page.locator("tr").filter({ hasText: /S-MCU(?!2)/ }).first();
      const policy = see(line.locator('[role="combobox"]').nth(1)); // the inventory policy type (a CSS lookup: while a list is open the page hides the rest from role queries)
      await d.click(policy);
      await d.beat(1200);
      await d.callout([policy, see(d.page.getByRole("listbox"))], { ...t.boxes[0], width: 500, side: "left" }, share(t, 2, 7000));
      await d.page.keyboard.press("Escape");
      await d.beat(800);
      const shape = see(line.locator('[role="combobox"]').nth(0)); // the lead-time shape
      await d.click(shape);
      await d.beat(1200);
      await d.callout([shape, see(d.page.getByRole("listbox"))], { ...t.boxes[1], width: 460, side: "below" }, share(t, 2, 6000));
      await d.page.keyboard.press("Escape");
      await d.beat(700);
    },
  },

  // ── P06 · the focal plant: its three key columns, each outlined from its header to its value ───────────────
  P06: {
    async run(d, t) {
      await d.click(stage(d, "Focal plant"));
      await d.beat(2500);
      const cols = [await columnRect(d, /sell pri/i), await columnRect(d, /prod\. cap/i), await columnRect(d, /prod\. lea/i)];
      await d.callout(cols, { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 8000));
    },
  },

  // ── P06B · the plant's policies: a dropdown opened and closed (nothing is chosen) ─────────────────────────
  P06B: {
    async setup(d) {
      await d.click(stage(d, "Focal plant"));
      await d.beat(2500);
    },
    async run(d, t) {
      const shape = see(d.page.locator(CELL).first()); // the production lead-time shape
      await d.click(shape);
      await d.beat(1200);
      await d.callout([shape, see(d.page.getByRole("listbox"))], { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 8000));
      await d.page.keyboard.press("Escape");
      await d.beat(700);
    },
  },

  // ── P07 · the customers: the fulfilment and the demand columns ─────────────────────────────────────────────
  P07: {
    async run(d, t) {
      await d.click(stage(d, "Customer"));
      await d.beat(2500);
      const fulfil = [await columnRect(d, /sourcing firm/i), await columnRect(d, /backor/i), await columnRect(d, /priority/i)];
      await d.callout(fulfil, { ...t.boxes[0], width: 460, side: "below" }, share(t, 2, 5000));
      const demand = [await columnRect(d, /demand mode/i), await columnRect(d, /distribution/i)];
      await d.callout(demand, { ...t.boxes[1], width: 460, side: "below" }, share(t, 2, 5000));
    },
  },

  // ── P07B · the customers' policies: the distribution list opened and closed ──────────────────────────────
  P07B: {
    async setup(d) {
      await d.click(stage(d, "Customer"));
      await d.beat(2500);
    },
    async run(d, t) {
      const dist = see(d.page.locator("tbody [role='combobox']").last()); // the demand distribution
      await d.click(dist);
      await d.beat(1200);
      await d.callout([dist, see(d.page.getByRole("listbox"))], { ...t.boxes[0], width: 520, side: "left" }, share(t, 1, 9000)); // left: above would cover the table header
      await d.page.keyboard.press("Escape");
      await d.beat(700);
    },
  },

  // ── P08 · the grid toolbar (nothing is pressed) ─────────────────────────────
  P08: {
    async run(d, t) {
      const b = (name) => see(d.page.getByRole("button", { name }));
      await d.callout([b(/^Excel/), b("Apply prefill"), b(/^Reset overrides/), b("Save changes")], { ...t.boxes[0], width: 420, align: "end", side: "below" }, share(t, 1, 7000));
    },
  },

  // ── P09 · run and validate ──────────────────────────────────────────────────
  P09: {
    async run(d, t) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2500);
      // the four steps are one row of cards: outline the whole row, card edge to card edge
      const steps = await cardsRow(d, "Verification", "Validation");
      await d.callout(steps, { ...t.boxes[0], width: 480, side: "below" }, share(t, 1, 8000));
    },
  },

  // ════════════════ Part 2 · the workflow. UNTESTED: it needs the super user and writes data. ════════════════

  // ── P10 · raise a safety stock ──────────────────────────────────────────────
  P10: {
    async run(d, t) {
      const open = see(d.page.getByRole("button", { name: "M-MCU", exact: true }));
      await d.click(open); // opens its 2 lines
      await d.beat(1500);
      await d.callout(open, { ...t.boxes[0], width: 460, side: "below" }, share(t, 1, 6000));
      // The Safety stock cell of the first M-MCU line (S-MCU). Its input is labelled by where its value came from ("Bundle default"),
      // so it is found as the input right after the "Where did Safety stock ... come from?" button of that line.
      const line = d.page.locator("tr").filter({ hasText: /S-MCU(?!2)/ }).first();
      const cell = line.locator('button[aria-label^="Where did Safety stock"]').locator("xpath=following::input[1]");
      await d.click(cell);
      await cell.fill("28");
      await cell.press("Tab");
      await d.beat(1200);
      await d.click(see(d.page.getByRole("button", { name: "Save changes" })));
      await d.beat(2500);
    },
  },

  // ── P11 · verification ──────────────────────────────────────────────────────
  P11: {
    async setup(d) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2500);
    },
    async run(d, t) {
      await d.click(see(d.page.getByRole("button", { name: "Run checks" })));
      await d.beat(4000);
      await d.callout(card(d, "Verification"), { ...t.boxes[0], width: 440, side: "below" }, share(t, 1, 6000));
    },
  },

  // ── P12 · run the simulation ────────────────────────────────────────────────
  P12: {
    async setup(d) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2000);
      // A run is refused ("Run verification with no blockers first") until the checks have been run on THIS page, and every
      // shot starts on a fresh one. So run the checks here (the viewer never sees it), then open step 2.
      await d.click(see(d.page.getByRole("button", { name: "Run checks" })));
      await d.beat(5000);
      await d.click(stage(d, "Run simulation"));
      await d.beat(1500);
    },
    async run(d, t) {
      // Step 2 opens on "Single run"; the replications are on the "Multiple runs" tab
      await d.click(see(d.page.getByText("Multiple runs", { exact: true })));
      await d.beat(1500);
      const run = see(d.page.getByRole("button", { name: /(Re-)?[Rr]un replications/ }));
      await d.reveal(run); // it sits below the KPI list
      await d.callout(run, { ...t.boxes[0], width: 440, side: "right" }, share(t, 1, 6000));
      // A new run shows up in the Run queue as one more DONE row when it finishes (the "Done" filter tab is counted too, which
      // does not matter: only the change does). The app can also refuse to start a run (a toast), and then waiting would only
      // burn minutes and report success, so a refusal ends the shot with the app's own words.
      const done = d.page.getByText(/^done$/i);
      const refusal = d.page.getByText(/Run verification with no blockers first|does not include Run Simulations|isn't enabled for your account/i);
      const doneBefore = await done.count();
      await d.click(run);
      const started = Date.now();
      for (;;) {
        if (await refusal.first().isVisible().catch(() => false)) throw new Error(`the run was refused: ${(await refusal.first().innerText()).trim()}`);
        if ((await done.count()) > doneBefore) break; // finished
        if (Date.now() - started > 15 * 60 * 1000) throw new Error("the run did not finish within 15 minutes");
        await d.page.waitForTimeout(2000);
      }
      await d.beat(2500);
    },
  },

  // ── P13 · warm-up ───────────────────────────────────────────────────────────
  P13: {
    async setup(d) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2000);
      await d.click(stage(d, "Warm-up detection")); // the step cards are buttons ("Continue" stays disabled until the checks have run)
      await d.beat(1500);
    },
    async run(d, t) {
      await d.click(see(d.page.getByRole("button", { name: /Auto-detect/ })));
      await d.beat(4000);
      await d.callout(card(d, "Warm-up detection"), { ...t.boxes[0], width: 440, side: "below" }, share(t, 1, 6000));
      await d.click(see(d.page.getByRole("button", { name: /Apply to validation/ })));
      await d.beat(1500);
    },
  },

  // ── P14 · validation ────────────────────────────────────────────────────────
  P14: {
    async setup(d) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2000);
      await d.click(stage(d, "Validation")); // the step card (see P13)
      await d.beat(1500);
    },
    async run(d, t) {
      // the two observed-data files from scripts/demo_project/empirical/ (paths are relative to the repository root)
      const inputs = d.page.locator('input[type="file"]');
      await inputs.nth(0).setInputFiles("scripts/demo_project/empirical/fill_rate_pct.csv");
      await inputs.nth(1).setInputFiles("scripts/demo_project/empirical/max_backlog_units.csv");
      await d.beat(1500);
      await d.click(see(d.page.getByRole("button", { name: /Run validation/ })));
      await d.beat(5000);
      await d.callout(card(d, "Validation"), { ...t.boxes[0], width: 460, side: "below" }, share(t, 1, 7000));
    },
  },

  // ── P15 · save the Validated Model ──────────────────────────────────────────
  P15: {
    async setup(d) {
      await d.click(stage(d, "Run & validate"));
      await d.beat(2000);
      await d.click(stage(d, "Validation"));
      await d.beat(1500);
      const inputs = d.page.locator('input[type="file"]');
      await inputs.nth(0).setInputFiles("scripts/demo_project/empirical/fill_rate_pct.csv");
      await inputs.nth(1).setInputFiles("scripts/demo_project/empirical/max_backlog_units.csv");
      await d.click(see(d.page.getByRole("button", { name: /Run validation/ })));
      await d.beat(5000);
    },
    async run(d, t) {
      const save = see(d.page.getByRole("button", { name: /Save Validated Model/ }));
      await d.callout(save, { ...t.boxes[0], width: 460, side: "above" }, share(t, 1, 6000));
      await d.click(save);
      await d.beat(3000);
    },
  },

  P16: {
    async run(d, t) {
      await d.card(t.card, 6000);
    },
  },
};
