// Helpers shared by the videos' shots.mjs files (the first two videos keep their own copies; new ones import these).
import { see } from "./lib.mjs";
export { see };

/** How long each of `n` boxes stays: the shot's voice-over, shared out, but never rushed. */
export const share = (t, n = t.boxes.length, min = 3600) => Math.max(min, (t.voiceSec * 1000) / Math.max(1, n) - 700);

/** Scroll so the target is in the middle of the screen (the footer bar and the page header never hide it). */
export const centre = (locator) => locator.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

/** The rectangle around several things (a card made of a title and a button, say), a little padded. */
export async function around(...locators) {
  const bs = await Promise.all(locators.map((l) => l.boundingBox()));
  const x1 = Math.min(...bs.map((b) => b.x)), y1 = Math.min(...bs.map((b) => b.y));
  const x2 = Math.max(...bs.map((b) => b.x + b.width)), y2 = Math.max(...bs.map((b) => b.y + b.height));
  return { x: x1 - 8, y: y1 - 8, width: x2 - x1 + 16, height: y2 - y1 + 16 };
}

/** A node of a graph, by (part of) its name. */
export const graphNode = (d, name) => see(d.page.locator(".react-flow__node").filter({ hasText: name }));

/** The names (from a list) that are really on the page, so a missing one never fails a shot. */
export async function present(d, names) {
  const out = [];
  for (const n of names) if ((await d.page.locator(".react-flow__node").filter({ hasText: n }).count()) > 0) out.push(n);
  return out;
}

// ── the disruption dialog (opened from a selected node) ─────────────────────────────────────────────────────────
export const dialog = (page) => page.locator('[role="dialog"]').first();
export const addEvent = (page) => see(page.getByRole("button", { name: "Add disruption event" }));

/** Click a node, click Add disruption event, wait for the dialog. */
export async function openDialogOn(d, node) {
  await d.click(node);
  await d.beat(500);
  await d.click(addEvent(d.page));
  await d.page.waitForSelector('[role="dialog"]');
  await d.beat(900);
}

export async function setWeekAndDuration(d, week = "20", duration = "6") {
  const dlg = dialog(d.page);
  const start = dlg.locator("#disruption-start");
  await start.fill(week);
  await start.press("Tab");
  const dur = dlg.locator("#disruption-duration");
  await dur.fill(duration);
  await dur.press("Tab");
  await d.beat(400);
}

/** The whole row of a sidebar item (its label is only a small part of it). */
export async function sidebarRow(d, label) {
  const b = await see(d.page.getByText(label, { exact: true })).boundingBox();
  const k = d.scale ?? 1; // a rectangle in window pixels
  return { x: 12 * k, y: b.y - 8 * k, width: 166 * k, height: b.height + 16 * k };
}

/**
 * The rectangle of a whole TABLE COLUMN: from its header cell down to the bottom of the last row. `header` is a RegExp over the
 * header text (the policy grids are real tables, so a column is a `th` and its cells). The result is in window pixels.
 */
export async function columnRect(d, header) {
  const th = see(d.page.locator("th").filter({ hasText: header }));
  const box = await th.boundingBox();
  if (!box) throw new Error(`column ${header} not found`);
  const bottom = await th.evaluate((el) => {
    const rows = el.closest("table")?.querySelectorAll("tbody tr") ?? [];
    let b = el.getBoundingClientRect().bottom;
    rows.forEach((r) => { const rb = r.getBoundingClientRect(); if (rb.height > 0) b = Math.max(b, rb.bottom); });
    return b;
  });
  return { x: box.x, y: box.y, width: box.width, height: bottom - box.y };
}

/**
 * A vertical band over a span of weeks on a chart (recharts): from the x-axis tick of week `from` to the tick of week `to`,
 * from the top of the plot down to the axis. `title` is any locator inside the chart's card. Only the ticks the chart labels
 * exist (every other week), so pass labelled weeks. Result in window pixels.
 */
export async function weekBand(title, from, to) {
  const r = await title.evaluate((el, [a, b]) => {
    let n = el;
    while (n && !n.querySelector(".recharts-wrapper")) n = n.parentElement;
    if (!n) return null;
    const tick = (w) => [...n.querySelectorAll(".recharts-xAxis .recharts-cartesian-axis-tick-value")].find((t) => t.textContent.trim() === String(w));
    const ta = tick(a), tb = tick(b);
    if (!ta || !tb) return { missing: [!ta && a, !tb && b].filter(Boolean) };
    const A = ta.getBoundingClientRect(), B = tb.getBoundingClientRect(), W = n.querySelector(".recharts-wrapper").getBoundingClientRect();
    const grid = n.querySelector(".recharts-cartesian-grid")?.getBoundingClientRect();
    const top = grid ? grid.top : W.top + 10, bottom = grid ? grid.bottom : A.top - 4;
    return { x: A.left + A.width / 2, y: top, width: B.left + B.width / 2 - (A.left + A.width / 2), height: bottom - top };
  }, [from, to]);
  if (!r || r.missing) throw new Error(`week band ${from}-${to}: ${r ? `no axis tick for week ${r.missing.join(", ")}` : "no chart in this card"}`);
  return r;
}
