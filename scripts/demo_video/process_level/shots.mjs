// What happens on screen in each shot of the Process-Level Network video.
//
// The words (boxes, cards, voice) are NOT here: they come from script.md, by shot id. This file holds only
// the actions. Each shot is independent: it starts from a fresh page on the Process-Level page, does its own
// `setup` (cut from the clip), and then `run`. Read ../README.md (Rules for every video) before changing it.
import { see } from "../lib.mjs";
import { dialog, openDialogOn, setWeekAndDuration, sidebarRow } from "../common.mjs";

/** The video starts on this page (the sidebar entry); build.mjs passes it to openDemo. */
export const startPage = "Process-Level";

/** How long each of `n` boxes stays: the shot's voice-over, shared out, but never rushed. */
const share = (t, n = t.boxes.length, min = 3600) => Math.max(min, (t.voiceSec * 1000) / Math.max(1, n) - 700);

/** Scroll so the target is in the middle of the screen (the footer bar and the page header never hide it). */
const centre = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

/** The rectangle around several things (a card made of a title and a button, say). */
async function around(...locators) {
  const bs = await Promise.all(locators.map((l) => l.boundingBox()));
  const x1 = Math.min(...bs.map((b) => b.x)), y1 = Math.min(...bs.map((b) => b.y));
  const x2 = Math.max(...bs.map((b) => b.x + b.width)), y2 = Math.max(...bs.map((b) => b.y + b.height));
  return { x: x1 - 8, y: y1 - 8, width: x2 - x1 + 16, height: y2 - y1 + 16 };
}

// a node of the graph, by (part of) its name
const graphNode = (d, name) => see(d.page.locator(".react-flow__node").filter({ hasText: name }));
const detailsTitle = (d) => see(d.page.getByText("Component details", { exact: true }));
const focusButton = (d) => see(d.page.getByRole("button", { name: /^(Focus process chain|Show all)$/ }));

// the toolbar
const toolFilter = (d) => see(d.page.getByRole("combobox").filter({ visible: true }).first()); // All Nodes
const toolLabels = (d) => see(d.page.locator('button[aria-label="Hide labels"], button[aria-label="Show labels"]'));
const toolSearch = (d) => see(d.page.getByRole("button", { name: "Search", exact: true }));
const toolAnalytics = (d) => see(d.page.getByRole("button", { name: "Analytics", exact: true }));
const toolRefresh = (d) => see(d.page.getByRole("button", { name: "Refresh data" }));

const openAnalytics = async (d) => {
  await d.click(toolAnalytics(d));
  await d.beat(2500);
};

export const shots = {
  // ── P01 · cover ─────────────────────────────────────────────────────────────
  P01: {
    async run(d, t) {
      await d.card(t.card, Math.max(7000, t.voiceSec * 1000 + 1500));
    },
  },

  // ── P02 · the stages and the BOM depth ──────────────────────────────────────
  P02: {
    async run(d, t) {
      const sup = await see(d.page.getByText("Suppliers", { exact: true })).boundingBox();
      const cus = await see(d.page.getByText("Customers", { exact: true })).boundingBox();
      const legend = { x: sup.x - 12, y: sup.y - 7, width: cus.x + cus.width + 46 - (sup.x - 12), height: sup.height + 14 };
      await d.glideTo(see(d.page.getByText("Suppliers", { exact: true })));
      await d.callout(legend, { ...t.boxes[0], width: 460 }, share(t, 1, 8000));
    },
  },

  // ── P03 · the four tiles ────────────────────────────────────────────────────
  P03: {
    async run(d, t) {
      const tile = (label) => see(d.page.getByText(label, { exact: true })).locator("xpath=..");
      await d.glideTo(tile("Nodes"));
      await d.callout([tile("Nodes"), tile("Edges"), tile("BOM depth"), tile("Products")], { ...t.boxes[0], width: 400 }, share(t, 1, 7000));
    },
  },

  // ── P03B · the analysis status ──────────────────────────────────────────────
  P03B: {
    async run(d, t) {
      const chip = see(d.page.getByText(/^Process graph v/));
      const badge = see(d.page.getByText("Analysis current"));
      await d.glideTo(chip);
      await d.callout([chip, badge], { ...t.boxes[0], width: 520 }, share(t, 1, 8000));
    },
  },

  // ── P04 · flow volume (the product's edge to its customer) ─────────────────
  P04: {
    async run(d, t) {
      const label = see(d.page.getByText("100", { exact: true })); // P-CONTROL to C-ASSEMBLY, 100 units a week
      await d.glideTo(label);
      await d.callout(label, { ...t.boxes[0], width: 400 }, share(t));
    },
  },

  // ── P05 · component details ─────────────────────────────────────────────────
  P05: {
    async run(d, t) {
      await d.click(graphNode(d, "A-ELEC"));
      await d.beat(900);
      await d.callout(await around(detailsTitle(d), focusButton(d)), { ...t.boxes[0], width: 420, side: "left" }, share(t, 1, 7000));
    },
  },

  // ── P05B · focus the process chain ──────────────────────────────────────────
  P05B: {
    async setup(d) {
      await d.click(graphNode(d, "A-ELEC"));
      await d.beat(900);
    },
    async run(d, t) {
      await d.callout(focusButton(d), { ...t.boxes[0], width: 420, side: "left" }, share(t, 2, 4200)); // explained first
      await d.click(focusButton(d)); // then shown
      await d.beat(2200);
      await d.callout(graphNode(d, "A-ELEC"), { ...t.boxes[1], width: 420 }, share(t, 2, 4200));
    },
  },

  // ── P06 · the toolbar: an overview first ────────────────────────────────────
  P06: {
    async run(d, t) {
      await d.callout(
        [toolFilter(d), toolLabels(d), toolSearch(d), toolAnalytics(d), toolRefresh(d)],
        { ...t.boxes[0], width: 400, align: "start" }, // lined up with the left button, so it stays clear of the summary tiles
        share(t, 1, 7000),
      );
    },
  },

  // ── P06A · All Nodes: one branch ────────────────────────────────────────────
  P06A: {
    async run(d, t) {
      await d.callout(toolFilter(d), { ...t.boxes[0], width: 380, align: "end" }, share(t, 2, 4200));
      await d.click(toolFilter(d));
      await d.beat(1800); // the list: four components at BOM depth 1
      await d.click(see(d.page.getByRole("option", { name: "A-ELEC" })));
      await d.beat(2200);
      await d.callout(toolFilter(d), { ...t.boxes[1], width: 420, align: "end" }, share(t, 2, 4200));
    },
  },

  // ── P06B · Hide labels ──────────────────────────────────────────────────────
  P06B: {
    async run(d, t) {
      await d.callout(toolLabels(d), { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 4500)); // explained first
      await d.click(toolLabels(d)); // then shown: the volumes go
      await d.beat(1800);
      await d.click(toolLabels(d)); // and come back
      await d.beat(1200);
    },
  },

  // ── P06C · Search ───────────────────────────────────────────────────────────
  P06C: {
    async run(d, t) {
      await d.callout(toolSearch(d), { ...t.boxes[0], width: 340, align: "end" }, share(t, 3, 3600));
      await d.click(toolSearch(d));
      await d.beat(500);
      await d.page.keyboard.type("M-CONN", { delay: 180 }); // the field is focused as soon as it opens
      await d.beat(700);
      const field = see(d.page.getByRole("combobox", { name: "Find a node" }));
      const list = see(d.page.getByRole("listbox"));
      await d.callout([field, list], { ...t.boxes[1], width: 400 }, share(t, 3, 3600));
      await d.click(see(d.page.getByRole("option").filter({ hasText: "M-CONNECTOR" })));
      await d.beat(1600); // the graph centres on the node
      const inGraph = graphNode(d, "M-CONNECTOR");
      const details = await around(detailsTitle(d), focusButton(d));
      await d.callout([inGraph, details], { ...t.boxes[2], width: 420 }, share(t, 3, 3600));
    },
  },

  // ── P06D · Analytics button ─────────────────────────────────────────────────
  P06D: {
    async run(d, t) {
      await d.callout(toolAnalytics(d), { ...t.boxes[0], width: 400, align: "end" }, share(t, 1, 4500));
      await d.click(toolAnalytics(d));
      await d.beat(1500);
      await centre(see(d.page.getByText("Top nodes by flow volume", { exact: true })));
      await d.beat(3000);
    },
  },

  // ── P07 · top nodes by flow volume ──────────────────────────────────────────
  P07: {
    async setup(d) {
      await openAnalytics(d);
    },
    async run(d, t) {
      const title = see(d.page.getByText("Top nodes by flow volume", { exact: true }));
      await centre(title);
      await d.beat(700);
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 440 }, share(t, 2, 5000));
      const chip = (name) => see(d.page.getByRole("button", { name, exact: true }));
      await d.callout([chip("BOM depth 2"), chip("BOM depth 1"), chip("BOM depth 3"), chip("Finished products")], { ...t.boxes[1], width: 420, side: "above" }, share(t, 2, 4000));
      await d.click(chip("BOM depth 1"));
      await d.beat(1800);
      await d.click(chip("BOM depth 3"));
      await d.beat(1800);
    },
  },

  // ── P08 · level connectivity ────────────────────────────────────────────────
  P08: {
    async setup(d) {
      await openAnalytics(d);
    },
    async run(d, t) {
      const title = see(d.page.getByText("Level connectivity summary", { exact: true }));
      await centre(title);
      await d.beat(700);
      await d.callout(await d.cardRect(title), { ...t.boxes[0], width: 460, side: "above" }, share(t, 1, 8000));
    },
  },

  // ── P09 · follow a bottleneck ───────────────────────────────────────────────
  P09: {
    async setup(d) {
      await openAnalytics(d);
    },
    async run(d, t) {
      // the ranking row (M-SCREW also appears as a node of the graph: take the one BELOW the card's title)
      const title = see(d.page.getByText("Top nodes by flow volume", { exact: true }));
      await centre(title);
      await d.beat(700);
      const titleBox = await title.boundingBox();
      const rowName = async (text) => {
        const all = d.page.getByText(text, { exact: true });
        for (let i = 0; i < (await all.count()); i++) {
          const b = await all.nth(i).boundingBox();
          if (b && b.y > titleBox.y) return all.nth(i);
        }
        throw new Error(`${text} not found below the ranking title`);
      };
      const name = await rowName("M-SCREW"), value = await rowName("1,560");
      await d.callout(await around(name, value), { ...t.boxes[0], width: 400, side: "above" }, share(t, 2, 4200));
      await centre(graphNode(d, "M-SCR"));
      await d.beat(700);
      await d.click(graphNode(d, "M-SCR"));
      await d.beat(700);
      await d.click(focusButton(d));
      await d.beat(2200);
      await d.callout([graphNode(d, "S-FAST"), graphNode(d, "M-SCR"), graphNode(d, "A-HOUSING")], { ...t.boxes[1], width: 420 }, share(t, 2, 4200));
    },
  },

  // ── P10 · disrupt the supplier of the bottleneck (a material cannot be disrupted itself) ─────
  P10: {
    async run(d, t) {
      await openDialogOn(d, graphNode(d, "S-FAST"));
      const dlg = dialog(d.page);
      await d.callout(see(dlg.getByText("Selected on the map")).locator("xpath=.."), { ...t.boxes[0], width: 460, side: "right" }, share(t, 1, 7000));
    },
  },

  // ── P11 · effect, start and duration ────────────────────────────────────────
  P11: {
    async setup(d) {
      await openDialogOn(d, graphNode(d, "S-FAST"));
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
      await openDialogOn(d, graphNode(d, "S-FAST"));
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

  // ── P13 · thank you ─────────────────────────────────────────────────────────
  P13: {
    async run(d, t) {
      await d.card(t.card, 6000);
    },
  },
};
