// What happens on screen in each shot of the Firm-Level Network video.
//
// The words (boxes, cards, voice) are NOT here: they come from script.md, by shot id. This file holds only the actions.
// Each shot is independent: a fresh page on the Firm-Level page, its own `setup` (cut from the clip), then `run`.
// Read ../README.md (Rules for every video) before changing it.
import { see, share, centre, around, graphNode, present, dialog, openDialogOn, setWeekAndDuration, sidebarRow } from "../common.mjs";

/** The video starts on this page (the sidebar entry); `ready` says the graph has loaded. */
export const startPage = { label: "Firm-Level", ready: ".react-flow__node" };

const AURELIA = "Aurelia Wafer Foundry";
const detailsTitle = (d) => see(d.page.getByText("Firm details", { exact: true }));
const focusButton = (d) => see(d.page.getByRole("button", { name: /^(Focus connections|Show all)$/ }));
const toolSearch = (d) => see(d.page.getByRole("button", { name: "Search", exact: true }));
const toolAnalytics = (d) => see(d.page.getByRole("button", { name: "Analytics", exact: true }));
const toolRecalc = (d) => see(d.page.getByRole("button", { name: "Recalculate prominence" }));
const toolMap = (d) => see(d.page.getByRole("button", { name: /^(Map view|Network view)$/ }));
const toolRefresh = (d) => see(d.page.getByRole("button", { name: "Refresh data" }));
const card = async (d, title) => d.cardRect(see(d.page.getByText(title, { exact: true })));

export const shots = {
  P01: {
    async run(d, t) {
      await d.card(t.card, Math.max(7000, t.voiceSec * 1000 + 1500));
    },
  },

  // ── P02 · the tiers ─────────────────────────────────────────────────────────
  P02: {
    async run(d, t) {
      const first = await see(d.page.getByText("Manufacturing Plant", { exact: true })).boundingBox();
      const last = await see(d.page.getByText(/^Tier 3\s*Suppliers$/)).boundingBox();
      const count = await see(d.page.getByText("12", { exact: true }).first()).boundingBox().catch(() => null);
      const right = (count ? count.x + count.width : last.x + last.width) + 14;
      const legend = { x: first.x - 22, y: first.y - 7, width: right - (first.x - 22), height: first.height + 14 };
      await d.glideTo(see(d.page.getByText("Manufacturing Plant", { exact: true })));
      await d.callout(legend, { ...t.boxes[0], width: 460 }, share(t, 1, 8000));
    },
  },

  // ── P02A to P02D · what each tier is: a few firms of the tier outlined, one box each ─────────────────────────
  P02A: {
    async run(d, t) {
      const names = await present(d, ["Kestrel Microsystems", "Lumora Circuit Works", "Orrin Semiconductor"]);
      await d.callout(names.map((n) => graphNode(d, n)), { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 8000));
    },
  },
  P02B: {
    async run(d, t) {
      const names = await present(d, ["Aurelia Wafer Foundry", "Corvane Laminates", "Gulfline Resins"]);
      await d.callout(names.map((n) => graphNode(d, n)), { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 8000));
    },
  },
  P02C: {
    async run(d, t) {
      const names = await present(d, ["Nagano Silicon Boules", "Calama Copper Cathode", "Baytown Olefins"]);
      await d.callout(names.map((n) => graphNode(d, n)), { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 8000));
    },
  },
  P02D: {
    async run(d, t) {
      // the chain, plant to raw material: four firms, one rectangle each
      const names = await present(d, ["Stuttgart Control Systems", "Kestrel Microsystems", "Aurelia Wafer Foundry", "Nagano Silicon Boules"]);
      await d.callout(names.map((n) => graphNode(d, n)), { ...t.boxes[0], width: 480, side: "right" }, share(t, 1, 9000));
    },
  },

  // ── P03 · the four tiles ────────────────────────────────────────────────────
  P03: {
    async run(d, t) {
      const tile = (label) => see(d.page.getByText(label, { exact: true })).locator("xpath=..");
      await d.glideTo(tile("Firms"));
      await d.callout([tile("Firms"), tile("Connections"), tile("Tiers"), tile("Peak prominence")], { ...t.boxes[0], width: 400 }, share(t, 1, 7000));
    },
  },

  // ── P03B · the analysis status ──────────────────────────────────────────────
  P03B: {
    async run(d, t) {
      const chip = see(d.page.getByText(/^Firm graph v/));
      const badge = see(d.page.getByText("Analysis current"));
      await d.glideTo(chip);
      await d.callout([chip, badge], { ...t.boxes[0], width: 520 }, share(t, 1, 8000));
    },
  },

  // ── P04 · firm details ──────────────────────────────────────────────────────
  P04: {
    async run(d, t) {
      await d.click(graphNode(d, AURELIA));
      await d.beat(900);
      await d.callout(await around(detailsTitle(d), focusButton(d)), { ...t.boxes[0], width: 420, side: "left" }, share(t, 1, 7000));
    },
  },

  // ── P04B · focus connections ────────────────────────────────────────────────
  P04B: {
    async setup(d) {
      await d.click(graphNode(d, AURELIA));
      await d.beat(900);
    },
    async run(d, t) {
      await d.callout(focusButton(d), { ...t.boxes[0], width: 420, side: "left" }, share(t, 2, 4200)); // explained first
      await d.click(focusButton(d)); // then shown
      await d.beat(2200);
      await d.callout(graphNode(d, AURELIA), { ...t.boxes[1], width: 440 }, share(t, 2, 4200));
    },
  },

  // ── P05 · the toolbar: an overview first ────────────────────────────────────
  P05: {
    async run(d, t) {
      await d.callout([toolSearch(d), toolAnalytics(d), toolRecalc(d), toolMap(d), toolRefresh(d)], { ...t.boxes[0], width: 400, align: "start" }, share(t, 1, 7000));
    },
  },

  // ── P05A · Search ───────────────────────────────────────────────────────────
  P05A: {
    async run(d, t) {
      await d.callout(toolSearch(d), { ...t.boxes[0], width: 340, align: "end" }, share(t, 3, 3600));
      await d.click(toolSearch(d));
      await d.beat(500);
      await d.page.keyboard.type("Aurelia", { delay: 180 });
      await d.beat(700);
      const field = see(d.page.getByRole("combobox", { name: /Find a/ }));
      const list = see(d.page.getByRole("listbox"));
      await d.callout([field, list], { ...t.boxes[1], width: 400 }, share(t, 3, 3600));
      await d.click(see(d.page.getByRole("option").filter({ hasText: "Aurelia" })));
      await d.beat(1600);
      const details = await around(detailsTitle(d), focusButton(d));
      await d.callout([graphNode(d, AURELIA), details], { ...t.boxes[2], width: 420 }, share(t, 3, 3600));
    },
  },

  // ── P05B · Recalculate prominence (outlined, never pressed) ─────────────────
  P05B: {
    async run(d, t) {
      await d.callout(toolRecalc(d), { ...t.boxes[0], width: 420, align: "end" }, share(t, 1, 7000));
    },
  },

  // ── P05C · Analytics button ─────────────────────────────────────────────────
  P05C: {
    async run(d, t) {
      await d.callout(toolAnalytics(d), { ...t.boxes[0], width: 420, align: "end" }, share(t, 1, 4500));
      await d.click(toolAnalytics(d));
      await d.beat(1500);
      await centre(see(d.page.getByText("Prominence statistics", { exact: true })));
      await d.beat(3000);
    },
  },

  // ── P06 · prominence statistics ─────────────────────────────────────────────
  P06: {
    async setup(d) {
      await d.click(toolAnalytics(d));
      await d.beat(2500);
    },
    async run(d, t) {
      const title = see(d.page.getByText("Prominence statistics", { exact: true }));
      await centre(title);
      await d.beat(700);
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 460, side: "above" }, share(t, 1, 8000));
    },
  },

  // ── P06B · industries and countries ─────────────────────────────────────────
  P06B: {
    async setup(d) {
      await d.click(toolAnalytics(d));
      await d.beat(2500);
    },
    async run(d, t) {
      await centre(see(d.page.getByText("Industry breakdown", { exact: true })));
      await d.beat(700);
      await d.callout([await card(d, "Industry breakdown"), await card(d, "Geographic concentration")], { ...t.boxes[0], width: 520, side: "above" }, share(t, 1, 8000));
    },
  },

  // ── P06C · tiers and revenue ────────────────────────────────────────────────
  P06C: {
    async setup(d) {
      await d.click(toolAnalytics(d));
      await d.beat(2500);
    },
    async run(d, t) {
      await centre(see(d.page.getByText("Tier composition", { exact: true })));
      await d.beat(700);
      await d.callout([await card(d, "Tier composition"), await card(d, "Revenue coverage")], { ...t.boxes[0], width: 520, side: "above" }, share(t, 1, 8000));
    },
  },

  // ── P07 · single-source exposure ────────────────────────────────────────────
  P07: {
    async setup(d) {
      await d.click(toolAnalytics(d));
      await d.beat(2500);
    },
    async run(d, t) {
      const title = see(d.page.getByText("Single-source exposure", { exact: true }));
      await centre(title);
      await d.beat(700);
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 480, side: "above" }, share(t, 1, 9000));
    },
  },

  // ── P08 · top firms by revenue ──────────────────────────────────────────────
  P08: {
    async setup(d) {
      await d.click(toolAnalytics(d));
      await d.beat(2500);
    },
    async run(d, t) {
      const title = see(d.page.getByText("Top firms by revenue", { exact: true }));
      await centre(title);
      await d.beat(700);
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 420, side: "right" }, share(t, 1, 7000));
    },
  },

  // ── P09 · follow a shared dependency ────────────────────────────────────────
  P09: {
    async run(d, t) {
      await d.click(toolSearch(d));
      await d.beat(500);
      await d.page.keyboard.type("Aurelia", { delay: 150 });
      await d.beat(600);
      await d.click(see(d.page.getByRole("option").filter({ hasText: "Aurelia" })));
      await d.beat(1200);
      await d.click(focusButton(d));
      await d.beat(2200);
      const tier1 = await present(d, ["Kestrel Microsystems", "Orrin Semiconductor", "Dorado Sensor Tech"]);
      const targets = [graphNode(d, AURELIA), ...tier1.map((n) => graphNode(d, n))];
      await d.callout(targets, { ...t.boxes[0], width: 420 }, share(t, 1, 8000));
    },
  },

  // ── P10 · disrupt a supplier: a Tier 1 firm is the chain's supplier; a deep-tier firm cannot be disrupted ──────
  P10: {
    async run(d, t) {
      await openDialogOn(d, graphNode(d, "Kestrel Microsystems"));
      const dlg = dialog(d.page);
      await d.callout(see(dlg.getByText("Selected on the map")).locator("xpath=.."), { ...t.boxes[0], width: 480, side: "right" }, share(t, 1, 8000));
    },
  },

  // ── P11 · effect, start and duration ────────────────────────────────────────
  P11: {
    async setup(d) {
      await openDialogOn(d, graphNode(d, "Kestrel Microsystems"));
    },
    async run(d, t) {
      const dlg = dialog(d.page);
      await d.click(see(dlg.getByRole("radio", { name: "Capacity reduction" })));
      await d.beat(500);
      await d.callout(see(dlg.getByText("Capacity lost")).locator("xpath=.."), { ...t.boxes[0], width: 420 }, share(t, 3));
      await d.click(see(dlg.getByRole("radio", { name: "Lead-time delay" })));
      await d.beat(500);
      await d.callout(see(dlg.getByText("Deliveries from the node are delayed until the event ends.")), { ...t.boxes[1], width: 420 }, share(t, 3));
      await setWeekAndDuration(d, "20", "6");
      await d.callout([see(dlg.locator("#disruption-start")), see(dlg.locator("#disruption-duration"))], { ...t.boxes[2], width: 420 }, share(t, 3));
    },
  },

  // ── P12 · save the scenario (creates a real scenario: needs the super user) ──
  P12: {
    async setup(d) {
      await openDialogOn(d, graphNode(d, "Kestrel Microsystems"));
      const dlg = dialog(d.page);
      await d.click(see(dlg.getByRole("radio", { name: "Lead-time delay" })));
      await setWeekAndDuration(d, "20", "6");
    },
    async run(d, t) {
      const dlg = dialog(d.page);
      await d.callout(see(dlg.getByText("saves to new scenario")).locator("xpath=.."), { ...t.boxes[0], width: 420 }, share(t, 2));
      if (d.signedIn) {
        await d.click(see(dlg.getByRole("button", { name: "Create scenario with event" })));
        const toast = d.page.locator("[data-sonner-toast]").first();
        await toast.waitFor({ timeout: 15000 });
        await d.callout(await sidebarRow(d, "Simulation Lab"), { ...t.boxes[1], width: 400, side: "right" }, share(t, 2));
      } else {
        console.warn("P12: not signed in, so the scenario is not created (the dialog is cancelled)");
        await d.click(see(dlg.getByRole("button", { name: "Cancel" })));
        await d.beat(1200);
      }
    },
  },

  // ── P13 · Map view button ───────────────────────────────────────────────────
  P13: {
    scale: 1, // a Mapbox map: recorded at 1080p (see lib.mjs), scaled up when encoded
    async run(d, t) {
      await d.callout(toolMap(d), { ...t.boxes[0], width: 420, align: "end" }, share(t, 1, 4500));
      await d.click(toolMap(d));
      await d.beat(6000);
    },
  },

  // ── P13A · the tiers on the map: the legend, and a tier switched off and on ──────────────────────────────────
  P13A: {
    scale: 1, // a Mapbox map: recorded at 1080p (see lib.mjs), scaled up when encoded
    async setup(d) {
      await d.click(toolMap(d));
      await d.page.waitForSelector(".mapboxgl-marker", { timeout: 30000 });
      await d.beat(6000);
    },
    async run(d, t) {
      const legend = await around(see(d.page.getByText("Legend", { exact: true })), see(d.page.getByText(/Fill: the tier/)));
      await d.callout(legend, { ...t.boxes[0], width: 480, side: "left" }, share(t, 2, 6000));
      const tier3 = see(d.page.getByLabel("Show Tier 3 suppliers"));
      await d.click(tier3); // hidden
      await d.beat(2500);
      await d.click(tier3); // and back
      await d.beat(1800);
    },
  },

  // ── P13B · the lite map ──────────────────────────────────────────────────────────────────────────────────────
  P13B: {
    scale: 1,
    async setup(d) {
      await d.click(toolMap(d));
      await d.page.waitForSelector(".mapboxgl-marker", { timeout: 30000 });
      await d.beat(6000);
    },
    async run(d, t) {
      const lite = see(d.page.getByRole("button", { name: "Lite map" }));
      await d.callout(lite, { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 7000));
      await d.click(lite);
      await d.beat(3500); // the pins group into clusters
      // the biggest cluster: found through the development hook (a dev server), then clicked like a person would
      const at = await d.page.evaluate(() => {
        const m = window.__suresuiteMap;
        if (!m) return null;
        const c = m.queryRenderedFeatures({ layers: ["lite-clusters"] }).sort((a, b) => b.properties.point_count - a.properties.point_count)[0];
        if (!c) return null;
        const pt = m.project(c.geometry.coordinates), r = m.getCanvas().getBoundingClientRect();
        return { x: r.x + pt.x - 4, y: r.y + pt.y - 4, width: 8, height: 8 };
      });
      if (at) {
        await d.click(at);
        await d.beat(3500); // it zooms in and splits
      } else {
        console.warn("P13B: no cluster to click (not a development server?)");
      }
    },
  },

  // ── P14 · thank you ─────────────────────────────────────────────────────────
  P14: {
    async run(d, t) {
      await d.card(t.card, 6000);
    },
  },
};
