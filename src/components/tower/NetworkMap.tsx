import { useState } from "react";
import { cn } from "@/lib/utils";
import { SURGE_MORE, firm, study } from "@/lib/sim/demoStory";
import { SENSE, warningPath, type CaseId } from "@/lib/sim/towerCases";
import { TONE } from "./tone";

const e = study.events, n = study.network, path = warningPath();
const RED = "#bf2330", INK = "#171717", LINE = "#c4c4c4";
const plant = "PLANT";
const full = (id: string) => study.names[id]?.name ?? id;

type View = "network" | CaseId;
const VIEWS: { id: View; label: string }[] = [
  { id: "network", label: "Supply chain" }, { id: "prepare-react", label: "Use case 1" }, { id: "sense", label: "Use case 2" }, { id: "plan", label: "Use case 3" },
];
const alternative = e.rival.supplier, hit = e.outage.supplier, surge = e.surge.customer;
/** What each view says, which nodes it is about, and the note beside a node. Every name, week and number is the study's. */
const ABOUT: Record<View, { text: string; trouble: string[]; help: string[]; notes: Record<string, string> }> = {
  network: {
    text: `${n.suppliers.length} suppliers, ${n.materials.length} materials, one plant, ${n.customers.length} customers. Weeks: lead time of the supplier.`,
    trouble: [], help: [], notes: {},
  },
  "prepare-react": {
    text: `${firm(hit)}, the main supplier of the ${path.parts.map(firm).join(", ").toLowerCase()}, is disrupted for ${e.outage.weeks} weeks. ${firm(alternative)} is the alternative supplier.`,
    trouble: [hit, ...path.parts, plant, surge], help: [alternative],
    notes: { [hit]: "Disrupted", [alternative]: "Alternative", [surge]: `Orders ${SURGE_MORE} more` },
  },
  sense: {
    text: `A signal from ${path.upstream}, a tier-2 supplier, arrives ${SENSE.notice} weeks before ${firm(path.supplier)} is disrupted.`,
    trouble: [path.upstream, path.supplier, ...path.parts, plant], help: [],
    notes: { [path.upstream]: `Signal, week ${e.supply_warning.week}`, [path.supplier]: "At risk" },
  },
  plan: {
    text: `No supplier is disrupted. The key customer orders ${SURGE_MORE} more from week ${e.surge.from_week}.`,
    trouble: [surge, plant], help: [], notes: { [surge]: `Orders ${SURGE_MORE} more` },
  },
};

// Suppliers grouped by material, and the material with two suppliers in the middle of the picture.
const ROW = 30, TOP = 26;
const suppliersOf = (m: string) => n.supply.filter((l) => l.material === m);
const single = n.materials.map((m) => m.id).filter((m) => suppliersOf(m).length === 1);
const shared = n.materials.map((m) => m.id).filter((m) => suppliersOf(m).length > 1);
const order = [...single.slice(0, Math.ceil(single.length / 2)), ...shared, ...single.slice(Math.ceil(single.length / 2))];
const lanes = order.flatMap((m) => [...suppliersOf(m)].sort((a, b) => Number(b.supplier === hit) - Number(a.supplier === hit)));
const laneY = (i: number) => TOP + ROW * i + ROW / 2;
const H = TOP + ROW * lanes.length;
const middle = TOP + (H - TOP) / 2;
const materialY = (m: string) => { const ys = lanes.flatMap((l, i) => (l.material === m ? [laneY(i)] : [])); return ys.reduce((a, b) => a + b, 0) / ys.length; };
const customerY = (i: number) => middle + (i - (n.customers.length - 1) / 2) * 110;
const COL = { tier2: [0, 116], supplier: [160, 250], material: [464, 170], plant: [704, 146], customer: [916, 164] } as const;
const right = (c: keyof typeof COL) => COL[c][0] + COL[c][1];
const curve = (x1: number, y1: number, x2: number, y2: number) => `M${x1},${y1}C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;

/** The demo project's supply chain in one picture, and what each use case does to it. */
export default function NetworkMap() {
  const [view, setView] = useState<View>("network");
  const v = ABOUT[view];
  const about = (id: string) => v.trouble.includes(id) || v.help.includes(id);
  const tone = (id: string) => (v.trouble.includes(id) && id !== plant ? RED : v.help.includes(id) ? TONE.agents : null);
  const dim = (...ids: string[]) => cn("transition-opacity duration-300", view !== "network" && !ids.every(about) && "opacity-25");
  const Node = ({ id, col, y, name, side, h = 24, bold }: { id: string; col: keyof typeof COL; y: number; name: string; side?: string; h?: number; bold?: boolean }) => {
    const [x, w] = COL[col], c = tone(id), note = v.notes[id];
    return (
      <g data-node={id} className={dim(id)}>
        <rect x={x + 0.5} y={y - h / 2} width={w - 1} height={h} rx={2} fill="#fff" stroke={c ?? "#a3a3a3"} strokeWidth={c || bold ? 2 : 1} />
        <text x={x + 9} y={h > 30 ? y - 4 : y + 4.5} fontSize={13} fontWeight={c || bold ? 600 : 400} fill={c ?? INK}>{name}</text>
        {h > 30 ? <text x={x + 9} y={y + 13} fontSize={11.5} fontWeight={note ? 600 : 400} fill={note ? c ?? INK : "#6b6b6b"}>{note ?? side}</text>
          : (note ?? side) && <text x={x + w - 9} y={y + 4} textAnchor="end" fontSize={11.5} fontWeight={note ? 600 : 400} fill={note ? c ?? INK : "#6b6b6b"}>{note ?? side}</text>}
      </g>
    );
  };
  const Link = ({ from, to, d }: { from: string; to: string; d: string }) => {
    const c = about(from) && about(to) ? (tone(from) ?? tone(to)) : null;
    return <path d={d} fill="none" stroke={c ?? LINE} strokeWidth={c ? 2.5 : 1.25} className={dim(from, to)} data-link={`${from}>${to}`} />;
  };
  const Head = ({ col, children }: { col: keyof typeof COL; children: string }) => <text x={COL[col][0]} y={12} fontSize={11} letterSpacing="0.04em" fill="#6b6b6b">{children.toUpperCase()}</text>;
  const weekly = n.sales.reduce((s, x) => s + x.share, 0);
  return (
    <section aria-labelledby="network" data-section="network" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="network" className="text-sm font-semibold">The demo supply chain</h3>
        <div role="group" aria-label="Show in the supply chain" className="flex flex-wrap gap-1">
          {VIEWS.map((x) => (
            <button key={x.id} type="button" data-view={x.id} aria-pressed={view === x.id} onClick={() => setView(x.id)}
              className={cn("min-h-11 rounded-sm border px-3 text-[13px] font-medium md:h-8 md:min-h-0", view === x.id ? "border-foreground bg-foreground text-background" : "border-[var(--hair-rule)] bg-card hover:bg-muted")}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-sm border border-[var(--hair-border)] bg-card p-4">
        <p className="text-[15px] font-medium leading-snug" data-testid="network-text" aria-live="polite">{v.text}</p>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Supply chain picture">
          <svg viewBox={`0 0 1080 ${H}`} role="img" className="h-auto w-full min-w-[860px]" data-testid="network"
            aria-label={`${n.suppliers.length} suppliers deliver ${n.materials.length} materials to one plant, which makes the ${n.products.map((p) => firm(p.id)).join(", ").toLowerCase()} for ${n.customers.length} customers. ${v.text}`}>
            <g data-col="tier2">
              <Head col="tier2">Tier-2 supplier</Head>
              <Link from={path.upstream} to={path.supplier} d={curve(right("tier2"), laneY(lanes.findIndex((l) => l.supplier === path.supplier)), COL.supplier[0], laneY(lanes.findIndex((l) => l.supplier === path.supplier)))} />
              <Node id={path.upstream} col="tier2" h={42} y={laneY(lanes.findIndex((l) => l.supplier === path.supplier))} name={path.upstream} side="Tier 2" />
            </g>
            <g data-col="supplier">
              <Head col="supplier">Suppliers</Head>
              {lanes.map((l, i) => <Node key={l.supplier} id={l.supplier} col="supplier" y={laneY(i)} name={full(l.supplier)} side={`${l.lead_time_weeks} wk`} />)}
            </g>
            <g data-col="material">
              <Head col="material">Materials</Head>
              {lanes.map((l, i) => <Link key={l.supplier} from={l.supplier} to={l.material} d={curve(right("supplier"), laneY(i), COL.material[0], materialY(l.material))} />)}
              {order.map((m) => <Node key={m} id={m} col="material" y={materialY(m)} name={firm(m)} />)}
            </g>
            <g data-col="plant">
              <Head col="plant">Plant</Head>
              {order.map((m) => <Link key={m} from={m} to={plant} d={curve(right("material"), materialY(m), COL.plant[0], middle)} />)}
              <g data-node={plant}>
                <rect x={COL.plant[0]} y={middle - 42} width={COL.plant[1]} height={84} rx={2} fill={INK} />
                <text x={COL.plant[0] + COL.plant[1] / 2} y={middle - 4} textAnchor="middle" fontSize={16} fontWeight={600} fill="#fff">{n.products.map((p) => firm(p.id)).join(", ")}</text>
                <text x={COL.plant[0] + COL.plant[1] / 2} y={middle + 17} textAnchor="middle" fontSize={12} fill="#d4d4d4">{`${weekly} units a week`}</text>
              </g>
            </g>
            <g data-col="customer">
              <Head col="customer">Customers</Head>
              {n.customers.map((c, i) => <Link key={c.id} from={plant} to={c.id} d={curve(right("plant"), middle, COL.customer[0], customerY(i))} />)}
              {n.customers.map((c, i) => <Node key={c.id} id={c.id} col="customer" h={46} y={customerY(i)} name={firm(c.id)} bold={c.key}
                side={`${n.sales.filter((x) => x.customer === c.id).reduce((s, x) => s + x.share, 0)} units a week${c.key ? ", key" : ""}`} />)}
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
