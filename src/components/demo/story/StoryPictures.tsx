import { cn } from "@/lib/utils";
import { SURGE_MORE, study } from "@/lib/sim/demoStory";
import { STORY_COLORS, STORY_WEEKS, weekRange } from "./storyTheme";

const e = study.events;

/**
 * The company in one picture: who supplies, what is made, who buys. Drawn from
 * the study's own network, so a supplier added there appears here.
 */
export function NetworkPicture({ week }: { week: number | null }) {
  const down = week !== null && week >= e.outage.from_week && week <= e.outage.to_week;
  const suppliers = study.network.suppliers;
  const customers = study.network.customers;
  const products = study.network.products.map((p) => p.id);
  const H = 196;
  const rowY = (i: number, n: number) => 30 + (i * (H - 60)) / Math.max(1, n - 1);
  const plantY = H / 2;
  const partsOf = (s: string) =>
    study.network.supply.filter((l) => l.supplier === s).map((l) => l.material).join(", ");
  const summary = `${suppliers.length} suppliers (${suppliers.map((s) => s.id).join(", ")}) deliver parts to one plant, `
    + `which makes ${products.join(", ")} for ${customers.length} customers (${customers.map((c) => c.id).join(", ")}). `
    + `${customers.filter((c) => c.key).map((c) => c.id).join(", ")} is the key customer.`;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 420 ${H}`} role="img" aria-label={summary} className="h-auto w-full max-w-[520px]">
        {suppliers.map((s, i) => (
          <line key={`ls-${s.id}`} x1={72} y1={rowY(i, suppliers.length)} x2={166} y2={plantY}
            stroke={down && s.id === e.outage.supplier ? STORY_COLORS.trouble : "#c9c9c9"}
            strokeWidth={1.5} strokeDasharray={down && s.id === e.outage.supplier ? "4 4" : undefined} />
        ))}
        {customers.map((c, i) => (
          <line key={`lc-${c.id}`} x1={254} y1={plantY} x2={344} y2={rowY(i, customers.length)}
            stroke="#c9c9c9" strokeWidth={c.key ? 2.5 : 1.5} />
        ))}
        {suppliers.map((s, i) => {
          const y = rowY(i, suppliers.length);
          const hit = down && s.id === e.outage.supplier;
          return (
            <g key={s.id}>
              <rect x={8} y={y - 13} width={64} height={26} rx={4} fill="#fff"
                stroke={hit ? STORY_COLORS.trouble : "#9a9a9a"} strokeWidth={hit ? 2 : 1} />
              <text x={40} y={y + 4} textAnchor="middle" fontSize={11} fill="#171717">
                {`Supplier ${s.id}`}
              </text>
              <text x={78} y={y - 4} fontSize={8.5} fill="#6b6b6b">{partsOf(s.id)}</text>
            </g>
          );
        })}
        <rect x={166} y={plantY - 34} width={88} height={68} rx={4} fill="#171717" />
        <text x={210} y={plantY - 8} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={600}>Plant</text>
        <text x={210} y={plantY + 10} textAnchor="middle" fontSize={10} fill="#e5e5e5">
          {`makes ${products.join(", ")}`}
        </text>
        {customers.map((c, i) => {
          const y = rowY(i, customers.length);
          return (
            <g key={c.id}>
              <rect x={344} y={y - 13} width={68} height={26} rx={4} fill="#fff"
                stroke="#171717" strokeWidth={c.key ? 2.5 : 1} />
              <text x={378} y={y + 4} textAnchor="middle" fontSize={11} fill="#171717" fontWeight={c.key ? 700 : 400}>
                {`Customer ${c.id}`}
              </text>
              {c.key && <text x={378} y={y - 18} textAnchor="middle" fontSize={9} fill="#171717">key customer</text>}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        Five suppliers, one plant, three customers. Every product needs part mA, which Supplier A delivers
        and Supplier B can back up at a higher price.
      </figcaption>
    </figure>
  );
}

interface Band { label: string; from: number; to: number; tone: "trouble" | "info" }
interface Mark { label: string; week: number }

const BANDS: Band[] = [
  { label: `Supplier ${e.outage.supplier} stops`, from: e.outage.from_week, to: e.outage.to_week, tone: "trouble" },
  { label: `A rival buyer takes Supplier ${e.rival.supplier}\u2019s spare capacity`, from: e.rival.from_week, to: e.rival.to_week, tone: "trouble" },
  { label: `${e.surge.customer} orders ${SURGE_MORE} more ${e.surge.product}`, from: e.surge.from_week, to: e.surge.to_week, tone: "trouble" },
];
const MARKS: Mark[] = [
  { label: `Warning: trouble upstream of Supplier ${e.supply_warning.supplier}`, week: e.supply_warning.week },
  { label: `${e.demand_forecast.customer} says it will order much more ${e.demand_forecast.product}`, week: e.demand_forecast.week },
];

/**
 * The quarter, week by week. On a phone the strip is wider than the screen and
 * scrolls sideways; nothing else on the page does.
 */
export function QuarterTimeline({ week }: { week: number | null }) {
  const weeks = weekRange();
  const n = weeks.length;
  const col = (w: number) => w - STORY_WEEKS.from + 1;
  const grid = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  return (
    <div className="overflow-x-auto" role="group" aria-label="The quarter, week by week" tabIndex={0}>
      <div className="relative min-w-[600px] pb-1">
        <div className="grid gap-y-1.5" style={grid}>
          {MARKS.map((m, i) => (
            <div key={m.label} className="flex items-center gap-1.5 whitespace-nowrap text-xs"
              style={{ gridColumn: `${col(m.week)} / -1`, gridRow: i + 1 }}>
              <span className="inline-block h-2.5 w-2.5 shrink-0 rotate-45 border-2 border-foreground bg-background" aria-hidden />
              <span><span className="font-medium">Week {m.week}.</span> {m.label}</span>
            </div>
          ))}
          {BANDS.map((b, i) => (
            <div key={b.label}
              className="flex min-h-7 items-center rounded-sm px-2 text-xs font-medium text-white"
              style={{ gridColumn: `${col(b.from)} / ${col(b.to) + 1}`, gridRow: MARKS.length + i + 1, background: STORY_COLORS.trouble }}>
              <span className="truncate" title={`Weeks ${b.from}\u2013${b.to}`}>{b.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 grid border-t border-border pt-1 text-[11px] text-muted-foreground" style={grid} aria-hidden>
          {weeks.map((w) => (
            <span key={w} className={cn("text-center tabular-nums", w % 5 !== 0 && "invisible")}>{w}</span>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">Week</p>
        {week !== null && (
          <div className="pointer-events-none absolute bottom-6 top-0 w-px bg-foreground"
            style={{ left: `${((week - STORY_WEEKS.from + 0.5) / n) * 100}%` }} aria-hidden />
        )}
      </div>
    </div>
  );
}

/** Who talks to whom, in three rows: the outside world on either side of the company. */
export function RosterDiagram() {
  const departments = ["Procurement manager", "Production manager", "Logistics manager", "Sales manager", "Finance controller"];
  const advisers = ["Risk manager", "Network analyst"];
  const box = "rounded border border-border bg-background px-2 py-1.5 text-center text-xs";
  return (
    <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_2fr_1fr]"
      role="img"
      aria-label={`Supplier agents talk to the procurement manager; customer agents talk to the sales manager; the planning lead agrees one weekly plan with ${departments.length} department agents, advised by the risk manager and the network analyst.`}>
      <div className="flex flex-col justify-center gap-1.5">
        <p className="text-[11px] text-muted-foreground">Outside the company</p>
        <div className={box}>One agent per supplier<br /><span className="text-muted-foreground">knows its real capacity and return date</span></div>
        <div className={box}>Rival buyers<br /><span className="text-muted-foreground">bid for the same spare capacity</span></div>
      </div>
      <div className="flex flex-col gap-1.5 rounded border border-foreground p-2">
        <p className="text-[11px] text-muted-foreground">Inside the company: one plan a week</p>
        <div className={cn(box, "border-foreground font-medium")}>Planning lead: agrees the plan and tests it in the simulator</div>
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-5">
          {departments.map((d) => <div key={d} className={box}>{d}</div>)}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {advisers.map((d) => <div key={d} className={cn(box, "text-muted-foreground")}>{d}</div>)}
        </div>
      </div>
      <div className="flex flex-col justify-center gap-1.5">
        <p className="text-[11px] text-muted-foreground">Outside the company</p>
        <div className={box}>One agent per customer<br /><span className="text-muted-foreground">decides how much of an order may move</span></div>
      </div>
    </div>
  );
}
