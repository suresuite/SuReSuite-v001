import { cn } from "@/lib/utils";
import type { Exchange } from "@/lib/sim/towerSteps";

const W = 640;
const TOP = 30;
const BOX_H = 62;
const ROW0 = 134;
const ROW = 50;
const MIN_ROWS = 3;

/** A long name on two lines, so it stays inside its box. */
const two = (label: string, wide: boolean): string[] => {
  const at = label.indexOf(" ");
  return wide || label.length < 16 || at < 0 ? [label] : [label.slice(0, at), label.slice(at + 1)];
};

/**
 * Who speaks to whom, in order: one lane per party (suppliers, our agents,
 * customers), one numbered arrow per recorded message. Without messages the
 * lanes stand empty, which is the usual plan.
 */
export function AgentExchange({ exchange, empty }: { exchange: Exchange; empty: string }) {
  const { lanes, lines } = exchange;
  const n = lanes.length;
  const laneW = W / n;
  const boxW = Math.min(140, laneW - 8);
  const x = (id: string) => (lanes.findIndex((l) => l.id === id) + 0.5) * laneW;
  const quiet = lines.length === 0;
  const rows = quiet ? 2 : Math.max(MIN_ROWS, lines.length);
  const H = ROW0 + (rows - 1) * ROW + 22;
  const ours = lanes.map((l, i) => (l.ours ? i : -1)).filter((i) => i >= 0);
  const outside = lanes.map((l, i) => (!l.ours ? i : -1)).filter((i) => i >= 0);
  const said = lines.map((l) => `${l.n}. ${lanes.find((a) => a.id === l.from)?.label} to ${lanes.find((a) => a.id === l.to)?.label}: ${l.text}.`).join(" ");
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" className="hidden h-auto w-full md:block" data-testid="exchange"
        aria-label={quiet ? empty : said}>
        {ours.length > 0 && (
          <g>
            <line x1={ours[0] * laneW + 6} x2={(ours[ours.length - 1] + 1) * laneW - 6} y1={TOP - 10} y2={TOP - 10} className="stroke-foreground" strokeWidth={1} />
            <text x={((ours[0] + ours[ours.length - 1] + 1) / 2) * laneW} y={TOP - 16} textAnchor="middle" fontSize={10} letterSpacing={1.2} className="fill-muted-foreground">
              {quiet ? "OUR DEPARTMENTS" : "OUR AGENTS"}
            </text>
          </g>
        )}
        {outside.length > 0 && (
          <text x={((outside[0] + outside[outside.length - 1] + 1) / 2) * laneW} y={TOP - 16} textAnchor="middle" fontSize={10} letterSpacing={1.2} className="fill-muted-foreground">
            {lanes[outside[0]].id.startsWith("customer:") ? "CUSTOMER" : outside.length > 1 ? "SUPPLIERS" : "SUPPLIER"}
          </text>
        )}
        {lanes.map((l, i) => {
          const cx = (i + 0.5) * laneW;
          const dark = l.ours && !quiet;
          return (
            <g key={l.id} data-lane={l.id}>
              <line x1={cx} x2={cx} y1={TOP + BOX_H} y2={H - 4} className="stroke-[var(--hair-rule)]" strokeWidth={1} strokeDasharray={quiet ? "3 5" : undefined} />
              <rect x={cx - boxW / 2 + 0.5} y={TOP + 0.5} width={boxW - 1} height={BOX_H - 1} rx={4}
                className={cn(dark ? "fill-foreground stroke-foreground" : "fill-card", !dark && (l.note ? "stroke-[var(--brand-red)]" : "stroke-[var(--hair-rule)]"))}
                strokeWidth={1} strokeDasharray={quiet && l.ours ? "4 4" : undefined} />
              {(() => {
                const name = two(l.label, laneW > 150);
                const sub = l.note ?? (quiet ? null : l.role);
                const lines = name.length + (sub ? 1 : 0);
                const y0 = TOP + BOX_H / 2 - (lines - 1) * 7.5 + 4.5;
                return (
                  <>
                    {name.map((t, k) => (
                      <text key={t} x={cx} y={y0 + k * 15} textAnchor="middle" fontSize={12.5} fontWeight={600}
                        className={dark ? "fill-background" : quiet && l.ours ? "fill-muted-foreground" : "fill-foreground"}>{t}</text>
                    ))}
                    {sub && (
                      <text x={cx} y={y0 + name.length * 15} textAnchor="middle" fontSize={10.5} fontWeight={l.note ? 600 : 400}
                        className={l.note ? "fill-[var(--brand-red)]" : "fill-background"} opacity={l.note ? 1 : 0.7}>{sub}</text>
                    )}
                  </>
                );
              })()}
            </g>
          );
        })}
        {quiet && (
          <text x={W / 2} y={ROW0 + ROW / 2} textAnchor="middle" fontSize={15} fontWeight={600} className="fill-foreground"
            style={{ paintOrder: "stroke", stroke: "hsl(var(--card))", strokeWidth: 10 }}>{empty}</text>
        )}
        {lines.map((l, i) => {
          const y = ROW0 + i * ROW;
          const a = x(l.from);
          const b = x(l.to);
          const dir = b > a ? 1 : -1;
          const half = (l.text.length * 6.9) / 2 + 4;
          const mid = Math.min(Math.max((a + b) / 2, half), W - half);
          return (
            <g key={l.n} data-line={l.n} style={{ animationDelay: `${250 + i * 500}ms` }}
              className={cn("motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:duration-500", l.refusal ? "text-[var(--brand-red)]" : "text-foreground")}>
              <line x1={a + dir * 11} x2={b - dir * 9} y1={y} y2={y} stroke="currentColor" strokeWidth={1.75} strokeDasharray={l.refusal ? "4 4" : undefined} />
              <path d={`M${b - dir * 2} ${y} l${-dir * 9} -5 v10 z`} fill="currentColor" />
              <circle cx={a} cy={y} r={11} fill="currentColor" />
              <text x={a} y={y + 4} textAnchor="middle" fontSize={11.5} fontWeight={700} className="fill-background">{l.n}</text>
              <text x={mid} y={y - 17} textAnchor="middle" fontSize={13} fontWeight={500} fill="currentColor"
                style={{ paintOrder: "stroke", stroke: "hsl(var(--card))", strokeWidth: 6 }}>{l.text}</text>
            </g>
          );
        })}
      </svg>

      {/* The same exchange as a list, where a diagram would be too small to read. */}
      <div className="md:hidden" data-testid="exchange-list">
        {quiet ? (
          <p className="rounded-sm border border-dashed border-[var(--hair-rule)] px-3 py-4 text-sm font-medium">{empty}</p>
        ) : (
          <ol className="divide-y divide-[var(--hair-divider)] rounded-sm border border-[var(--hair-border)]">
            {lines.map((l) => (
              <li key={l.n} className="flex min-h-11 items-start gap-3 px-3 py-2">
                <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-background", l.refusal ? "bg-[var(--brand-red)]" : "bg-foreground")}>{l.n}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[11px] text-muted-foreground">{`${lanes.find((a) => a.id === l.from)?.label} \u2192 ${lanes.find((a) => a.id === l.to)?.label}`}</span>
                  <span className={cn("text-sm font-medium", l.refusal && "text-[var(--brand-red)]")}>{l.text}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
