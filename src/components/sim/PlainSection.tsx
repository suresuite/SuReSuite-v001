import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";

/** A titled part of a panel: a heading, one plain sentence under it, an optional
 *  action on the right, then its content. */
export function PlainSection({
  icon, title, help, action, children,
}: { icon?: ReactNode; title: string; help?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="flex items-center gap-1.5 text-[13px] font-medium">
            {icon}
            {title}
          </h4>
          {help && <p className="text-xs text-muted-foreground">{help}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A note that something will not work as set: one calm line, not an alarm. */
export function HeadsUp({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
      {children}
    </p>
  );
}

/** A number field that commits only valid values and restores the last good
 *  one on blur. `toShown`/`fromShown` let it show a percentage of a factor. */
export function NumberInput({
  label, value, min, max, step = "1", whole, suffix, onCommit,
  toShown = (v) => v, fromShown = (v) => v,
}: {
  label: string; value: number; min: number; max?: number; step?: string; whole?: boolean; suffix?: string;
  onCommit: (n: number) => void; toShown?: (v: number) => number; fromShown?: (v: number) => number;
}) {
  const shown = String(toShown(value));
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs font-normal text-muted-foreground">{label}</Label>
      <div className="relative">
        <Input type="number" step={step} min={min} max={max} aria-label={label} value={text}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            const ok = e.target.value !== "" && Number.isFinite(n) && n >= min && (max == null || n <= max)
              && (!whole || Number.isInteger(n));
            if (ok) onCommit(fromShown(n));
          }}
          onBlur={() => setText(shown)}
          className={`h-9 min-h-11 text-sm md:min-h-0 ${suffix ? "pr-8" : ""}`} />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

