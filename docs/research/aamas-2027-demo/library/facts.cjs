// The figures of the documentation and of the slides, read from the library, its runs and the project data. No figure
// is typed here. A check stops the build when a sentence that uses a figure would no longer be true.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../../../..");
const json = (f, base = __dirname) => JSON.parse(fs.readFileSync(path.join(base, f), "utf8"));
const cards = json("answers.json"), runs = json("runs.json"), stress = json("stress-test.json"), threads = json("threads.json"), setup = json("setup.json");
const demo = json("scripts/demo_project/dataset.json", ROOT), tower = json("scripts/control_tower_project/dataset.json", ROOT), policy = json("scripts/control_tower_project/platform.json", ROOT).policy.defaults;
const agents = json("src/lib/policies/registry.generated.json", ROOT).policies.find((p) => p.id === "coordinated_planning").params_schema.properties;
/** A planning parameter of the agents: the value of the demo, or the default of the engine. */
const rule = (k) => { const v = setup.recovery_overrides.coordination[k] ?? agents[k]?.default; stopIf(v === undefined, `no planning parameter ${k}`); return v; };
const stopIf = (bad, why) => { if (bad) throw new Error(why); };

const eur = (n, d = 0) => `€${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`, int = (n) => Math.round(n).toLocaleString("en-US");
/** About, as people say it: thousands from ten thousand on, hundreds below. */
const near = (n) => { const s = n < 10000 ? 100 : 1000; return eur(Math.round(n / s) * s); };
const pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`, pm = ([m, h]) => `${pct(m, 1)} ± ${(h * 100).toFixed(1)}`, eurPm = ([m, h]) => `${eur(m)} ± ${int(h)}`;
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], word = (n) => WORDS[n] ?? String(n), cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const card = (q) => { const c = cards.find((c) => c.question === q); stopIf(!c, `no question: ${q}`); return c; };
const chat = (supplier, start, weeks, agents) => { const r = runs.chat.find((r) => r.supplier === supplier && r.start === start && r.weeks === weeks && r.agents === agents); stopIf(!r, `no runs: ${supplier} ${start} ${weeks}`); return r; };
const starts = (supplier, weeks, agents) => { const r = runs.starts.find((r) => r.supplier === supplier && r.weeks === weeks && r.agents === agents); stopIf(!r, `no start weeks: ${supplier} ${weeks}`); return r; };
const pair = (supplier, start, weeks) => runs.pairs.find((r) => r.supplier === supplier && r.start === start && r.weeks === weeks);
const ids = demo.suppliers.map((s) => s.supplier_id), supplier = new Map(demo.suppliers.map((s) => [s.supplier_id, s])), material = new Map(demo.materials.map((m) => [m.material_id, m]));
const name = (id) => supplier.get(id)?.name ?? material.get(id)?.name, short = (id) => name(id).split(" ")[0], place = new Map(demo.node_list.map((n) => [n.node_id, n.location_text]));
const customer = new Map(tower.customers.map((c) => [c.customer_id, c.name.replace(/ \(.*/, "")])), sources = (m) => demo.inbound.filter((r) => r.material_id === m);
const demand = demo.outbound.reduce((n, r) => n + r.volume, 0), single = demo.materials.filter((m) => sources(m.material_id).length === 1).length;

/** Every supplier disrupted for 12 weeks, average over the start weeks, the highest loss first. */
const suppliers = ids.map((id) => ({ id, none: starts(id, 12, false), team: starts(id, 12, true) })).sort((a, b) => b.none.lost[0] - a.none.lost[0]);
const hurt = suppliers.filter((s) => s.none.lost[0] > 1000), calm = suppliers.filter((s) => s.none.lost[0] <= 1000);
stopIf(hurt.length !== 10 || calm.length !== 1, "not ten suppliers that cost sales");
const worst = Math.min(...hurt.flatMap((s) => s.team.fill_by_start)), kestrel = starts("S-MCU", 12, false);
stopIf(worst < 0.98 - 0.0005, "the agents deliver less than 98% for one start week now");
/** The plans that the planning lead tested in a week. It refuses extra cost only in the weeks of the cautious plan. */
const plan = (week) => { const p = runs.plans.find((p) => p.week === week); stopIf(!p, `no test of plans in week ${week}`); return p; };
stopIf(runs.plans.some((p) => p.refused && p.selected !== "cautious"), "the refusals have another reason now");

/** The demo supply chain as boxes and links: suppliers, parts, assemblies, the product and its customers. Units are
 *  those of w and h; the caller draws it as SVG or as PowerPoint shapes. */
const ASSEMBLY = { "A-BOARD": "Board assembly", "A-ELEC": "Electronics", "A-HOUSING": "Housing" };
function network(w, h, { part = 0.13, gap = 0.3 } = {}) {
  const order = [], bom = demo.bom_multi_level, row = h / ids.length, r = Math.min(row * 0.31, w * 0.012), boxes = [], links = [];
  const walk = (parent) => { for (const b of bom.filter((b) => b.higher_level_component_id === parent)) ASSEMBLY[b.material_id] ? walk(b.material_id) : order.push(b.material_id); };
  // The parts of the product itself come between the two assemblies, so that no arrow crosses a box.
  walk("A-ELEC"); bom.filter((b) => b.higher_level_component_id === "P-CONTROL" && !ASSEMBLY[b.material_id]).forEach((b) => order.push(b.material_id)); walk("A-HOUSING"); stopIf(order.length !== demo.materials.length, "a part is missing in the drawing");
  const y = new Map(); let at = 0;
  for (const m of order) { const s = sources(m); s.forEach((x) => { y.set(x.supplier_id, (at + 0.5) * row); at++; }); y.set(m, s.reduce((n, x) => n + y.get(x.supplier_id), 0) / s.length); }
  const X = { supplier: 0.185 * w, part: 0.215 * w, A2: 0.44 * w, A1: 0.565 * w, product: 0.71 * w, customer: 0.865 * w }, bw = part * w, bh = row * (1 - gap), aw = 0.095 * w;
  const mid = (id) => { const c = bom.filter((b) => b.higher_level_component_id === id).map((b) => y.get(b.material_id) ?? mid(b.material_id)); return c.reduce((n, v) => n + v, 0) / c.length; };
  for (const id of Object.keys(ASSEMBLY)) y.set(id, mid(id)); y.set("P-CONTROL", h / 2);
  boxes.push({ kind: "plant", label: `${tower.project.plant}`, x: X.A2 - 0.018 * w, y: 0, w: X.product + aw - X.A2 + 0.036 * w, h });
  for (const id of ids) boxes.push({ kind: "supplier", id, label: name(id), x: X.supplier - r, y: y.get(id) - r, w: 2 * r, h: 2 * r });
  for (const id of order) boxes.push({ kind: "part", id, label: name(id).replace(" (each)", ""), x: X.part + 0.02 * w, y: y.get(id) - bh / 2, w: bw, h: bh });
  const ax = { "A-BOARD": X.A2, "A-ELEC": X.A1, "A-HOUSING": X.A1 }, ah = Math.max(bh, row * 1.05);
  for (const id of Object.keys(ASSEMBLY)) boxes.push({ kind: "assembly", id, label: ASSEMBLY[id], x: ax[id], y: y.get(id) - ah / 2, w: aw, h: ah });
  boxes.push({ kind: "product", id: "P-CONTROL", label: demo.products[0].name, x: X.product, y: h / 2 - ah * 0.7, w: aw, h: ah * 1.4 });
  demo.outbound.forEach((o, i) => { y.set(o.customer_id, h * (0.36 + 0.28 * i)); boxes.push({ kind: "customer", id: o.customer_id, label: customer.get(o.customer_id), x: X.customer - r, y: y.get(o.customer_id) - r, w: 2 * r, h: 2 * r }); });
  const right = (id) => { const b = boxes.find((b) => b.id === id); return [b.x + b.w, b.y + b.h / 2]; }, left = (id) => { const b = boxes.find((b) => b.id === id); return [b.x, b.y + b.h / 2]; };
  const link = (a, b) => links.push({ from: a, to: b, a: right(a), b: left(b) });
  demo.inbound.forEach((x) => link(x.supplier_id, x.material_id)); bom.forEach((b) => link(b.material_id, b.higher_level_component_id)); demo.outbound.forEach((o) => link("P-CONTROL", o.customer_id));
  return { boxes, links, r };
}
module.exports = { cards, runs, stress, threads, setup, demo, tower, policy, eur, int, near, pct, pm, eurPm, word, cap, card, chat, starts, pair, ids, supplier, material, name, short, place, customer, sources, demand, single, suppliers, hurt, calm, worst, kestrel, plan, rule, network, stopIf };
