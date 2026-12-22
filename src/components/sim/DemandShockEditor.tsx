import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FIELD_BOX, FIELD_H } from "./DisruptionFields";
import {
  DEMAND_SHOCK_RULE,
  describeShock,
  factorLabel,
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
 * customers order, changed by a factor for a window. The world, not a lever —
 * every run of the scenario sees it, with or without the agents, and the agents
 * hear of it only through a demand signal on their own panel.
 */
export function DemandShockEditor({ value, onChange, rows, warmupWeek }: Props) {
  const [product, setProduct] = useState("");
  const r = DEMAND_SHOCK_RULE;
  const full = value.length >= r.shock_cap;
  const patch = (i: number, p: Partial<DemandShock>) =>
    onChange(value.map((s, j) => (j === i ? { ...s, ...p } : s)));

  return (
    <div className="flex flex-col gap-2">
      <Label className="flex items-center gap-1.5 text-[11px]">
        <TrendingUp className="h-3.5 w-3.5" />
        Demand changes
        <span className="font-normal text-muted-foreground">
          — what customers order, changed for a window; every run of this scenario sees it
        </span>
      </Label>
      {value.length === 0 && (
        <p className="text-[11px] text-muted-foreground">
          None. Add a surge (factor above 1) or a drop (below 1) for a product, or for one customer of it.
        </p>
      )}
      {value.map((s, i) => {
        const problem = shockProblem(s, rows);
        const buyers = rows.byProduct[s.product_id] ?? [];
        return (
          <div key={i} className="flex flex-col gap-2 rounded-sm border border-border/60 p-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-medium">{describeShock(s)}</span>
              <Button type="button" variant="ghost" size="sm"
                className="ml-auto h-7 min-h-11 px-2 text-[11px] md:min-h-0"
                onClick={() => onChange(value.filter((_, j) => j !== i))}>
                Remove
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              <div className="flex flex-col gap-1">
                <Label className="text-[10px] text-muted-foreground">Product</Label>
                <select aria-label="Product" className={cn("w-full px-2 outline-none", FIELD_H, FIELD_BOX)}
                  value={s.product_id}
                  onChange={(e) => patch(i, { product_id: e.target.value, customer_id: null })}>
                  {!rows.products.includes(s.product_id) && <option value={s.product_id}>{s.product_id}</option>}
                  {rows.products.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-[10px] text-muted-foreground">Customer</Label>
                <select aria-label="Customer" className={cn("w-full px-2 outline-none", FIELD_H, FIELD_BOX)}
                  value={s.customer_id ?? ""}
                  onChange={(e) => patch(i, { customer_id: e.target.value || null })}>
                  <option value="">Every customer</option>
                  {s.customer_id && !buyers.includes(s.customer_id) && (
                    <option value={s.customer_id}>{s.customer_id}</option>
                  )}
                  {buyers.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <WholeNumber label="From week" value={s.start_week} min={r.start_week_min}
                onCommit={(n) => patch(i, { start_week: n })} />
              <WholeNumber label="For (weeks)" value={s.duration_weeks} min={r.duration_weeks_min}
                max={r.duration_weeks_max} onCommit={(n) => patch(i, { duration_weeks: n })} />
              <div className="flex flex-col gap-1">
                <Label className="text-[10px] text-muted-foreground">Factor ({factorLabel(s.factor)})</Label>
                <FactorInput value={s.factor} onCommit={(f) => patch(i, { factor: f })} />
              </div>
            </div>
            {problem && <span className="text-[10px] text-amber-700 dark:text-amber-400">{problem}</span>}
            {warmupWeek != null && s.start_week < warmupWeek && (
              <span className="text-[10px] text-muted-foreground">
                Starts inside the warm-up (before week {warmupWeek}): only the weeks after it are measured.
              </span>
            )}
          </div>
        );
      })}
      <div className="grid grid-cols-1 items-end gap-2 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-1">
          <Label className="text-[10px] text-muted-foreground">Product</Label>
          <select aria-label="New demand change product"
            className={cn("w-full px-2.5 outline-none", FIELD_H, FIELD_BOX, !product && "text-muted-foreground")}
            value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Choose…</option>
            {rows.products.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={!product || full}
          className="h-8 min-h-11 px-3 text-[11px] md:min-h-0"
          onClick={() => { onChange([...value, newShock(product, warmupWeek)]); setProduct(""); }}>
          Add demand change
        </Button>
      </div>
      {full && (
        <p className="text-[10px] text-muted-foreground">
          The engine takes at most {r.shock_cap} demand changes per scenario.
        </p>
      )}
      {rows.products.length === 0 && (
        <p className="text-[10px] text-muted-foreground">
          This project has no outbound lanes yet, so there is no product a change could name.
        </p>
      )}
    </div>
  );
}

function WholeNumber({
  label, value, min, max, onCommit,
}: { label: string; value: number; min: number; max?: number; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-[10px] text-muted-foreground">{label}</Label>
      <Input type="number" step="1" min={min} max={max} aria-label={label} value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isInteger(n) && n >= min && (max == null || n <= max)) onCommit(n);
        }}
        onBlur={() => setText(String(value))}
        className="h-8 min-h-11 text-xs md:min-h-0" />
    </div>
  );
}

function FactorInput({ value, onCommit }: { value: number; onCommit: (f: number) => void }) {
  const r = DEMAND_SHOCK_RULE;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <Input type="number" step="0.05" min={r.factor_min} max={r.factor_max} aria-label="Factor" value={text}
      onChange={(e) => {
        setText(e.target.value);
        const f = Number(e.target.value);
        if (e.target.value !== "" && f >= r.factor_min && f <= r.factor_max) onCommit(f);
      }}
      onBlur={() => setText(String(value))}
      className="h-8 min-h-11 text-xs md:min-h-0" />
  );
}
