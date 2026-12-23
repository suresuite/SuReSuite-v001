import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import { HeadsUp, NumberInput, PlainSection } from "./PlainSection";
import {
  DEMAND_SHOCK_RULE,
  describeShock,
  factorToPct,
  pctToFactor,
  newShock,
  shockProblem,
  type DemandRows,
  type DemandShock,
} from "@/lib/sim/demandShocks";
import { TrendingUp } from "lucide-react";

interface Props {
  value: DemandShock[];
  onChange: (next: DemandShock[]) => void;
  rows: DemandRows;
  /** The first measured week, when the scenario states it (manual warm-up). */
  warmupWeek: number | null;
}

/**
 * The scenario's demand changes (multi-agent-coordination.md §11.3): what the
 * customers order, changed by a percentage for some weeks. Part of the world,
 * not a lever: every run of the scenario includes it, with or without the
 * agents, and the agents hear of it only through a demand signal.
 */
export function DemandShockEditor({ value, onChange, rows, warmupWeek }: Props) {
  const [product, setProduct] = useState("");
  const r = DEMAND_SHOCK_RULE;
  const full = value.length >= r.shock_cap;
  const patch = (i: number, p: Partial<DemandShock>) =>
    onChange(value.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const selectCls = cn("w-full px-2.5 text-sm outline-none", FIELD_H, FIELD_BOX);

  return (
    <PlainSection
      icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
      title="Changes in customer demand"
      help="Raise or lower what customers order for a few weeks. Every run of this scenario includes it, with or without the agents."
    >
      {value.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No changes yet. Add one to test a sudden rush of orders, or a drop.
        </p>
      )}
      {value.map((s, i) => {
        const problem = shockProblem(s, rows);
        const buyers = rows.byProduct[s.product_id] ?? [];
        return (
          <div key={i} className="flex flex-col gap-3 rounded-md border border-border/70 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-[13px] font-medium text-foreground">{describeShock(s)}</p>
              <Button type="button" variant="ghost" size="sm"
                className="h-7 min-h-11 px-2 text-xs text-muted-foreground md:min-h-0"
                onClick={() => onChange(value.filter((_, j) => j !== i))}>
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <div className="flex flex-col gap-1">
                <Label className="text-xs font-normal text-muted-foreground">Product</Label>
                <select aria-label="Product" className={selectCls} value={s.product_id}
                  onChange={(e) => patch(i, { product_id: e.target.value, customer_id: null })}>
                  {!rows.products.includes(s.product_id) && <option value={s.product_id}>{s.product_id}</option>}
                  {rows.products.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs font-normal text-muted-foreground">Customer</Label>
                <select aria-label="Customer" className={selectCls} value={s.customer_id ?? ""}
                  onChange={(e) => patch(i, { customer_id: e.target.value || null })}>
                  <option value="">All customers</option>
                  {s.customer_id && !buyers.includes(s.customer_id) && (
                    <option value={s.customer_id}>{s.customer_id}</option>
                  )}
                  {buyers.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <NumberInput label="Starts in week" value={s.start_week} min={r.start_week_min} whole
                onCommit={(n) => patch(i, { start_week: n })} />
              <NumberInput label="Lasts (weeks)" value={s.duration_weeks} min={r.duration_weeks_min}
                max={r.duration_weeks_max} whole onCommit={(n) => patch(i, { duration_weeks: n })} />
              <NumberInput label="Change" suffix="%" value={s.factor} step="5"
                min={factorToPct(r.factor_min)} max={factorToPct(r.factor_max)}
                toShown={factorToPct} fromShown={pctToFactor} onCommit={(f) => patch(i, { factor: f })} />
            </div>
            {problem && <HeadsUp>{problem}</HeadsUp>}
            {warmupWeek != null && s.start_week < warmupWeek && (
              <p className="text-xs text-muted-foreground">
                This starts during the warm-up (before week {warmupWeek}), so only the weeks after it count in the results.
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <Label className="text-xs font-normal text-muted-foreground">Add a change for</Label>
          <select aria-label="New demand change product"
            className={cn(selectCls, !product && "text-muted-foreground")}
            value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Choose a product…</option>
            {rows.products.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={!product || full}
          className="h-9 min-h-11 px-3 text-sm md:min-h-0"
          onClick={() => { onChange([...value, newShock(product, warmupWeek)]); setProduct(""); }}>
          Add
        </Button>
      </div>
      {full && <p className="text-xs text-muted-foreground">A scenario can hold up to {r.shock_cap} demand changes.</p>}
      {rows.products.length === 0 && (
        <p className="text-xs text-muted-foreground">
          This project has no outbound lanes yet, so there are no products to choose from.
        </p>
      )}
    </PlainSection>
  );
}
