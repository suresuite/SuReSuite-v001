/* eslint-disable @typescript-eslint/no-explicit-any -- the replies of the chat are read as plain JSON */
// How each answer is shown: one sentence, one picture, one line on what it stands on. Every number is taken from the
// chat's answer, the finished runs or the project data. No number is typed here.
// `live: true`   the chat of the platform gave this answer by its rules, without a call to an LLM.
// `live: false`  prepared from the same data or runs; in the platform such a question goes to an LLM, so test it before a live demo.
// A sentence about several suppliers, several weeks or "always" stands on the runs of runs.json, not on one case of 5 runs.
// deno-lint-ignore-file no-explicit-any
type Row = Record<string, any>;
type Tone = "main" | "loss";
/** `text` is `value` in the number format of the chart, so that a native chart in PowerPoint shows the same label. */
interface Bar { label: string; value: number; text: string; tone?: Tone }
interface Raw { label: string; value: number; tone?: Tone }
export type Visual =
  | { type: "figures"; items: { value: string; label: string }[] }
  | { type: "bars" | "columns"; title: string; format: Format; max: number; rows: Bar[] }
  | { type: "steps"; items: string[] }
  | { type: "line"; title: string; series: { name: string; values: number[]; tone?: "main" }[]; from: number; band: [number, number]; band_label: string }
  | { type: "table"; columns: string[]; rows: string[][] };
export interface Card { id: number; topic: string; question: string; ask_first?: string; headline: string; visual: Visual; note: string; check?: string; live: boolean; reply?: string }

const eur = (n: number, d = 0) => `€${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const int = (n: number) => Math.round(n).toLocaleString("en-US");
/** About, as people say it: thousands from ten thousand on, hundreds below. */
const round = (n: number) => { const s = n < 10000 ? 100 : 1000; return eur(Math.round(n / s) * s); }, near = (n: number) => `about ${round(n)}`;
/** A share as people say it; never "100%" for less than all of it. */
const pc = (v: number) => { const r = Math.round(v * 100); return r === 100 && v < 0.9995 ? `${(v * 100).toFixed(1)}%` : `${r}%`; };
const weeks = (n: number) => `${n} week${n === 1 ? "" : "s"}`;
const SHOW = { eur: (n: number) => eur(n), eur2: (n: number) => eur(n, 2), pct: (n: number) => `${Math.round(n * 100)}%`, pct1: (n: number) => `${(n * 100).toFixed(1)}%`, int, two: (n: number) => n.toFixed(2), weeks, weeks1: (n: number) => `${n.toFixed(1)} weeks` };
export type Format = keyof typeof SHOW;
/** A share just below 100% gives the whole chart one decimal, so that it never reads 100%. */
const chart = (type: "bars" | "columns", title: string, format: Format, rows: Raw[]): Visual => {
  const f: Format = format === "pct" && rows.some((r) => r.value >= 0.995 && r.value < 0.9995) ? "pct1" : format;
  return { type, title, format: f, max: f.startsWith("pct") ? 1 : Math.max(...rows.map((r) => r.value)), rows: rows.map((r) => ({ label: r.label, value: +r.value.toFixed(4), text: SHOW[f](r.value), ...(r.tone ? { tone: r.tone } : {}) })) };
};
const bars = (title: string, format: Format, rows: Raw[]) => chart("bars", title, format, rows);
/** The first bar is the one the sentence is about. */
const first = (rows: Raw[], tone: Tone): Raw[] => rows.map((r, i) => (i ? r : { ...r, tone }));
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const word = (n: number) => WORDS[n] ?? String(n), low = (n: number) => word(n).toLowerCase();
const NONE = "No recovery", TEAM = "Planning agents", BASE = "Baseline (no disruption)";
const D = (s: string, w: number) => `${s} is disrupted for ${w} weeks from week 30. What should we do?`;
const W = (s: string, w: number) => `What if ${s} is disrupted for ${w} weeks from week 30?`;
const stopIf = (bad: boolean, why: string) => { if (bad) throw new Error(why); };

export function build(asked: Row[], src: { demo: Row; tower: Row; stress: Row; critical: Row; metrics: Row; runs: Row; cover: number }): Card[] {
  const { demo, tower, stress, critical, metrics, runs } = src, cards: Card[] = [];
  const get = (q: string, before?: string): Row => {
    const x = asked.find((x) => x.question === q && (!before || asked.some((y) => y.thread === x.thread && y.question === before)));
    if (!x) throw new Error(`not asked: ${q}`); if (!x.skill) throw new Error(`the chat does not answer: ${q}`); return x;
  };
  const add = (topic: string, question: string, headline: string, visual: Visual, note: string, o: { live?: boolean; first?: string; then?: string; check?: string } = {}) => {
    const live = o.live !== false; cards.push({ id: cards.length + 1, topic, question, ...(o.first ? { ask_first: o.then ? `${o.first} Then ask question ${cards.find((c) => c.question === o.then)!.id}.` : o.first } : {}), headline, visual, note, ...(o.check ? { check: o.check } : {}), live, ...(live ? { reply: get(question, o.first).reply } : {}) });
  };
  /** The chat's reply must hold this figure, or the picture shows something the chat did not say. */
  const said = (q: string, ...what: string[]) => { const r = get(q); const t = r.reply + JSON.stringify(r.parts); for (const w of what) if (!t.includes(w)) throw new Error(`"${q}" does not say ${w}`); return r; };
  const part = (x: Row, kind: string) => x.parts.find((p: Row) => p.kind === kind).data;

  const sup = new Map<string, Row>(demo.suppliers.map((s: Row) => [s.supplier_id, s])), mat = new Map<string, Row>(demo.materials.map((m: Row) => [m.material_id, m]));
  const nm = (id: string) => sup.get(id)?.name ?? mat.get(id)?.name ?? demo.products.find((p: Row) => p.product_id === id)?.name ?? id, short = (id: string) => nm(id).split(" ")[0];
  const inb: Row[] = demo.inbound, out: Row[] = demo.outbound, need = (m: string) => inb.filter((r) => r.material_id === m).reduce((n, r) => n + r.volume, 0);
  const sources = (m: string) => inb.filter((r) => r.material_id === m).length, single = demo.materials.filter((m: Row) => sources(m.material_id) === 1);
  const score = (id: string): number => critical.nodes.find((n: Row) => n.node_id === id).score;
  const DATA = "From the project data", ANALYSIS = "From the project data, without a simulation", STRESS = `Simulated: ${stress.replications} runs for each case. Every disruption starts in week ${stress.start_week}`;
  const RUNS = "Simulated: average of 5 runs, exploratory", ONE = "From one simulated run, exploratory", ALL = `Simulated: disruptions that start in each of the weeks ${runs.start_weeks[0]} to ${runs.start_weeks.at(-1)}, 10 runs each, exploratory`, MANY = "Simulated: average of 30 runs, exploratory";
  /** The same case with 30 runs. */
  const case30 = (supplier: string | null, start: number, n: number, agents: boolean): Row => { const r = runs.chat.find((r: Row) => r.supplier === supplier && r.start === start && r.weeks === n && r.agents === agents); if (!r) throw new Error(`no 30 runs: ${supplier} ${start} ${n} ${agents}`); return r; };
  const pm = (v: number[]) => `${(v[0] * 100).toFixed(1)}% ± ${(v[1] * 100).toFixed(1)}`;
  const check = (s: string, start: number, n: number, team: boolean) => { const a = case30(s, start, n, false), b = team ? case30(s, start, n, true) : null; return `With 30 runs: ${pm(a.fill_30)} delivered without a response${b ? `, ${pm(b.fill_30)} with the agents` : ""}; ${eur(a.lost_30[0])} ± ${int(a.lost_30[1])} of sales lost without a response${b ? `, ${eur(b.lost_30[0])} ± ${int(b.lost_30[1])} with the agents` : ""}`; };
  const starts = (supplier: string, n: number, agents: boolean): Row => runs.starts.find((r: Row) => r.supplier === supplier && r.weeks === n && r.agents === agents);
  const every = (agents: boolean, k: "lost" | "fill") => [...sup.keys()].map((id) => ({ label: short(id), id, value: starts(id, 12, agents)[k][0] as number })).sort((a, b) => b.value - a.value);

  // ── the network ──
  let T = "Network";
  said("Describe my supply chain network.", "11 suppliers", "10 purchased parts", "2 customers");
  add(T, "Describe my supply chain network.", `${word(sup.size)} suppliers, one product, two customers.`, { type: "figures", items: [{ value: String(sup.size), label: "suppliers" }, { value: String(mat.size), label: "purchased parts" }, { value: String(tower.customers.length), label: "customers" }] }, DATA);
  const big = said("How big is my supply chain?", "27 nodes", "26 lanes", "BOM level is 3").reply as string, take = (re: RegExp) => big.match(re)![1];
  add(T, "How big is my supply chain?", "Small, but three levels deep.", { type: "figures", items: [{ value: take(/(\d+) nodes/), label: "nodes" }, { value: take(/(\d+) lanes/), label: "links" }, { value: take(/BOM level is (\d+)/), label: "levels in the product" }] }, DATA);
  said("How many suppliers per material do we have?", `${single.length} of ${mat.size}`);
  add(T, "How many suppliers per material do we have?", `${word(single.length)} of ${low(mat.size)} parts have only one supplier.`, bars("Number of parts", "int", first([{ label: "One supplier", value: single.length }, { label: "Two suppliers", value: mat.size - single.length }], "loss")), DATA);
  const byScore = [...sup.keys()].map((id) => ({ id, s: score(id) })).sort((a, b) => b.s - a.s), stop = byScore.filter((x) => x.s === 1), others = byScore.filter((x) => x.s < 1);
  const crit = "Which supplier is most critical?"; said(crit, "100.0%");
  add(T, crit, `${word(stop.length)} suppliers can each stop every delivery.`, bars("Demand at risk if this supplier is lost", "pct", first([{ label: `Each of the ${stop.length} single suppliers`, value: 1 }, ...others.map((x) => ({ label: nm(x.id), value: x.s }))], "loss")), `${ANALYSIS}. The ${stop.length} are equal; the chat names the first one`);
  for (const id of ["S-MCU", "S-MCU2"]) { const q = `Is ${nm(id)} critical?`, v = score(id); said(q, `${(v * 100).toFixed(1)}%`);
    add(T, q, v >= critical.threshold ? `Yes. ${pc(v)} of the demand depends on ${short(id)}.` : `No. Only ${pc(v)} of the demand depends on ${short(id)}.`, bars("Demand at risk", "pct", first([{ label: nm(id), value: v }, { label: "Critical from", value: critical.threshold }], v >= critical.threshold ? "loss" : "main")), ANALYSIS); }
  said("Which parts are most critical?", "Microcontroller"); const whole = [...mat.keys()].filter((m) => score(m) === 1).length;
  add(T, "Which parts are most critical?", whole === mat.size ? "All of them. The product needs every part." : `${whole} of ${mat.size} parts.`, { type: "figures", items: [{ value: `${whole} of ${mat.size}`, label: "parts can stop every delivery" }] }, `${ANALYSIS}. The parts are equal; the chat names the first one`);
  add(T, "What does nexus mean?", "A nexus node is one whose loss puts half of the demand at risk.", { type: "figures", items: [{ value: `${pc(critical.threshold)} or more`, label: "of the demand at risk" }, { value: `${critical.nodes.filter((n: Row) => n.is_critical).length} of ${critical.nodes.length}`, label: "nodes in this network" }] }, ANALYSIS);
  const central = (k: string, kind?: string) => metrics.results.filter((r: Row) => !kind || r.entity_type === kind).sort((a: Row, b: Row) => b.metrics[k] - a.metrics[k]).slice(0, 3).map((r: Row) => ({ label: nm(r.entity_id), value: r.metrics[k], links: r.metrics.connections }));
  const hub = central("degree_centrality"); said("Who is the biggest hub in my network?", hub[0].label);
  add(T, "Who is the biggest hub in my network?", `The ${hub[0].label.toLowerCase()}, with ${hub[0].links} links.`, bars("Number of links", "int", first(hub.map((r: Row) => ({ label: r.label, value: r.links })), "main")), ANALYSIS);
  const btw = central("betweenness_centrality", "material"); said("Which material has the highest betweenness?", btw[0].label);
  add(T, "Which material has the highest betweenness?", `The ${btw[0].label.toLowerCase()}. It connects two suppliers to the product.`, bars("Betweenness", "two", first(btw.map((r: Row) => ({ label: r.label, value: r.value })), "main")), ANALYSIS);

  // ── the project data ──
  T = "Parts and suppliers"; const data = (q: string, h: string, v: Visual, note = DATA) => add(T, q, h, v, note, { live: false });
  const rank = (title: string, format: Format, rows: Row[], label: (r: Row) => string, value: (r: Row) => number, n = 4) => bars(title, format, first([...rows].sort((a, b) => value(b) - value(a)).slice(0, n).map((r) => ({ label: label(r), value: value(r) })), "main"));
  const lead = [...inb].sort((a, b) => b.lead_time - a.lead_time);
  data("Which supplier has the longest lead time?", `${short(lead[0].supplier_id)}, with ${weeks(lead[0].lead_time)}.`, rank("Lead time", "weeks", inb, (r) => nm(r.supplier_id), (r) => r.lead_time));
  const k = inb.find((r) => r.supplier_id === "S-MCU")!, o = inb.find((r) => r.supplier_id === "S-MCU2")!, mcu = need("M-MCU"), KES = nm("S-MCU"), ORR = nm("S-MCU2");
  data("How much of the microcontrollers comes from Kestrel?", `${pc(k.volume / mcu)}. Orrin delivers the rest.`, bars("Units a week", "int", first([{ label: KES, value: k.volume }, { label: ORR, value: o.volume }], "main")));
  const cap = sup.get("S-MCU2")!.capacity_per_week;
  data("Can Orrin replace Kestrel?", cap >= mcu ? "Yes, if Orrin has spare capacity for us." : "No, its capacity is too small.", bars("Microcontrollers a week", "int", first([{ label: "Capacity of Orrin", value: cap }, { label: "We need", value: mcu }], "main")));
  data("What does it cost to buy from Orrin instead of Kestrel?", `${eur(o.unit_price - k.unit_price, 2)} more for each microcontroller.`, bars("Price for each unit", "eur2", first([{ label: ORR, value: o.unit_price }, { label: KES, value: k.unit_price }], "main")));
  data("Is Orrin faster than Kestrel?", `Yes, by ${weeks(k.lead_time - o.lead_time)}.`, bars("Lead time", "weeks", first([{ label: ORR, value: o.lead_time }, { label: KES, value: k.lead_time }], "main")));
  const rel = [...sup.values()].sort((a, b) => a.reliability_score - b.reliability_score);
  data("Which supplier is the least reliable?", `${rel[0].name.split(" ")[0]}, with ${pc(rel[0].reliability_score)} reliability.`, bars("Reliability, lowest first", "pct", first(rel.slice(0, 4).map((r) => ({ label: r.name, value: r.reliability_score })), "loss")));
  const place = new Map<string, string>(demo.node_list.map((n: Row) => [n.node_id, n.location_text])), land = (id: string) => place.get(id)!.split(", ")[1], asia = ["Taiwan", "Japan", "Malaysia", "China", "Vietnam", "South Korea"], inAsia = [...sup.keys()].filter((s) => asia.includes(land(s))), eu = ["Poland", "Czech Republic", "Austria", "Germany"], inEu = [...sup.keys()].filter((s) => eu.includes(land(s))), rest = [...sup.keys()].filter((s) => !inAsia.includes(s) && !inEu.includes(s));
  data("Where are my suppliers located?", `${word(inAsia.length)} in Asia, ${low(inEu.length)} in Europe, ${low(rest.length)} in ${land(rest[0])}.`, { type: "table", columns: ["Region", "Suppliers"], rows: [["Asia", inAsia.map(short).join(", ")], ["Europe", inEu.map(short).join(", ")], [land(rest[0]), rest.map(short).join(", ")]] });
  data("Which parts have only one supplier?", `All parts except the ${demo.materials.filter((m: Row) => sources(m.material_id) > 1).map((m: Row) => m.name.toLowerCase()).join(" and ")}.`, { type: "table", columns: ["Part", "Its only supplier"], rows: single.slice(0, 5).map((m: Row) => [m.name, nm(inb.find((r) => r.material_id === m.material_id)!.supplier_id)]).concat([[`and ${single.length - 5} more`, ""]]) });
  const use = (m: string) => need(m) / 130, unitCost = [...mat.values()].reduce((n, m) => n + m.cost * use(m.material_id), 0), price = demo.products[0].sell_price;
  stopIf(demo.products[0].demand_mean !== 130, "the weekly demand changed: update use()");
  data("What do the parts of one control unit cost?", `${eur(unitCost, 2)}, at a price of ${eur(price)}.`, rank("Cost of the parts in one unit", "eur2", [...mat.values()], (m) => m.name, (m) => m.cost * use(m.material_id)));
  const has = [...mat.values()].map((m) => m.initial_on_hand / need(m.material_id)); stopIf(new Set(has).size !== 1, "the stock differs by part now");
  data("How long does our stock last?", `${word(has[0])} weeks at the start, for every part.`, bars("Weeks", "weeks", [{ label: "Longest lead time", value: lead[0].lead_time }, { label: "Stock of every part at the start", value: has[0], tone: "loss" }]), `${DATA}. In the simulation, an order covers about ${weeks(src.cover)}`);
  const slow = [...mat.values()].map((m) => ({ label: m.name as string, value: Math.min(...inb.filter((r) => r.material_id === m.material_id).map((r) => r.lead_time as number)) })).filter((x) => x.value > has[0]).sort((a, b) => b.value - a.value);
  data("For which parts is the lead time longer than the stock?", `At the start, for ${low(slow.length)} of ${low(mat.size)} parts.`, bars(`Lead time (the stock at the start lasts ${weeks(has[0])})`, "weeks", slow));
  const stock = [...mat.values()].reduce((n, m) => n + m.cost * m.initial_on_hand, 0), hold = [...mat.values()].reduce((n, m) => n + m.cost * m.initial_on_hand * m.holding_cost_pct, 0);
  data("How much money is in our stock of parts?", `${eur(stock)} at the start.`, { type: "figures", items: [{ value: eur(stock), label: "value of the stock at the start" }, { value: eur(hold), label: "cost to hold it for a year" }] });
  const plan = demo.products[0].production_capacity, dem = out.reduce((n, r) => n + r.volume, 0), rev = out.reduce((n, r) => n + r.volume * r.unit_price, 0), cust = (id: string) => tower.customers.find((c: Row) => c.customer_id === id).name.replace(/ \(.*/, "");
  data("Is our production capacity enough?", `Yes, with ${plan - dem} units a week to spare.`, bars("Units a week", "int", [{ label: "Capacity", value: plan }, { label: "Demand", value: dem, tone: "main" }]));
  const top1 = [...out].sort((a, b) => b.volume * b.unit_price - a.volume * a.unit_price)[0];
  data("Who is our biggest customer?", `The ${cust(top1.customer_id).toLowerCase()}, with ${pc(top1.volume * top1.unit_price / rev)} of the revenue.`, rank("Revenue a week", "eur", out, (r) => cust(r.customer_id), (r) => r.volume * r.unit_price));
  data("Which customer pays more for each unit?", `The ${cust([...out].sort((a, b) => b.unit_price - a.unit_price)[0].customer_id).toLowerCase()}.`, rank("Price for each unit", "eur", out, (r) => cust(r.customer_id), (r) => r.unit_price));
  data("How much do we sell in a week?", `${int(dem)} control units, for ${eur(rev)}.`, { type: "figures", items: [{ value: int(dem), label: "units a week" }, { value: eur(rev), label: "revenue a week" }] });

  // ── the stress test ──
  T = "Stress test and budget"; const st = (kind: string, w?: number) => [...stress[kind]].map((r: Row) => ({ id: r.id as string, v: (w ? r.by_duration[w].mean : r.average_eur) as number })).sort((a, b) => b.v - a.v);
  const stBars = (title: string, kind: string, w?: number) => bars(title, "eur", first(st(kind, w).slice(0, 4).map((r) => ({ label: nm(r.id), value: r.v })), "loss")), range = `${stress.durations_weeks[0]} to ${stress.durations_weeks.at(-1)}`;
  const s0 = st("supplier")[0], m0 = st("material")[0], close = (kind: string) => st(kind).filter((r) => r.v >= 0.9 * st(kind)[0].v).length - 1; said("What did the stress test show?", eur(s0.v)); said("Which material hurts most in the stress test?", eur(m0.v)); stopIf(close("supplier") !== 3 || close("material") !== 3, "the first four of the stress test are not close any more");
  add(T, "What did the stress test show?", `${short(s0.id)} costs the most sales, but ${low(close("supplier"))} others are close.`, stBars(`Average lost sales, disruptions of ${range} weeks`, "supplier"), STRESS);
  add(T, "Which material hurts most in the stress test?", `The ${nm(m0.id).toLowerCase()}, but ${low(close("material"))} other parts are close.`, stBars(`Average lost sales, disruptions of ${range} weeks`, "material"), STRESS);
  for (const w of [4, 9]) { const x = st("supplier", w)[0], q = `What does the stress test say about a ${w}-week disruption?`; said(q, eur(x.v)); add(T, q, `It costs up to ${near(x.v)} of sales.`, stBars(`Lost sales, ${w}-week disruption`, "supplier", w), STRESS); }
  said("Does the stress test agree with the critical node ranking?", "S-PRINT");
  add(T, "Does the stress test agree with the critical node ranking?", "Not at the top. The simulation also counts stock and time.", { type: "table", columns: ["Method", "What it says"], rows: [["Critical nodes", `${stop.length} suppliers are equal`], ["Stress test", `${short(s0.id)} is first, with ${eur(s0.v)} lost`]] }, STRESS);
  { const q = "I have €5,000 for resilience. Where should I invest?"; said(q, eur(s0.v), nm(s0.id)); add(T, q, `Protect the ${nm(m0.id).toLowerCase()} from ${short(s0.id)} first.`, stBars("Average lost sales if disrupted", "supplier"), STRESS); }
  add(T, "How should I spend my budget to protect the supply chain?", "Start where a disruption costs the most sales.", { type: "steps", items: st("supplier").slice(0, 3).map((r) => `${nm(r.id)}: ${eur(r.v)} lost sales`) }, STRESS);

  // ── what if, and what should we do ──
  const list: [string, string, number][] = [...[4, 8, 12, 16, 20, 26].map((w) => ["S-MCU", "Kestrel", w] as [string, string, number]), ...demo.suppliers.filter((s: Row) => s.supplier_id !== "S-MCU").map((s: Row) => [s.supplier_id, s.name, 12] as [string, string, number])];
  const same = (a: Row) => BASE in a && Math.abs(a[NONE].fill_rate - a[BASE].fill_rate) < 0.0005;
  T = "What if";
  for (const [id, s, w] of list) { if (w === 4 || w > 16) continue; const a = get(D(s, w)).arms, v = a[NONE].fill_rate, q = W(s, w), n = short(id); said(q, String(v.toFixed(4)).replace(/0+$/, ""));
    add(T, q, same(a) ? `Nothing changes. The deliveries do not depend on ${n}.` : `Without a response, we lose ${near(a[NONE].lost_sales)} of sales.`, bars("Demand delivered", "pct", [{ label: "No disruption", value: a[BASE].fill_rate }, { label: `${n} disrupted, no response`, value: v, tone: same(a) ? "main" : "loss" }]), RUNS, { check: check(id, 30, w, false) }); }
  T = "What should we do"; const both = (a: Row) => bars("Demand delivered", "pct", [{ label: "No response", value: a[NONE].fill_rate, ...(same(a) ? {} : { tone: "loss" as const }) }, { label: "With the planning agents", value: a[TEAM].fill_rate, tone: "main" }]);
  const respond = (a: Row) => `Let the planning agents respond. We deliver ${pc(a[TEAM].fill_rate)}, not ${pc(a[NONE].fill_rate)}.`;
  for (const [id, s, w] of list) { const q = D(s, w), x = get(q), yes = part(x, "brief").outcome === "recommend"; stopIf(yes && same(x.arms), `${q}: the recommendation does not fit`);
    add(T, q, yes ? respond(x.arms) : same(x.arms) ? `Nothing. From week 30, we can deliver without ${short(id)} for ${w} weeks.` : "The agents seem to help, but 5 runs are not enough to be sure.", both(x.arms), RUNS, { check: check(id, 30, w, true) }); }
  const plain = (q: string, c: [string, number, number], note = RUNS) => { const x = get(q); stopIf(part(x, "brief").outcome !== "recommend", `no recommendation: ${q}`); add(T, q, respond(x.arms), both(x.arms), note, { check: check(...c, true) }); };
  plain("Kestrel is disrupted for 12 weeks from week 50. What should we do?", ["S-MCU", 50, 12]);
  { const q = "What happens if we lose our most critical supplier for 12 weeks from week 30, and what should we do?"; said(q, "S-CONN"); plain(q, ["S-CONN", 30, 12], `${RUNS}. The chat takes ${nm("S-CONN")}, the first of ${stop.length} equal suppliers`); }
  plain("How do I mitigate a Neckar Label Print outage for 9 weeks from week 26 with the planning agents and a budget of €5000?", ["S-PRINT", 26, 9]);
  const lost = every(false, "lost"), hurt = lost.filter((x) => x.value > 1000), safe = lost.filter((x) => x.value < 1000), alone = { live: false };
  stopIf(hurt.length !== 10 || hurt.at(-1)!.value < 0.8 * hurt[0].value, "the suppliers are not nearly equal any more"); stopIf(safe.length !== 1 || Math.max(...starts(safe[0].id, 12, false).lost_by_start) > 500, "not one supplier we can lose");
  add(T, "Which supplier costs us the most in a 12-week disruption?", `Ten suppliers cost nearly the same: ${round(hurt.at(-1)!.value)} to ${round(hurt[0].value)}.`, bars("Lost sales, no response, average over the start weeks", "eur", lost.map((x) => ({ label: x.label, value: x.value, ...(x.value > 1000 ? { tone: "loss" as const } : {}) }))), ALL, alone);
  add(T, "Which supplier can we lose for 12 weeks without a problem?", `Only ${safe[0].label}.`, bars("Lost sales, no response, smallest first", "eur", [...lost].reverse().slice(0, 4).map((x, i) => ({ label: x.label, value: x.value, ...(i ? { tone: "loss" as const } : {}) }))), ALL, alone);
  const span = (agents: boolean) => { const v = hurt.map((x) => starts(x.id, 12, agents).fill[0] as number); return [Math.min(...v), Math.max(...v)]; }, [n0, n1] = span(false), [t0, t1] = span(true), to = (a: number, b: number) => `${Math.floor(a * 100)}% to ${Math.min(100, Math.ceil(b * 100))}%`;
  stopIf(t0 < 0.98, "the agents deliver less than 98% now");
  add(T, "Do the agents help against every supplier?", `Yes. Whoever is disrupted, they deliver at least ${Math.floor(t0 * 100)}%.`, { type: "figures", items: [{ value: to(n0, n1), label: "delivered without a response" }, { value: to(t0, t1), label: "delivered with the planning agents" }] }, `${ALL}. The range of the ten suppliers that cost sales, 12 weeks`, alone);

  // ── the planning agents ──
  T = "Planning agents"; const K = D("Kestrel", 16), steps = (x: Row): string[][] => part(x, "table").rows;
  const did = get("What did the agents do?", K), tested = (w: number): Row => runs.plans.find((p: Row) => p.week === w);
  // Financial control refuses in the weeks in which the planning lead has selected the plan without extra cost.
  stopIf(runs.plans.some((p: Row) => p.refused > 0 && p.selected !== "cautious") || !tested(31).refused, "the refusals have another reason now");
  const careful = "which allows no extra cost";
  const say = (r: any[]) => { const t = String(r[2]).replace("Reported that ", "saw that ").replace(/ Orrin Semiconductor offered.*/, "").replace(/\.$/, ""); return `${r[1]}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`; };
  add(T, "What did the agents do?", "They saw the problem, asked Orrin, and approved the cost.", { type: "steps", items: part(did, "short").steps }, ONE, { first: K });
  add(T, "Why did they refuse more?", part(get("Why did they refuse more?", K), "short").text, { type: "steps", items: ["Procurement asked for more units", "Financial control checked the weekly limit", "The answer was no, three times"] }, ONE, { first: K, check: `In these weeks, the planning lead had selected the cautious plan, ${careful}` });
  stopIf(part(get("Why did they refuse more?", K), "table").rows.length !== 3, "not three refusals");
  { const q = "Why did procurement order from Orrin?", rows: string[][] = part(get(q, K), "answer").table.rows; said(q, "because Kestrel Microsystems was disrupted");
    add(T, q, "Because Kestrel was disrupted.", { type: "steps", items: rows.map((r) => r[1]) }, ONE, { first: K }); }
  const HEAD: Record<number, string> = { 10: "They prepared, long before the disruption.", 30: "They saw the disruption and asked Orrin at once.", 31: "Orrin confirmed the first units.", 38: "Orrin confirmed more units." };
  for (const w of [10, 30, 31, 38]) { const q = `What did the agents do in week ${w}?`; add(T, q, HEAD[w], { type: "steps", items: steps(get(q)).map(say) }, ONE, { first: K }); }
  stopIf(![31, 38].every((w) => JSON.stringify(steps(get(`What did the agents do in week ${w}?`))).includes("Confirmed")), "the weeks of Orrin's deliveries changed");
  { const q = "Why did financial control refuse in week 31?"; said(q, "over budget"); add(T, q, "The extra cost was above the weekly limit.", { type: "table", columns: ["Round", "Asked for", "Answer"], rows: steps(get(q)).map((r) => [String(r[1]), r[2], r[3]]) }, ONE, { first: K, check: `The planning lead had tested three plans in this week and selected the cautious one, ${careful}` }); }
  const lum = "How did the agents respond to the disruption?", lumRows = steps(get(lum)); stopIf(!lumRows[0][2].startsWith("Approved extra stock"), "the answer for Lumora changed");
  add(T, lum, `They built extra stock early, in week ${lumRows[0][0]}.`, { type: "steps", items: lumRows.map((r) => `Week ${r[0]}, ${say(r)}`) }, ONE, { first: D("Lumora Circuit Works", 12) });
  const sooner = "What if the disruption at Kestrel started two weeks earlier?";  // the next question changes the result of this one
  for (const [q, h] of [[sooner, "Nothing changes. The agents still deliver 100%."], ["What if the disruption at Kestrel lasted four weeks longer?", "Four more weeks change nothing. The agents still deliver 100%."]]) { const b = part(get(q), "short").bars; stopIf(b.rows.some((r: Row) => r.text !== "100%"), `${q} is not 100% any more`);
    add(T, q, h, bars(b.title, "pct", b.rows.map((r: Row, i: number) => ({ label: r.label, value: 1, ...(i ? { tone: "main" as const } : {}) }))), RUNS, { first: K, ...(q === sooner ? {} : { then: sooner }), check: `With 30 runs: ${pm((q === sooner ? case30("S-MCU", 28, 16, true) : case30("S-MCU", 28, 20, true)).fill_30)} delivered` }); }
  const kA = get(K).arms, from = 26, until = 50, cut = (v: number[]) => v.slice(from, until + 1).map((x) => +x.toFixed(4)), falls = kA[NONE].weekly.findIndex((v: number, w: number) => w >= 30 && v < 0.995), zero = kA[NONE].weekly.map((v: number, w: number) => (v < 0.005 ? w : -1)).filter((w: number) => w >= 30);
  const lines = (names: string[]): Visual => ({ type: "line", title: "Demand delivered each week", series: names.map((n) => ({ name: n === TEAM ? "With the planning agents" : "No response", values: cut(kA[n].weekly), ...(n === TEAM ? { tone: "main" as const } : {}) })), from, band: [30, 45], band_label: "Kestrel is disrupted" }), prep = { live: false, first: K }, saved = kA[NONE].lost_sales - kA[TEAM].lost_sales;
  add(T, "When would the deliveries stop?", `Without a response, they fall from week ${falls} and stop from week ${zero[0]} to ${zero.at(-1)}.`, lines([TEAM, NONE]), RUNS, prep);
  add(T, "How much do the agents save?", `A${near(saved).slice(1)} of sales.`, bars("Lost sales", "eur", [{ label: "No response", value: kA[NONE].lost_sales, tone: "loss" }, { label: "With the planning agents", value: kA[TEAM].lost_sales, tone: "main" }]), RUNS, { ...prep, check: check("S-MCU", 30, 16, true) });
  const own = (x: Row) => x.extra_cost - x.lost_sales, spend = own(kA[TEAM]) - own(kA[NONE]), wide = [4, 8, 12, 16, 20, 26].map((w) => ({ w, a: get(D("Kestrel", w)).arms }));
  const pair = runs.pairs.find((r: Row) => r.supplier === "S-MCU" && r.start === 30 && r.weeks === 16);
  add(T, "What does the response of the agents cost?", `A${near(spend).slice(1)} more. It saves ${near(saved)} of sales.`, bars("Kestrel disrupted for 16 weeks", "eur", first([{ label: "Sales saved", value: saved }, { label: "Extra cost", value: spend }], "main")), RUNS, { ...prep, check: `With 30 runs: ${eur(pair.spend_30[0])} ± ${int(pair.spend_30[1])} more, and ${eur(pair.saved_30[0])} ± ${int(pair.saved_30[1])} of sales saved` });
  const more = (...ks: string[]) => ks.reduce((n, k) => n + kA[TEAM].costs[k] - kA[NONE].costs[k], 0), paid = [["Key customer confirms its orders early", more("monitoring")], ["Extra stock", more("ss_holding")], ["Capacity reserved at Orrin", more("multi_sourcing_premium")], ["Higher price of Orrin", more("backup_premium")], ["Overtime, expediting, and late orders", more("overtime", "expediting", "backorder_penalty")]] as [string, number][];
  stopIf(Math.abs(paid.reduce((n, x) => n + x[1], 0) - spend) > 1 || paid.some((x, i) => i > 0 && x[1] > paid[i - 1][1]), "the parts of the cost changed");
  add(T, "What do the agents spend the money on?", "Mostly on early order confirmation and extra stock.", bars("Extra cost of the response", "eur", paid.map(([label, value], i) => ({ label, value, ...(i < 2 ? { tone: "main" as const } : {}) }))), RUNS, prep);
  stopIf(kA[TEAM].recovery_weeks !== 0 || Math.min(...kA[TEAM].weekly.slice(10)) < 0.995, "the agents need time to recover now");
  add(T, "How long does it take to recover?", `Without a response, ${kA[NONE].recovery_weeks} weeks. With the agents, the deliveries never fall.`, bars("Weeks from the start of the disruption", "weeks", [{ label: "No response", value: kA[NONE].recovery_weeks, tone: "loss" }, { label: "With the planning agents", value: 0, tone: "main" }]), RUNS, prep);
  stopIf(!same(wide[0].a), "4 weeks cost sales now");
  add(T, "How much more does a longer disruption cost?", `From nothing for 4 weeks to ${near(wide.at(-1)!.a[NONE].lost_sales)} for 26 weeks.`, bars("Lost sales, Kestrel disrupted from week 30, no response", "eur", wide.map(({ w, a }) => ({ label: `${w} weeks`, value: a[NONE].lost_sales, ...(w === 26 ? { tone: "loss" as const } : {}) }))), RUNS, alone);
  const far = [4, 8, 12, 16, 20, 26].map((w) => ({ label: `${w} weeks`, value: case30("S-MCU", 30, w, true).fill_30[0] as number, tone: "main" as const })); stopIf(far.some((x) => x.value < 0.995), "the agents lose sales now");
  add(T, "Can the agents handle a longer disruption?", "Yes. Even for 26 weeks, they deliver more than 99%.", bars("Demand delivered, with the planning agents", "pct", far), MANY, alone);

  // ── how sure are we ──
  T = "How sensitive, how sure"; const ev = { first: K };
  const worse = (q: string) => part(get(q), "answer").chart.rows.map((r: Row) => r.note === "worse") as boolean[];
  for (const s of ["Kestrel", "Neckar Label Print", "Lumora Circuit Works"]) { const q = `How sensitive are we to the length of the ${s} disruption from week 30?`, r = Object.entries(get(q).arms) as [string, Row][], bad = worse(q);
    add(T, q, `The loss is clear from ${r[bad.indexOf(true)][0].replace(" wk", "")} weeks on.`, bars("Demand delivered, no response", "pct", r.map(([l, x], i) => ({ label: l.replace("wk", "weeks"), value: x.fill_rate, ...(bad[i] ? { tone: "loss" as const } : {}) }))), RUNS); }
  const by = starts("S-MCU", 12, false), wk: number[] = runs.start_weeks, at = (v: number[], x: number) => wk[v.indexOf(x)], hi = Math.max(...by.lost_by_start), lo = Math.min(...by.lost_by_start), long = Math.max(...by.holds_by_start), brief = Math.min(...by.holds_by_start);
  { const q = "How sensitive are we to the start of the Kestrel disruption for 12 weeks, at weeks 28, 30 and 32?", r = Object.entries(get(q).arms) as [string, Row][], bad = worse(q), name = (i: number) => r[i][0].replace("start wk", "week"); stopIf(!bad.at(-1) || Math.min(...r.map((x) => x[1].fill_rate)) !== r.at(-1)![1].fill_rate, "the last start is not the worst any more");
    add(T, q, `The start matters. A start in ${name(r.length - 1)} is clearly worse than in ${name(0)}.`, bars("Demand delivered, no response", "pct", r.map(([l, x], i) => ({ label: l.replace("start wk", "Start in week"), value: x.fill_rate, ...(bad[i] ? { tone: "loss" as const } : {}) }))), RUNS); }
  stopIf(hi / lo < 1.8 || hi / lo > 2 || Math.abs(at(by.lost_by_start, hi) - at(by.holds_by_start, brief)) > 1, "the worst start is not the week with the least stock any more");
  add(T, "When is the worst time to lose Kestrel?", "When the stock is low. The loss is then almost twice as high.", chart("columns", "Lost sales by the start week of a 12-week disruption, no response", "eur", wk.map((w, i) => ({ label: String(w), value: by.lost_by_start[i], ...(by.lost_by_start[i] === hi ? { tone: "loss" as const } : by.lost_by_start[i] === lo ? { tone: "main" as const } : {}) }))), ALL, alone);
  add(T, "How long can we deliver without Kestrel?", `${word(Math.round(brief))} to ${low(Math.round(long))} weeks. It depends on the stock in that week.`, bars("Weeks until the deliveries fall, no response", "weeks1", [{ label: `Longest, for a start in week ${at(by.holds_by_start, long)}`, value: long, tone: "main" }, { label: `Shortest, for a start in week ${at(by.holds_by_start, brief)}`, value: brief, tone: "loss" }]), ALL, alone);
  const ch = part(get("Compare the last two runs"), "answer").chart;
  add(T, "Compare the last two runs", `With the agents, we deliver ${pc(kA[TEAM].fill_rate)} instead of ${pc(kA[NONE].fill_rate)}.`, bars("Demand delivered", "pct", ch.bars.map((b: Row, i: number) => ({ label: /Planning agents/.test(b.label) ? "With the planning agents" : "No response", value: b.raw, tone: i ? "loss" : "main" }))), RUNS, ev);
  stopIf(get("Is the difference real?").outcome !== "unresolved", "the difference is resolved now");
  add(T, "Is the difference real?", "No. With the agents, we deliver as much as without a disruption.", bars("Demand delivered", "pct", [{ label: "No disruption", value: kA[BASE].fill_rate }, { label: "Disruption, with the agents", value: kA[TEAM].fill_rate, tone: "main" }]), RUNS, ev);
  add(T, "What did the last run show?", "The agents delivered every week.", lines([TEAM]), RUNS, ev);
  said("Which runs were exploratory?", "4 were exploratory");
  add(T, "Which runs were exploratory?", "All four. This project has no validated model yet.", { type: "table", columns: ["Run", "Kind"], rows: [["No disruption", "Exploratory"], ["No response", "Exploratory"], ["Planning agents", "Exploratory"], ["Planning agents, one run with all messages", "Exploratory"]] }, "From the record of each run", ev);
  said("Can I run a simulation?", "Yes", "No validation card");
  add(T, "Can I run a simulation?", "Yes. The project data is complete.", { type: "steps", items: ["The check before a run passes", "There is no validated model yet", "So results are marked exploratory"] }, "From the check before each run");
  add(T, "What can you do?", "Find the risk, test a response, and explain the result.", { type: "steps", items: ["Find critical suppliers and parts", "Simulate a disruption", "Compare responses and recommend one", "Explain what the agents did"] }, "The list of skills of the platform");
  add(T, "What is the optimal safety stock?", "The chat does not guess. It compares the options you choose.", { type: "steps", items: ["Choose two or three stock levels", "Simulate them on the same demand", "Compare cost and deliveries"] }, "A limit that the platform states itself");
  add(T, "What is fill rate?", "The share of the demand that we deliver.", { type: "figures", items: [{ value: pc(kA[NONE].fill_rate), label: "fill rate: Kestrel disrupted for 16 weeks, no response" }] }, "Definition from the manual of the platform");
  const twice = cards.filter((c, i) => cards.findIndex((x) => x.question === c.question) !== i); stopIf(twice.length > 0, `twice: ${twice.map((c) => c.question)}`);
  stopIf(cards.length !== 100, `${cards.length} cards, not 100`);
  // The demo paths of the documentation: asked in this order, the chat must give the answers of the library.
  const bare = (t: string) => t.replace(/\b[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b[0-9a-f]{8}\b/g, "run");
  for (const x of asked.filter((x) => x.path)) { const c = cards.find((c) => c.question === x.question); stopIf(!c?.reply || bare(c.reply) !== bare(x.reply), `the demo path "${x.path}" gives another answer: ${x.question}`); }
  return cards;
}
