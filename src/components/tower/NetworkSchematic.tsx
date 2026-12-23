import { cn } from "@/lib/utils";
import { STORY_COLORS } from "@/components/demo/story/storyTheme";
import { STATUS_WORDS, type NetworkState, type SupplierStatus } from "@/lib/sim/towerSteps";

const INK = "#0f1b2d";
const LINE = "#8793a1";
const WARN = "#b45f06";

const TONE: Record<SupplierStatus, string> = {
  stopped: STORY_COLORS.trouble, backup: STORY_COLORS.agents, booked: STORY_COLORS.agents, warned: WARN, running: LINE,
};

/** A running supplier nobody orders from is idle: the word says why its line is thin. */
const words = (s: { status: SupplierStatus; unitsPerWeek: number }) =>
  (s.status === "running" && s.unitsPerWeek < 0.5 ? "No orders" : STATUS_WORDS[s.status]);

const whole = (x: number) => `${(x * 100).toFixed(0)} %`;

interface Props {
  state: NetworkState;
  /** True for the plan with the agents: its flows are drawn in the accent. */
  agents: boolean;
  /** Share of all orders delivered this week, shown on the factory. */
  delivered: number;
  week: number;
}

const W = 900;
const H = 440;
const SUP = { x: 0, w: 230, h: 64 };
const CUS = { x: 670, w: 230, h: 84 };
const FAC = { x: 372, w: 156, y: 120, h: 200 };

/**
 * The network in one week as a process schematic: a status card per supplier
 * and customer, right-angled flow lines whose weight is what they carry.
 */
export function NetworkSchematic({ state, agents, delivered, week }: Props) {
  const ns = state.suppliers.length;
  const nc = state.customers.length;
  const sy = (i: number) => 8 + i * ((H - 16 - SUP.h) / Math.max(1, ns - 1));
  const cy = (i: number) => 28 + i * ((H - 56 - CUS.h) / Math.max(1, nc - 1));
  const port = (i: number, n: number) => FAC.y + 24 + i * ((FAC.h - 48) / Math.max(1, n - 1));
  const most = Math.max(1, ...state.suppliers.map((s) => s.unitsPerWeek));
  const flow = agents ? STORY_COLORS.agents : "#55606e";
  const stoppedNames = state.suppliers.filter((s) => s.status === "stopped").map((s) => `Supplier ${s.id} is stopped`);
  const waiting = state.customers.filter((c) => c.late).map((c) => c.id);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" className="hidden h-auto w-full md:block" data-testid="schematic"
        aria-label={`Week ${week}. ${stoppedNames.join(". ")}${stoppedNames.length ? ". " : ""}${waiting.length ? `Waiting: customer ${waiting.join(", ")}.` : "Every customer is served."}`}>
        {state.suppliers.map((s, i) => {
          const y = sy(i) + SUP.h / 2;
          const p = port(i, ns);
          const mid = 300;
          const stopped = s.status === "stopped";
          return (
            <path key={s.id} d={`M${SUP.w} ${y} H${mid} V${p} H${FAC.x}`} fill="none" strokeLinejoin="round"
              stroke={stopped ? STORY_COLORS.trouble : s.status === "backup" ? STORY_COLORS.agents : LINE}
              strokeWidth={stopped ? 2 : Math.max(2, (s.unitsPerWeek / most) * 11)} strokeDasharray={stopped ? "2 7" : undefined} />
          );
        })}
        {state.customers.map((c, i) => {
          const y = cy(i) + CUS.h / 2;
          const p = port(i, nc);
          return (
            <path key={c.id} d={`M${FAC.x + FAC.w} ${p} H600 V${y} H${CUS.x}`} fill="none" strokeLinejoin="round"
              stroke={c.late ? STORY_COLORS.trouble : flow} strokeWidth={c.late ? 2 : Math.max(2, 9 * c.delivered)}
              strokeDasharray={c.late ? "2 7" : undefined} />
          );
        })}

        {state.suppliers.map((s, i) => {
          const y = sy(i);
          const tone = TONE[s.status];
          return (
            <g key={s.id} data-supplier={s.id} data-status={s.status}>
              <rect x={SUP.x + 0.5} y={y + 0.5} width={SUP.w - 1} height={SUP.h - 1} rx={3} fill="#fff" stroke={s.status === "running" ? "#cdd4dc" : tone} strokeWidth={s.status === "running" ? 1 : 1.5} />
              <rect x={SUP.x} y={y} width={5} height={SUP.h} rx={1.5} fill={tone} />
              <text x={18} y={y + 26} fontSize={15} fontWeight={600} fill={INK}>{`Supplier ${s.id}`}</text>
              <circle cx={22} cy={y + 45} r={4} fill={tone} />
              <text x={32} y={y + 49.5} fontSize={12} fontWeight={s.status === "running" ? 400 : 600} fill={s.status === "running" ? "#5a6572" : tone}>{words(s)}</text>
              {s.status !== "stopped" && (
                <>
                  <text x={SUP.w - 14} y={y + 28} fontSize={17} fontWeight={600} textAnchor="end" fill={INK} style={{ fontVariantNumeric: "tabular-nums" }}>{s.unitsPerWeek.toFixed(0)}</text>
                  <text x={SUP.w - 14} y={y + 48} fontSize={10.5} textAnchor="end" fill="#6b7683">units / week</text>
                </>
              )}
            </g>
          );
        })}

        <rect x={FAC.x} y={FAC.y} width={FAC.w} height={FAC.h} rx={3} fill={INK} />
        <text x={FAC.x + 18} y={FAC.y + 32} fontSize={11} letterSpacing={1.4} fill="#9fb0c3">FACTORY</text>
        <text x={FAC.x + 18} y={FAC.y + FAC.h / 2 + 22} fontSize={36} fontWeight={600} fill={delivered < 0.95 ? "#ff7a70" : "#fff"} style={{ fontVariantNumeric: "tabular-nums" }}>{whole(delivered)}</text>
        <text x={FAC.x + 18} y={FAC.y + FAC.h / 2 + 46} fontSize={12} fill="#9fb0c3">of orders delivered</text>

        {state.customers.map((c, i) => {
          const y = cy(i);
          const tone = c.late ? STORY_COLORS.trouble : flow;
          return (
            <g key={c.id} data-customer={c.id}>
              <rect x={CUS.x + 0.5} y={y + 0.5} width={CUS.w - 1} height={CUS.h - 1} rx={3} fill="#fff" stroke={c.late ? tone : c.key ? INK : "#cdd4dc"} strokeWidth={c.late || c.key ? 1.5 : 1} />
              <rect x={CUS.x} y={y} width={5} height={CUS.h} rx={1.5} fill={tone} />
              <text x={CUS.x + 18} y={y + 27} fontSize={15} fontWeight={600} fill={INK}>{`Customer ${c.id}`}</text>
              {c.key && <text x={CUS.x + 18} y={y + 45} fontSize={10.5} letterSpacing={1} fill="#6b7683">KEY CUSTOMER</text>}
              {c.orderingMore && <text x={CUS.x + 18} y={y + 66} fontSize={12} fontWeight={600} fill={WARN}>Ordering more</text>}
              {!c.orderingMore && <text x={CUS.x + 18} y={y + 66} fontSize={12} fill={c.late ? tone : "#5a6572"} fontWeight={c.late ? 600 : 400}>{c.late ? "Waiting" : "Served"}</text>}
              <text x={CUS.x + CUS.w - 14} y={y + 34} fontSize={22} fontWeight={600} textAnchor="end" fill={c.late ? tone : INK} style={{ fontVariantNumeric: "tabular-nums" }}>{whole(c.delivered)}</text>
              <text x={CUS.x + CUS.w - 14} y={y + 52} fontSize={10.5} textAnchor="end" fill="#6b7683">delivered</text>
            </g>
          );
        })}
      </svg>

      {/* The same week as a list, where a diagram would be too small to read. */}
      <div className="flex flex-col gap-3 md:hidden" data-testid="schematic-list">
        <ul className="divide-y divide-border rounded-md border border-border text-sm">
          {state.suppliers.map((s) => (
            <li key={s.id} className="flex min-h-11 items-center gap-3 px-3">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[s.status] }} aria-hidden />
              <span className="font-medium">{`Supplier ${s.id}`}</span>
              <span className={cn("text-xs", s.status === "running" && "text-muted-foreground")} style={s.status === "running" ? undefined : { color: TONE[s.status] }}>{words(s)}</span>
              {s.status !== "stopped" && <span className="ml-auto tabular-nums text-muted-foreground">{`${s.unitsPerWeek.toFixed(0)} units`}</span>}
            </li>
          ))}
        </ul>
        <ul className="divide-y divide-border rounded-md border border-border text-sm">
          {state.customers.map((c) => (
            <li key={c.id} className="flex min-h-11 items-center gap-3 px-3">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.late ? STORY_COLORS.trouble : flow }} aria-hidden />
              <span className="font-medium">{`Customer ${c.id}`}</span>
              {c.orderingMore && <span className="text-xs" style={{ color: WARN }}>Ordering more</span>}
              <span className="ml-auto font-semibold tabular-nums" style={c.late ? { color: STORY_COLORS.trouble } : undefined}>{whole(c.delivered)}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
