// What happens on screen in each shot of the Product-Level Network video.
//
// The words (boxes, cards, voice) are NOT here: they come from script.md, by shot id. This file holds only
// the actions. Each shot is independent: it starts from a fresh page, does its own `setup` (cut from the
// clip), and then `run`. That is what lets one shot be recorded again without touching the others.
import { see } from "../lib.mjs";

/** How long each of `n` boxes stays: the shot's voice-over, shared out, but never rushed. */
const share = (t, n = t.boxes.length, min = 3600) => Math.max(min, (t.voiceSec * 1000) / Math.max(1, n) - 700);

// the four toolbar buttons
const toolLabels = (d) => see(d.page.locator('button[aria-label="Hide labels"], button[aria-label="Show labels"]'));
const toolSearch = (d) => see(d.page.getByRole("button", { name: "Search", exact: true }));
const toolAnalytics = (d) => see(d.page.getByRole("button", { name: "Analytics", exact: true }));
const toolMap = (d) => see(d.page.getByRole("button", { name: /^(Map view|Network view)$/ }));

const node = (page, name) => see(page.getByText(name, { exact: false }));
const addEvent = (page) => see(page.getByRole("button", { name: "Add disruption event" }));
const dialog = (page) => page.locator('[role="dialog"]').first();

/** Scroll so the target is in the middle of the screen (the footer bar and the page header never hide it). */
const centre = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

/** The whole row of a sidebar item (its label is only a small part of it). */
async function sidebarRow(d, label) {
  const b = await see(d.page.getByText(label, { exact: true })).boundingBox();
  return { x: 12, y: b.y - 8, width: 166, height: b.height + 16 };
}

/** The rectangle around several things (a card made of a title and a button, say). */
async function around(...locators) {
  const bs = await Promise.all(locators.map((l) => l.boundingBox()));
  const x1 = Math.min(...bs.map((b) => b.x)), y1 = Math.min(...bs.map((b) => b.y));
  const x2 = Math.max(...bs.map((b) => b.x + b.width)), y2 = Math.max(...bs.map((b) => b.y + b.height));
  return { x: x1 - 8, y: y1 - 8, width: x2 - x1 + 16, height: y2 - y1 + 16 };
}

/** Select a supplier and open the disruption dialog (set-up for the dialog shots). */
async function openDialog(d, name = "S-CONN") {
  await d.click(node(d.page, name));
  await d.beat(500);
  await d.click(addEvent(d.page));
  await d.page.waitForSelector('[role="dialog"]');
  await d.beat(900);
}

async function setWeekAndDuration(d, week = "20", duration = "6") {
  const dlg = dialog(d.page);
  const start = dlg.locator("#disruption-start");
  await start.fill(week);
  await start.press("Tab");
  const dur = dlg.locator("#disruption-duration");
  await dur.fill(duration);
  await dur.press("Tab");
  await d.beat(400);
}

export const shots = {
  // ── P01 · title card ────────────────────────────────────────────────────────
  P01: {
    async run(d, t) {
      await d.card(t.card, Math.max(7000, t.voiceSec * 1000 + 1500));
    },
  },

  // ── P02 · the four stages ───────────────────────────────────────────────────
  P02: {
    async run(d, t) {
      const sup = await see(d.page.getByText("Supplier", { exact: true })).boundingBox();
      const cus = await see(d.page.getByText("Customer", { exact: true })).boundingBox();
      const legend = { x: sup.x - 12, y: sup.y - 7, width: cus.x + cus.width + 46 - (sup.x - 12), height: sup.height + 14 };
      await d.glideTo(see(d.page.getByText("Supplier", { exact: true })));
      await d.callout(legend, { ...t.boxes[0], width: 420 }, share(t));
    },
  },

  // ── P03 · flow volume ───────────────────────────────────────────────────────
  P03: {
    async run(d, t) {
      const label = see(d.page.getByText("780", { exact: true }));
      await d.glideTo(label);
      await d.callout(label, { ...t.boxes[0], width: 400 }, share(t));
    },
  },

  // ── P04 · summary tiles ─────────────────────────────────────────────────────
  P04: {
    async run(d, t) {
      const nodesTile = see(d.page.getByText("Nodes", { exact: true })).locator("xpath=..");
      const edgesTile = see(d.page.getByText("Edges", { exact: true })).locator("xpath=..");
      const single = see(d.page.getByText("Single-source %")).locator("xpath=..");
      await d.glideTo(nodesTile);
      await d.callout([nodesTile, edgesTile], { ...t.boxes[0], width: 380 }, share(t));
      await d.callout(single, { ...t.boxes[1], width: 380 }, share(t));
    },
  },

  // ── P05 · node details ──────────────────────────────────────────────────────
  P05: {
    async run(d, t) {
      await d.click(node(d.page, "S-PCB"));
      await d.beat(900);
      await d.callout(
        await around(see(d.page.getByText("Node details")), see(d.page.getByRole("button", { name: "Focus supply path" }))),
        { ...t.boxes[0], width: 400 },
        share(t),
      );
    },
  },

  // ── The toolbar: an overview first, then each button explained and demonstrated ──
  P06: {
    async run(d, t) {
      await d.callout(
        [toolLabels(d), toolSearch(d), toolAnalytics(d), toolMap(d)],
        { ...t.boxes[0], width: 400, align: "end" },
        share(t, 1, 7000),
      );
    },
  },

  P06A: {
    async run(d, t) {
      await d.callout(toolLabels(d), { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 4500)); // explained first
      await d.click(toolLabels(d)); // then shown: the volumes go
      await d.beat(1800);
      await d.click(toolLabels(d)); // and come back
      await d.beat(1200);
    },
  },

  P06B: {
    async run(d, t) {
      await d.callout(toolSearch(d), { ...t.boxes[0], width: 340, align: "end" }, share(t, 3, 3600));
      await d.click(toolSearch(d));
      await d.beat(500);
      await d.page.keyboard.type("S-FA", { delay: 180 }); // the field is focused as soon as it opens
      await d.beat(700);
      const field = see(d.page.getByRole("combobox", { name: "Find a node" }));
      const list = see(d.page.getByRole("listbox"));
      await d.callout([field, list], { ...t.boxes[1], width: 400 }, share(t, 3, 3600));
      await d.click(see(d.page.getByRole("option").filter({ hasText: "S-FAST" })));
      await d.beat(1600); // the graph centres on the node
      const inGraph = see(d.page.locator(".react-flow__node").filter({ hasText: "S-FAST" }));
      const details = await around(see(d.page.getByText("Node details")), see(d.page.getByRole("button", { name: "Focus supply path" })));
      await d.callout([inGraph, details], { ...t.boxes[2], width: 420 }, share(t, 3, 3600));
    },
  },

  P06C: {
    async run(d, t) {
      await d.callout(toolAnalytics(d), { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 4500));
      await d.click(toolAnalytics(d));
      await d.beat(1500);
      await centre(see(d.page.getByText(/Supplier volume and material spread/)));
      await d.beat(3000);
    },
  },

  P06D: {
    scale: 1, // a Mapbox map: recorded at 1080p (see lib.mjs), scaled up when encoded
    async run(d, t) {
      await d.callout(toolMap(d), { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 4500));
      await d.click(toolMap(d));
      await d.page.waitForSelector(".mapboxgl-marker", { timeout: 30000 });
      await d.beat(6000); // the map draws slowly
    },
  },

  // ── P07 · analytics: volumes ────────────────────────────────────────────────
  P07: {
    async run(d, t) {
      await d.click(see(d.page.getByRole("button", { name: "Analytics" })));
      await d.beat(2500);
      const vol = see(d.page.getByText("Volume per Supplier"));
      const cnt = see(d.page.getByText("Material Count per Supplier"));
      await centre(vol);
      await d.beat(700);
      await d.callout(await d.cardRect(vol), { ...t.boxes[0], width: 400 }, share(t));
      await d.callout(await d.cardRect(cnt), { ...t.boxes[1], width: 400 }, share(t));
    },
  },

  // ── P08 · analytics: the two risk figures, one rectangle each ───────────────
  P08: {
    async setup(d) {
      await d.click(see(d.page.getByRole("button", { name: "Analytics" })));
      await d.beat(2500);
    },
    async run(d, t) {
      const conc = see(d.page.getByText("Material Concentration Risk")).locator("xpath=..");
      const single = see(d.page.getByText("Single Source Risk")).locator("xpath=..");
      await centre(conc);
      await d.beat(700);
      await d.callout([conc, single], { ...t.boxes[0], width: 430, side: "below" }, share(t, 1, 6000));
    },
  },

  // ── P08B · analytics: what each number in the centrality table means ────────
  P08B: {
    async setup(d) {
      await d.click(see(d.page.getByRole("button", { name: "Analytics" })));
      await d.beat(2500);
    },
    async run(d, t) {
      const table = d.page.locator("table:visible").first(); // Nexus Materials
      const head = (name) => see(table.getByRole("columnheader", { name, exact: true }));
      const cell = (n) => see(table.locator("tbody tr").first().locator("td").nth(n));
      // scroll until the whole table is on screen
      await table.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await d.beat(900);
      const each = share(t, 4, 5200);
      await d.callout([head("Connections"), head("Weekly flow")], { ...t.boxes[0], width: 430, side: "above" }, each);
      await d.callout([head("Degree"), head("Wtd. Degree"), head("Eigenvector"), head("Betweenness"), head("Closeness")], { ...t.boxes[1], width: 560, side: "above" }, each);
      await d.callout([head("Prominence"), cell(8)], { ...t.boxes[2], width: 480, side: "above" }, each);
      const table2 = d.page.locator("table:visible").nth(1); // Nexus Suppliers
      await table2.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await d.beat(900);
      const prom2 = see(table2.getByRole("columnheader", { name: "Prominence", exact: true }));
      const top2 = see(table2.locator("tbody tr").first().locator("td").nth(8));
      await d.callout([prom2, top2], { ...t.boxes[3], width: 440, side: "above" }, each);
    },
  },

  // ── P09 · map and risk (a flat world map) ───────────────────────────────────
  P09: {
    scale: 1, // a Mapbox map: recorded at 1080p (see lib.mjs), scaled up when encoded
    async setup(d) {
      d.pins = {};
      await d.click(see(d.page.getByRole("button", { name: "Map view" })));
      await d.page.waitForSelector(".mapboxgl-marker", { timeout: 30000 });
      await d.beat(6500); // tiles and the fit-to-pins animation
      // Find which pin is which by opening each popup once, here, where nobody is watching.
      const markers = d.page.locator(".mapboxgl-marker");
      const n = await markers.count();
      for (let i = 0; i < n; i++) {
        const box = await markers.nth(i).boundingBox();
        if (!box) continue;
        await d.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await d.page.waitForTimeout(350);
        const txt = await d.page.locator(".mapboxgl-popup").last().innerText().catch(() => "");
        for (const id of ["S-PASSIVE", "S-CONN", "S-MCU2"]) if (txt.includes(id)) d.pins[id] = { index: i, risk: (txt.match(/(Very Low|Low|Medium|High|Very High|Unknown) Risk/) ?? [])[1] ?? "?" };
        await d.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // close it again
        await d.page.waitForTimeout(250);
      }
    },
    async run(d, t) {
      const markers = d.page.locator(".mapboxgl-marker");
      await d.callout(await d.cardRect(d.page.locator(".mapboxgl-canvas").first()), { ...t.boxes[0], width: 430 }, share(t, 4, 4200));
      for (const [id, box] of [["S-PASSIVE", t.boxes[1]], ["S-CONN", t.boxes[2]], ["S-MCU2", t.boxes[3]]]) {
        const pin = d.pins[id];
        if (!pin) { console.warn(`P09: pin for ${id} not found`); continue; }
        console.log(`P09: ${id} popup says ${pin.risk} risk`);
        const m = markers.nth(pin.index);
        await d.click(m);
        await d.beat(700);
        await d.callout(await d.page.locator(".mapboxgl-popup").last().boundingBox(), { ...box, width: 400 }, share(t, 4, 4200));
        const b = await m.boundingBox();
        await d.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); // close the popup
        await d.beat(300);
      }
    },
  },

  // ── P10 · Nexus node prediction ─────────────────────────────────────────────
  P10: {
    async run(d, t) {
      const title = see(d.page.getByText("Nexus node prediction"));
      const open = see(d.page.getByRole("button", { name: /Open the stress-test table/ }));
      await d.reveal(open);
      await d.callout([title, open], { ...t.boxes[0], width: 440, side: "left" }, share(t));
      // the two ranked lists: from the first heading down to the button
      const lists = await see(d.page.getByText(/Nexus materials/)).boundingBox();
      const btn = await open.boundingBox();
      const both = { x: btn.x - 6, y: lists.y - 6, width: btn.width + 12, height: btn.y - lists.y - 2 };
      await d.callout(both, { ...t.boxes[1], width: 440, side: "left" }, share(t));
    },
  },

  // ── P11 · add a disruption event ────────────────────────────────────────────
  P11: {
    async run(d, t) {
      await openDialog(d, "S-CONN");
      await d.callout(see(d.page.getByText("Selected on the map")).locator("xpath=.."), { ...t.boxes[0], width: 420 }, share(t));
    },
  },

  // ── P12 · effect, start and duration ────────────────────────────────────────
  P12: {
    async setup(d) {
      await openDialog(d, "S-CONN");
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

  // ── P13 · save the scenario ─────────────────────────────────────────────────
  P13: {
    async setup(d) {
      await openDialog(d, "S-CONN");
      const dlg = dialog(d.page);
      await d.click(see(dlg.getByRole("radio", { name: "Lead-time delay" })));
      await setWeekAndDuration(d, "20", "6");
    },
    async run(d, t) {
      const dlg = dialog(d.page);
      await d.callout(see(dlg.getByText("saves to new scenario")).locator("xpath=.."), { ...t.boxes[0], width: 420 }, share(t));
      if (d.signedIn) {
        await d.click(see(dlg.getByRole("button", { name: "Create scenario with event" })));
        const toast = d.page.locator("[data-sonner-toast]").first();
        await toast.waitFor({ timeout: 15000 });
        // the new scenario lives in the Simulation Lab: outline its row in the sidebar, the box beside it
        await d.callout(await sidebarRow(d, "Simulation Lab"), { ...t.boxes[1], width: 400, side: "right" }, share(t));
      } else {
        console.warn("P13: not signed in, so the scenario is not created (the dialog is cancelled)");
        await d.click(see(dlg.getByRole("button", { name: "Cancel" })));
        await d.beat(1200);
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
