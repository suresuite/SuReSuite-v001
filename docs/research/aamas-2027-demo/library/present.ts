/* eslint-disable @typescript-eslint/no-explicit-any -- the replies of the chat are read as plain JSON */
// How each answer is shown: one sentence, one picture, one line on what it stands on. Every number is taken from the
// chat's answer, the finished runs or the project data. No number is typed here.
// `live: true`   the chat of the platform gave this answer by its rules, without a call to an LLM.
// `live: false`  prepared from the same data or runs; in the platform such a question goes to an LLM, so test it before a live demo.
// deno-lint-ignore-file no-explicit-any
type Row = Record<string, any>;
interface Bar { label: string; text: string; fill: number; tone?: "main" | "loss" }
export type Visual =
  | { type: "figures"; items: { value: string; label: string }[] }
  | { type: "bars"; title: string; rows: Bar[] }
  | { type: "steps"; items: string[] }
  | { type: "line"; title: string; series: { name: string; values: number[]; tone?: "main" }[]; from: number; band: [number, number] }
  | { type: "table"; columns: string[]; rows: string[][] };
export interface Card { id: number; topic: string; question: string; ask_first?: string; headline: string; visual: Visual; note: string; live: boolean; reply?: string }

const eur = (n: number, d = 0) => `€${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const int = (n: number) => Math.round(n).toLocaleString("en-US");
/** A share as people say it; never "100%" for less than all of it. */
const pc = (v: number) => { const r = Math.round(v * 100); return r === 100 && v < 0.9995 ? `${(Math.floor(v * 1000) / 10).toFixed(1)}%` : `${r}%`; };
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const word = (n: number) => WORDS[n] ?? String(n);
const NONE = "No recovery", TEAM = "Planning agents", BASE = "Baseline (no disruption)";
const D = (s: string, w: number) => `${s} is disrupted for ${w} weeks from week 30. What should we do?`;
const W = (s: string, w: number) => `What if ${s} is disrupted for ${w} weeks from week 30?`;

export function build(asked: Row[], src: { demo: Row; tower: Row; stress: Row; critical: Row; metrics: Row }): Card[] {
  const { demo, tower, stress, critical, metrics } = src, cards: Card[] = [];
  const all = (q: string) => asked.filter((x) => x.question === q);
  const get = (q: string, first?: string): Row => {
    const x = first ? asked.find((x) => x.question === q && asked.some((y) => y.thread === x.thread && y.question === first)) : all(q)[0];
    if (!x) throw new Error(`not asked: ${q}`); if (!x.skill) throw new Error(`the chat does not answer: ${q}`); return x;
  };
  const add = (topic: string, question: string, headline: string, visual: Visual, note: string, o: { live?: boolean; first?: string; reply?: string } = {}) => {
    const live = o.live !== false; cards.push({ id: cards.length + 1, topic, question, ...(o.first ? { ask_first: o.first } : {}), headline, visual, note, live, ...(live ? { reply: o.reply ?? get(question, o.first).reply } : {}) });
  };
  /** The chat's reply must hold this figure, or the picture shows something the chat did not say. */
  const said = (q: string, ...what: string[]) => { const r = get(q); const t = r.reply + JSON.stringify(r.parts); for (const w of what) if (!t.includes(w)) throw new Error(`"${q}" does not say ${w}`); return r; };
  const top = (rows: { label: string; value: number; text: string; tone?: Bar["tone"] }[], max = Math.max(...rows.map((r) => r.value))): Bar[] => rows.map((r) => ({ label: r.label, text: r.text, fill: max ? r.value / max : 0, ...(r.tone ? { tone: r.tone } : {}) }));

  const sup = new Map<string, Row>(demo.suppliers.map((s: Row) => [s.supplier_id, s])), mat = new Map<string, Row>(demo.materials.map((m: Row) => [m.material_id, m]));
  const nm = (id: string) => sup.get(id)?.name ?? mat.get(id)?.name ?? demo.products.find((p: Row) => p.product_id === id)?.name ?? id, short = (id: string) => nm(id).split(" ")[0];
  const inb: Row[] = demo.inbound, out: Row[] = demo.outbound, need = (m: string) => inb.filter((r) => r.material_id === m).reduce((n, r) => n + r.volume, 0);
  const sources = (m: string) => inb.filter((r) => r.material_id === m).length, single = demo.materials.filter((m: Row) => sources(m.material_id) === 1);
  const score = (id: string): number => critical.nodes.find((n: Row) => n.node_id === id).score;
  const DATA = "From the project data", ANALYSIS = "From the project data, without a simulation", STRESS = `Simulated: ${stress.replications} runs for each case`, RUNS = "Simulated: average of 5 runs, exploratory", ONE = "From one simulated run, exploratory";

  // ── the network ──
  let T = "Network";
  said("Describe my supply chain network.", "11 suppliers", "10 purchased parts", "2 customers");
  add(T, "Describe my supply chain network.", `${word(sup.size)} suppliers, one product, two customers.`, { type: "figures", items: [{ value: String(sup.size), label: "suppliers" }, { value: String(mat.size), label: "purchased parts" }, { value: String(tower.customers.length), label: "customers" }] }, DATA);
  const big = said("How big is my supply chain?", "27 nodes", "26 lanes", "BOM level is 3").reply as string, take = (re: RegExp) => big.match(re)![1];
  add(T, "How big is my supply chain?", "Small, but three levels deep.", { type: "figures", items: [{ value: take(/(\d+) nodes/), label: "nodes" }, { value: take(/(\d+) lanes/), label: "links" }, { value: take(/BOM level is (\d+)/), label: "levels in the product" }] }, DATA);
  said("How many suppliers per material do we have?", `${single.length} of ${mat.size}`);
  add(T, "How many suppliers per material do we have?", `${word(single.length)} of ${word(mat.size).toLowerCase()} parts have only one supplier.`, { type: "bars", title: "Number of parts", rows: top([{ label: "One supplier", value: single.length, text: String(single.length), tone: "loss" }, { label: "Two suppliers", value: mat.size - single.length, text: String(mat.size - single.length) }]) }, DATA);
  const byScore = [...sup.keys()].map((id) => ({ id, s: score(id) })).sort((a, b) => b.s - a.s), stop = byScore.filter((x) => x.s === 1), others = byScore.filter((x) => x.s < 1);
  const crit = "Which supplier is most critical?"; said(crit, "100.0%");
  add(T, crit, `${word(stop.length)} suppliers can each stop every delivery.`, { type: "bars", title: "Demand at risk if this supplier is lost", rows: top([{ label: `Each of the ${stop.length} single suppliers`, value: 1, text: "100%", tone: "loss" }, ...others.map((x) => ({ label: nm(x.id), value: x.s, text: pc(x.s) }))]) }, `${ANALYSIS}. The ${stop.length} are equal; the chat names the first one`);
  for (const id of ["S-MCU", "S-MCU2"]) { const q = `Is ${nm(id)} critical?`, v = score(id); said(q, `${(v * 100).toFixed(1)}%`);
    add(T, q, v >= critical.threshold ? `Yes. ${pc(v)} of the demand depends on ${short(id)}.` : `No. Only ${pc(v)} of the demand depends on ${short(id)}.`, { type: "bars", title: "Demand at risk", rows: [{ label: nm(id), text: pc(v), fill: v, tone: v >= critical.threshold ? "loss" : "main" }, { label: "Critical from", text: pc(critical.threshold), fill: critical.threshold }] }, ANALYSIS); }
  said("Which parts are most critical?", "Microcontroller"); const every = [...mat.keys()].filter((m) => score(m) === 1).length;
  add(T, "Which parts are most critical?", every === mat.size ? "All of them. The product needs every part." : `${every} of ${mat.size} parts.`, { type: "figures", items: [{ value: `${every} of ${mat.size}`, label: "parts can stop every delivery" }] }, `${ANALYSIS}. The parts are equal; the chat names the first one`);
  add(T, "What does nexus mean?", "A nexus node is one whose loss puts half of the demand at risk.", { type: "figures", items: [{ value: `${pc(critical.threshold)} or more`, label: "of the demand at risk" }, { value: `${critical.nodes.filter((n: Row) => n.is_critical).length} of ${critical.nodes.length}`, label: "nodes in this network" }] }, ANALYSIS);
  const central = (k: string, kind?: string) => metrics.results.filter((r: Row) => !kind || r.entity_type === kind).sort((a: Row, b: Row) => b.metrics[k] - a.metrics[k]).slice(0, 3).map((r: Row) => ({ label: nm(r.entity_id), value: r.metrics[k], links: r.metrics.connections }));
  const hub = central("degree_centrality"); said("Who is the biggest hub in my network?", hub[0].label);
  add(T, "Who is the biggest hub in my network?", `The ${hub[0].label.toLowerCase()}, with ${hub[0].links} links.`, { type: "bars", title: "Number of links", rows: top(hub.map((r: Row, i: number) => ({ label: r.label, value: r.links, text: String(r.links), ...(i ? {} : { tone: "main" as const }) }))) }, ANALYSIS);
  const btw = central("betweenness_centrality", "material"); said("Which material has the highest betweenness?", btw[0].label);
  add(T, "Which material has the highest betweenness?", `The ${btw[0].label.toLowerCase()}. It connects two suppliers to the product.`, { type: "bars", title: "Betweenness", rows: top(btw.map((r: Row, i: number) => ({ label: r.label, value: r.value, text: r.value.toFixed(2), ...(i ? {} : { tone: "main" as const }) }))) }, ANALYSIS);

  // ── the project data ──
  T = "Parts and suppliers"; const data = (q: string, h: string, v: Visual) => add(T, q, h, v, DATA, { live: false });
  const rank = (rows: Row[], label: (r: Row) => string, value: (r: Row) => number, text: (n: number) => string, n = 4) => top([...rows].sort((a, b) => value(b) - value(a)).slice(0, n).map((r, i) => ({ label: label(r), value: value(r), text: text(value(r)), ...(i ? {} : { tone: "main" as const }) })));
  const weeks = (n: number) => `${n} week${n === 1 ? "" : "s"}`, lead = [...inb].sort((a, b) => b.lead_time - a.lead_time);
  data("Which supplier has the longest lead time?", `${short(lead[0].supplier_id)}, with ${weeks(lead[0].lead_time)}.`, { type: "bars", title: "Lead time", rows: rank(inb, (r) => nm(r.supplier_id), (r) => r.lead_time, weeks) });
  const k = inb.find((r) => r.supplier_id === "S-MCU")!, o = inb.find((r) => r.supplier_id === "S-MCU2")!, mcu = need("M-MCU");
  data("How much of the microcontrollers comes from Kestrel?", `${pc(k.volume / mcu)}. Orrin delivers the rest.`, { type: "bars", title: "Units a week", rows: [{ label: nm("S-MCU"), text: String(k.volume), fill: k.volume / mcu, tone: "main" }, { label: nm("S-MCU2"), text: String(o.volume), fill: o.volume / mcu }] });
  const cap = sup.get("S-MCU2")!.capacity_per_week;
  data("Can Orrin replace Kestrel?", cap >= mcu ? "Yes, if Orrin has its capacity free for us." : "No, its capacity is too small.", { type: "bars", title: "Microcontrollers a week", rows: top([{ label: "Capacity of Orrin", value: cap, text: String(cap), tone: "main" }, { label: "We need", value: mcu, text: String(mcu) }]) });
  data("What does it cost to buy from Orrin instead of Kestrel?", `${eur(o.unit_price - k.unit_price, 2)} more for each microcontroller.`, { type: "bars", title: "Price for each unit", rows: top([{ label: nm("S-MCU2"), value: o.unit_price, text: eur(o.unit_price, 2), tone: "main" }, { label: nm("S-MCU"), value: k.unit_price, text: eur(k.unit_price, 2) }]) });
  data("Is Orrin faster than Kestrel?", `Yes, by ${weeks(k.lead_time - o.lead_time)}.`, { type: "bars", title: "Lead time", rows: top([{ label: nm("S-MCU2"), value: o.lead_time, text: weeks(o.lead_time), tone: "main" }, { label: nm("S-MCU"), value: k.lead_time, text: weeks(k.lead_time) }]) });
  const rel = [...sup.values()].sort((a, b) => a.reliability_score - b.reliability_score);
  data("Which supplier is the least reliable?", `${rel[0].name.split(" ")[0]}, with ${pc(rel[0].reliability_score)} reliability.`, { type: "bars", title: "Reliability, lowest first", rows: rel.slice(0, 4).map((r, i) => ({ label: r.name, text: pc(r.reliability_score), fill: r.reliability_score, ...(i ? {} : { tone: "loss" as const }) })) });
  const place = new Map<string, string>(demo.node_list.map((n: Row) => [n.node_id, n.location_text])), land = (id: string) => place.get(id)!.split(", ")[1], asia = ["Taiwan", "Japan", "Malaysia", "China", "Vietnam", "South Korea"], inAsia = [...sup.keys()].filter((s) => asia.includes(land(s))), eu = ["Poland", "Czech Republic", "Austria", "Germany"], inEu = [...sup.keys()].filter((s) => eu.includes(land(s))), rest = [...sup.keys()].filter((s) => !inAsia.includes(s) && !inEu.includes(s));
  data("Where are my suppliers located?", `${word(inAsia.length)} in Asia, ${word(inEu.length).toLowerCase()} in Europe, ${word(rest.length).toLowerCase()} in ${land(rest[0])}.`, { type: "table", columns: ["Region", "Suppliers"], rows: [["Asia", inAsia.map(short).join(", ")], ["Europe", inEu.map(short).join(", ")], [land(rest[0]), rest.map(short).join(", ")]] });
  data("Which parts have only one supplier?", `All parts except the ${demo.materials.filter((m: Row) => sources(m.material_id) > 1).map((m: Row) => m.name.toLowerCase()).join(" and ")}.`, { type: "table", columns: ["Part", "Its only supplier"], rows: single.slice(0, 5).map((m: Row) => [m.name, nm(inb.find((r) => r.material_id === m.material_id)!.supplier_id)]).concat([[`and ${single.length - 5} more`, ""]]) });
  const use = (m: string) => need(m) / 130, unitCost = [...mat.values()].reduce((n, m) => n + m.cost * use(m.material_id), 0), price = demo.products[0].sell_price;
  if (demo.products[0].demand_mean !== 130) throw new Error("the weekly demand changed: update use()");
  data("What do the parts of one control unit cost?", `${eur(unitCost, 2)}, at a price of ${eur(price)}.`, { type: "bars", title: "Cost of the parts in one unit", rows: rank([...mat.values()], (m) => m.name, (m) => m.cost * use(m.material_id), (n) => eur(n, 2)) });
  const cover = [...mat.values()].map((m) => m.initial_on_hand / need(m.material_id)); if (new Set(cover).size !== 1) throw new Error("the stock cover differs by part now");
  data("How long does our stock last?", `${word(cover[0])} weeks, for every part.`, { type: "bars", title: "Weeks", rows: top([{ label: "Longest lead time", value: lead[0].lead_time, text: weeks(lead[0].lead_time) }, { label: "Stock of every part", value: cover[0], text: weeks(cover[0]), tone: "loss" }]) });
  const short_ = [...mat.values()].filter((m) => Math.min(...inb.filter((r) => r.material_id === m.material_id).map((r) => r.lead_time)) > cover[0]);
  data("For which parts is the lead time longer than the stock?", `For ${word(short_.length).toLowerCase()} of ${word(mat.size).toLowerCase()} parts.`, { type: "bars", title: `Lead time (the stock lasts ${weeks(cover[0])})`, rows: top(short_.map((m) => ({ m, l: Math.min(...inb.filter((r) => r.material_id === m.material_id).map((r) => r.lead_time)) })).sort((a, b) => b.l - a.l).map(({ m, l }) => ({ label: m.name, value: l, text: weeks(l) }))) });
  const stock = [...mat.values()].reduce((n, m) => n + m.cost * m.initial_on_hand, 0), hold = [...mat.values()].reduce((n, m) => n + m.cost * m.initial_on_hand * m.holding_cost_pct, 0);
  data("How much money is in our stock of parts?", `${eur(stock)}.`, { type: "figures", items: [{ value: eur(stock), label: "value of the stock at the start" }, { value: eur(hold), label: "cost to hold it for a year" }] });
  const plan = demo.products[0].production_capacity, dem = out.reduce((n, r) => n + r.volume, 0), rev = out.reduce((n, r) => n + r.volume * r.unit_price, 0), cust = (id: string) => tower.customers.find((c: Row) => c.customer_id === id).name.replace(/ \(.*/, "");
  data("Is our production capacity enough?", `Yes, with ${plan - dem} units a week to spare.`, { type: "bars", title: "Units a week", rows: top([{ label: "Capacity", value: plan, text: String(plan) }, { label: "Demand", value: dem, text: String(dem), tone: "main" }]) });
  const big1 = [...out].sort((a, b) => b.volume * b.unit_price - a.volume * a.unit_price);
  data("Who is our biggest customer?", `The ${cust(big1[0].customer_id).toLowerCase()}, with ${pc(big1[0].volume * big1[0].unit_price / rev)} of the revenue.`, { type: "bars", title: "Revenue a week", rows: rank(out, (r) => cust(r.customer_id), (r) => r.volume * r.unit_price, (n) => eur(n)) });
  data("Which customer pays more for each unit?", `The ${cust([...out].sort((a, b) => b.unit_price - a.unit_price)[0].customer_id).toLowerCase()}.`, { type: "bars", title: "Price for each unit", rows: rank(out, (r) => cust(r.customer_id), (r) => r.unit_price, (n) => eur(n)) });
  data("How much do we sell in a week?", `${int(dem)} control units, for ${eur(rev)}.`, { type: "figures", items: [{ value: int(dem), label: "units a week" }, { value: eur(rev), label: "revenue a week" }] });

  // ── the stress test ──
  T = "Stress test and budget"; const st = (kind: string, w?: number) => [...stress[kind]].map((r: Row) => ({ id: r.id, v: w ? r.by_duration[w].mean : r.average_eur })).sort((a, b) => b.v - a.v);
  const stBars = (kind: string, w?: number) => top(st(kind, w).slice(0, 4).map((r, i) => ({ label: nm(r.id), value: r.v, text: eur(r.v), ...(i ? {} : { tone: "loss" as const }) }))), range = `${stress.durations_weeks[0]} to ${stress.durations_weeks.at(-1)}`;
  const s0 = st("supplier")[0], m0 = st("material")[0]; said("What did the stress test show?", eur(s0.v)); said("Which material hurts most in the stress test?", eur(m0.v));
  add(T, "What did the stress test show?", `A disruption of ${short(s0.id)} costs the most sales.`, { type: "bars", title: `Average lost sales, disruptions of ${range} weeks`, rows: stBars("supplier") }, STRESS);
  add(T, "Which material hurts most in the stress test?", `The ${nm(m0.id).toLowerCase()}, one of the cheapest parts.`, { type: "bars", title: `Average lost sales, disruptions of ${range} weeks`, rows: stBars("material") }, STRESS);
  if ([...mat.values()].filter((m) => m.cost < mat.get(m0.id)!.cost).length > 1) throw new Error("the worst part is not one of the cheapest any more");
  for (const w of [4, 9]) { const x = st("supplier", w)[0], q = `What does the stress test say about a ${w}-week disruption?`; said(q, eur(x.v)); add(T, q, `It costs up to ${eur(x.v)} of sales.`, { type: "bars", title: `Lost sales, ${w}-week disruption`, rows: stBars("supplier", w) }, STRESS); }
  said("Does the stress test agree with the critical node ranking?", "S-PRINT");
  add(T, "Does the stress test agree with the critical node ranking?", "Not at the top. The simulation also counts stock and time.", { type: "table", columns: ["Method", "What it says"], rows: [["Critical nodes", `${stop.length} suppliers are equal`], ["Stress test", `${short(s0.id)} is worst, with ${eur(s0.v)} lost`]] }, STRESS);
  { const q = "I have €5,000 for resilience. Where should I invest?"; said(q, eur(s0.v), nm(s0.id)); add(T, q, `Protect the ${nm(m0.id).toLowerCase()} from ${short(s0.id)} first.`, { type: "bars", title: "Average lost sales if disrupted", rows: stBars("supplier") }, STRESS); }
  add(T, "How should I spend my budget to protect the supply chain?", "Start where a disruption costs the most sales.", { type: "steps", items: st("supplier").slice(0, 3).map((r) => `${nm(r.id)}: ${eur(r.v)} lost sales`) }, STRESS);

  // ── what if, and what should we do ──
  const list: [string, number][] = [["Kestrel", 4], ["Kestrel", 8], ["Kestrel", 12], ["Kestrel", 16], ["Kestrel", 20], ["Kestrel", 26], ...demo.suppliers.filter((s: Row) => s.supplier_id !== "S-MCU").map((s: Row) => [s.name, 12] as [string, number])];
  T = "What if";
  for (const [s, w] of list) { if (w === 4 || w > 16) continue; const a = get(D(s, w)).arms, v = a[NONE].fill_rate, b = a[BASE].fill_rate, lost = a[NONE].lost_sales, q = W(s, w), n = s.split(" ")[0]; said(q, String(v.toFixed(4)).replace(/0+$/, ""));
    const none = Math.abs(v - b) < 0.0005;
    add(T, q, none ? `Nothing changes. The deliveries do not depend on ${n}.` : `Without a response, we lose ${eur(lost)} of sales.`, { type: "bars", title: "Demand delivered", rows: [{ label: "No disruption", text: pc(b), fill: b }, { label: `${n} disrupted, no response`, text: pc(v), fill: v, tone: none ? "main" : "loss" }] }, RUNS); }
  T = "What should we do";
  for (const [s, w] of list) { const q = D(s, w), x = get(q), a = x.arms, v = a[NONE].fill_rate, t = a[TEAM].fill_rate, brief = x.parts.find((p: Row) => p.kind === "brief").data, n = s.split(" ")[0];
    const yes = brief.outcome === "recommend", none = Math.abs(v - a[BASE].fill_rate) < 0.0005;
    add(T, q, yes ? "Let the planning agents respond." : none ? `Nothing. We can deliver without ${n} for ${w} weeks.` : "The agents seem to help, but 5 runs are not enough to be sure.", { type: "bars", title: "Demand delivered", rows: [{ label: "No response", text: pc(v), fill: v, ...(none ? {} : { tone: "loss" as const }) }, { label: "With the planning agents", text: pc(t), fill: t, tone: "main" }] }, RUNS); }

  const plain = (q: string, h: string, note = RUNS) => { const x = get(q), a = x.arms, v = a[NONE].fill_rate, t = a[TEAM].fill_rate; if (x.parts.find((p: Row) => p.kind === "brief").data.outcome !== "recommend") throw new Error(`no recommendation: ${q}`); add(T, q, h, { type: "bars", title: "Demand delivered", rows: [{ label: "No response", text: pc(v), fill: v, tone: "loss" }, { label: "With the planning agents", text: pc(t), fill: t, tone: "main" }] }, note); };
  plain("Kestrel is disrupted for 12 weeks from week 50. What should we do?", "Let the planning agents respond.");
  plain("What happens if we lose our most critical supplier for 12 weeks from week 30, and what should we do?", "Let the planning agents respond.", `${RUNS}. The chat takes ${nm("S-CONN")}, the first of ${stop.length} equal suppliers`); said("What happens if we lose our most critical supplier for 12 weeks from week 30, and what should we do?", "S-CONN");
  plain("How do I mitigate a Neckar Label Print outage for 9 weeks from week 26 with the planning agents and a budget of €5000?", "Let the planning agents respond.");
  const at12 = demo.suppliers.map((x: Row) => ({ n: x.name.split(" ")[0], a: get(D(x.supplier_id === "S-MCU" ? "Kestrel" : x.name, 12)).arms })), by = (arm: string) => at12.map((x: Row) => ({ label: x.n, value: x.a[arm].lost_sales })).sort((a: Row, b: Row) => b.value - a.value), four = (arm: string) => top(by(arm).slice(0, 4).map((x: Row, i: number) => ({ label: x.label, value: x.value, text: eur(x.value), ...(i ? {} : { tone: "loss" as const }) })));
  add(T, "Which supplier costs us the most in a 12-week disruption?", `${by(NONE)[0].label}, with ${eur(by(NONE)[0].value)} of lost sales.`, { type: "bars", title: "Lost sales, no response", rows: four(NONE) }, RUNS, { live: false });
  const safe = by(NONE).filter((x: Row) => x.value < 500); if (safe.length !== 1) throw new Error("not one supplier we can lose");
  add(T, "Which supplier can we lose for 12 weeks without a problem?", `Only ${safe[0].label}.`, { type: "bars", title: "Lost sales, no response, smallest first", rows: top([...by(NONE)].reverse().slice(0, 4).map((x: Row, i: number) => ({ label: x.label, value: x.value, text: eur(x.value), ...(i ? { tone: "loss" as const } : {}) }))) }, RUNS, { live: false });
  add(T, "Where do the planning agents help the least?", `At ${by(TEAM)[0].label}. We still lose ${eur(by(TEAM)[0].value)} of sales.`, { type: "bars", title: "Lost sales, with the planning agents", rows: four(TEAM) }, RUNS, { live: false });

  // ── the planning agents ──
  T = "Planning agents"; const K = D("Kestrel", 16), steps = (x: Row): string[][] => x.parts.find((p: Row) => p.kind === "table").data.rows;
  const did = get("What did the agents do?", K);
  const say = (r: any[]) => { const t = String(r[2]).replace("Reported that ", "saw that ").replace(/ Orrin Semiconductor offered.*/, "").replace(/\.$/, ""); return `${r[1]}: ${t.charAt(0).toLowerCase()}${t.slice(1)}`; };
  add(T, "What did the agents do?", "They saw the problem, asked Orrin, and approved the cost.", { type: "steps", items: did.parts.find((p: Row) => p.kind === "short").data.steps }, ONE, { first: K });
  add(T, "Why did they refuse more?", get("Why did they refuse more?", K).parts.find((p: Row) => p.kind === "short").data.text, { type: "steps", items: ["Procurement asked for more units", "Financial control checked the weekly limit", "The answer was no, three times"] }, ONE, { first: K });
  if (get("Why did they refuse more?", K).parts.find((p: Row) => p.kind === "table").data.rows.length !== 3) throw new Error("not three refusals");
  { const q = "Why did procurement order from Orrin?", rows: string[][] = get(q, K).parts.find((p: Row) => p.kind === "answer").data.table.rows; said(q, "because Kestrel Microsystems was disrupted");
    add(T, q, "Because Kestrel was disrupted.", { type: "steps", items: rows.map((r) => r[1]) }, ONE, { first: K }); }
  const HEAD: Record<number, string> = { 10: "They prepared, long before the disruption.", 30: "They saw the disruption and asked Orrin at once.", 31: "Orrin confirmed the first units.", 38: "Orrin confirmed more units.", 41: "Orrin confirmed the last units." };
  for (const w of [10, 30, 31, 37, 38, 40, 41]) { const q = `What did the agents do in week ${w}?`; add(T, q, HEAD[w] ?? `They asked Orrin for ${JSON.stringify(steps(get(q))).match(/(\d+) units\. Orrin/)![1]} more units.`, { type: "steps", items: steps(get(q)).map(say) }, ONE, { first: K }); }
  const confirmed = [31, 38, 41].every((w) => JSON.stringify(steps(get(`What did the agents do in week ${w}?`))).includes("Confirmed")), last = JSON.stringify(steps(did)).includes("in weeks 31, 38 and 41"); if (!confirmed || !last) throw new Error("the weeks of Orrin's deliveries changed");
  for (const w of [31]) { const q = `Why did financial control refuse in week ${w}?`; said(q, "over budget"); add(T, q, "The extra cost was above the weekly limit.", { type: "table", columns: ["Round", "Asked for", "Answer"], rows: steps(get(q)).map((r) => [String(r[1]), r[2], r[3]]) }, ONE, { first: K }); }
  const lum = "How did the agents respond to the disruption?", lumRows = steps(get(lum)); if (!lumRows[0][2].startsWith("Approved extra stock")) throw new Error("the answer for Lumora changed");
  add(T, lum, `They built extra stock early, in week ${lumRows[0][0]}.`, { type: "steps", items: lumRows.map((r) => `Week ${r[0]}, ${say(r)}`) }, ONE, { first: D("Lumora Circuit Works", 12) });
  for (const [q, h] of [["What if the disruption at Kestrel started two weeks earlier?", "The agents still deliver everything."], ["What if the disruption at Kestrel lasted four weeks longer?", "The agents still deliver everything."]]) { const x = get(q), b = x.parts.find((p: Row) => p.kind === "short").data.bars; if (b.rows.some((r: Row) => r.text !== "100%")) throw new Error(`${q} is not 100% any more`); add(T, q, h, { type: "bars", title: b.title, rows: b.rows.map((r: Row, i: number) => ({ ...r, ...(i ? { tone: "main" } : {}) })) }, RUNS, { first: K }); }
  const kA = get(K).arms, from = 26, to = 50, cut = (v: number[]) => v.slice(from, to + 1), stops = kA[NONE].weekly.findIndex((v: number, w: number) => w >= 30 && v < 0.995), zero = kA[NONE].weekly.map((v: number, w: number) => (v < 0.005 ? w : -1)).filter((w: number) => w >= 30);
  const lines: Visual = { type: "line", title: "Demand delivered each week", series: [{ name: "With the planning agents", values: cut(kA[TEAM].weekly), tone: "main" }, { name: "No response", values: cut(kA[NONE].weekly) }], from, band: [30, 45] }, prep = { live: false, first: K };
  add(T, "When would the deliveries stop?", `They fall from week ${stops} and stop from week ${zero[0]} to ${zero.at(-1)}.`, lines, RUNS, prep);
  add(T, "How much do the agents save?", `${eur(kA[NONE].lost_sales - kA[TEAM].lost_sales)} of sales.`, { type: "bars", title: "Lost sales", rows: top([{ label: "No response", value: kA[NONE].lost_sales, text: eur(kA[NONE].lost_sales), tone: "loss" }, { label: "With the planning agents", value: kA[TEAM].lost_sales, text: eur(kA[TEAM].lost_sales), tone: "main" }]) }, RUNS, prep);
  const own = (x: Row) => x.extra_cost - x.lost_sales, spend = own(kA[TEAM]) - own(kA[NONE]), wide = [4, 8, 12, 16, 20, 26].map((w) => ({ w, a: get(D("Kestrel", w)).arms }));
  add(T, "What does the response of the agents cost?", `${eur(spend)} more. It saves ${eur(kA[NONE].lost_sales - kA[TEAM].lost_sales)} of sales.`, { type: "bars", title: "Kestrel disrupted for 16 weeks", rows: top([{ label: "Sales saved", value: kA[NONE].lost_sales - kA[TEAM].lost_sales, text: eur(kA[NONE].lost_sales - kA[TEAM].lost_sales), tone: "main" }, { label: "Extra cost", value: spend, text: eur(spend) }]) }, RUNS, prep);
  add(T, "How long does it take to recover?", `${kA[NONE].recovery_weeks} weeks without a response, no time with the agents.`, { type: "bars", title: "Weeks to recover", rows: top([{ label: "No response", value: kA[NONE].recovery_weeks, text: weeks(kA[NONE].recovery_weeks), tone: "loss" }, { label: "With the planning agents", value: kA[TEAM].recovery_weeks, text: weeks(kA[TEAM].recovery_weeks), tone: "main" }]) }, RUNS, prep); if (kA[TEAM].recovery_weeks !== 0) throw new Error("the agents need time to recover now");
  add(T, "How much more does a longer disruption cost?", `From ${eur(wide[0].a[NONE].lost_sales)} for 4 weeks to ${eur(wide.at(-1)!.a[NONE].lost_sales)} for 26 weeks.`, { type: "bars", title: "Lost sales, Kestrel disrupted, no response", rows: top(wide.map(({ w, a }) => ({ label: `${w} weeks`, value: a[NONE].lost_sales, text: eur(a[NONE].lost_sales), ...(w === 26 ? { tone: "loss" as const } : {}) }))) }, RUNS, { live: false });
  add(T, "Can the agents handle a longer disruption?", "Yes. They deliver all of the demand, even for 26 weeks.", { type: "bars", title: "Demand delivered, with the planning agents", rows: wide.map(({ w, a }) => ({ label: `${w} weeks`, text: pc(a[TEAM].fill_rate), fill: a[TEAM].fill_rate, tone: "main" as const })) }, RUNS, { live: false }); if (wide.some(({ a }) => a[TEAM].fill_rate < 0.9995)) throw new Error("the agents lose sales now");

  // ── how sure are we ──
  T = "How sensitive, how sure"; const ev = { first: K };
  const worse = (q: string) => get(q).parts.find((p: Row) => p.kind === "answer").data.chart.rows.map((r: Row) => r.note === "worse") as boolean[];
  for (const s of ["Kestrel", "Neckar Label Print", "Lumora Circuit Works"]) { const q = `How sensitive are we to the length of the ${s} disruption from week 30?`, r = Object.entries(get(q).arms) as [string, Row][], bad = worse(q);
    add(T, q, `The loss is clear from ${r[bad.indexOf(true)][0].replace(" wk", "")} weeks on.`, { type: "bars", title: "Demand delivered, no response", rows: r.map(([l, x], i) => ({ label: l.replace("wk", "weeks"), text: pc(x.fill_rate), fill: x.fill_rate, ...(bad[i] ? { tone: "loss" as const } : {}) })) }, RUNS); }
  { const q = "How sensitive are we to the start of the Kestrel disruption for 12 weeks?", r = Object.entries(get(q).arms) as [string, Row][], bad = worse(q); if (bad.filter(Boolean).length !== 1) throw new Error("not one worst start");
    add(T, q, `A start in ${r[bad.indexOf(true)][0].replace("start wk", "week")} is the worst.`, { type: "bars", title: "Demand delivered, no response", rows: r.map(([l, x], i) => ({ label: l.replace("start wk", "Start in week"), text: pc(x.fill_rate), fill: x.fill_rate, ...(bad[i] ? { tone: "loss" as const } : {}) })) }, RUNS); }
  const cmp = get("Compare the last two runs"), ch = cmp.parts.find((p: Row) => p.kind === "answer").data.chart;
  add(T, "Compare the last two runs", "With the agents, almost all of the demand is delivered.".replace("almost all", kA[TEAM].fill_rate >= 0.9995 ? "all" : "almost all"), { type: "bars", title: "Demand delivered", rows: ch.bars.map((b: Row, i: number) => ({ label: /Planning agents/.test(b.label) ? "With the planning agents" : "No response", text: pc(b.raw), fill: b.raw, tone: i ? "loss" : "main" })) }, RUNS, ev);
  add(T, "Is the difference real?", "There is no real difference to a time without disruption.", { type: "bars", title: "Demand delivered", rows: [{ label: "No disruption", text: pc(kA[BASE].fill_rate), fill: kA[BASE].fill_rate }, { label: "Disruption, with the agents", text: pc(kA[TEAM].fill_rate), fill: kA[TEAM].fill_rate, tone: "main" }] }, RUNS, ev);
  if (get("Is the difference real?").outcome !== "unresolved") throw new Error("the difference is resolved now");
  add(T, "What did the last run show?", "The agents delivered every week.", { ...lines, series: [lines.series[0]] } as Visual, RUNS, ev); if (Math.min(...kA[TEAM].weekly.slice(10)) < 0.995) throw new Error("not every week was delivered");
  said("Which runs were exploratory?", "3 were exploratory");
  add(T, "Which runs were exploratory?", "All three. This project has no validated model yet.", { type: "table", columns: ["Run", "Kind"], rows: [["No disruption", "Exploratory"], ["No response", "Exploratory"], ["Planning agents", "Exploratory"]] }, "From the record of each run", ev);
  add(T, "Can I run a simulation?", "Yes. The project data is complete.", { type: "steps", items: ["The check before a run passes", "There is no validated model yet", "So results are marked exploratory"] }, "From the check before each run"); said("Can I run a simulation?", "Yes", "No validation card");
  add(T, "What can you do?", "Find the risk, test a response, and explain the result.", { type: "steps", items: ["Find critical suppliers and parts", "Simulate a disruption", "Compare responses and recommend one", "Explain what the agents did"] }, "The list of skills of the platform");
  add(T, "What is the optimal safety stock?", "The chat does not guess. It compares the options you choose.", { type: "steps", items: ["Choose two or three stock levels", "Simulate them on the same demand", "Compare cost and deliveries"] }, "A limit that the platform states itself");
  add(T, "What is fill rate?", "The share of the demand that we deliver.", { type: "figures", items: [{ value: pc(kA[NONE].fill_rate), label: "fill rate: Kestrel disrupted for 16 weeks, no response" }] }, "Definition from the manual of the platform");
  const twice = cards.filter((c, i) => cards.findIndex((x) => x.question === c.question) !== i); if (twice.length) throw new Error(`twice: ${twice.map((c) => c.question)}`);
  if (cards.length !== 100) throw new Error(`${cards.length} cards, not 100`);
  return cards;
}
