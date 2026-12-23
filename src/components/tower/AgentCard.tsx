import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { KIND_WORDS } from "@/lib/sim/agentKinds";
import { agentSettings, partyFace, towerAgent } from "@/lib/sim/towerAgents";
import { settingMeaning } from "@/lib/sim/coordination";
import { AGENT_ICONS } from "./agentIcons";

export type Draft = Record<string, unknown>;

interface Props {
  agent: string | null;
  onClose: () => void;
  /** Values the recorded run used where they differ from the engine's defaults. */
  recorded: Draft;
  draft: Draft;
  onDraft: (next: Draft) => void;
  /** How each LLM-capable agent decides in the next run. */
  minds: Record<string, "rules" | "judgement">;
  onMind: (agent: string, kind: "rules" | "judgement") => void;
}

const Label = ({ children }: { children: string }) => (
  <h3 className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{children}</h3>
);

/** One agent: its job, its rules in plain words, and the settings that govern them. */
export function AgentCard({ agent, onClose, recorded, draft, onDraft, minds, onMind }: Props) {
  const a = agent ? towerAgent(agent) : null;
  const face = agent ? partyFace(agent) : null;
  const Icon = face ? AGENT_ICONS[face.icon] : null;
  const settings = a ? agentSettings(a, { ...recorded, ...draft }) : [];
  const set = (key: string, value: unknown) => {
    const next = { ...draft };
    const base = Object.prototype.hasOwnProperty.call(recorded, key) ? recorded[key] : settings.find((s) => s.def.key === key)?.def.default;
    if (value === base) delete next[key]; else next[key] = value;
    onDraft(next);
  };
  return (
    <Sheet open={!!a} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col gap-5 overflow-y-auto sm:max-w-md" data-testid="agent-card">
        {a && face && Icon && (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="flex items-center gap-2 text-base"><Icon className="h-4 w-4" aria-hidden />{face.label}</SheetTitle>
              <SheetDescription>{a.job}</SheetDescription>
            </SheetHeader>
            <section className="flex flex-col gap-2">
              <Label>Rules</Label>
              <ol className="flex flex-col gap-1.5 text-sm">
                {a.rules.map((r, i) => (
                  <li key={r} className="flex gap-2"><span className="w-4 shrink-0 tabular-nums text-muted-foreground">{i + 1}</span>{r}</li>
                ))}
              </ol>
            </section>
            <section className="flex flex-col gap-2">
              <Label>Settings</Label>
              <ul className="flex flex-col divide-y divide-[var(--hair-divider)] rounded-sm border border-[var(--hair-border)]">
                {settings.map(({ def, value, words }) => {
                  const changed = Object.prototype.hasOwnProperty.call(draft, def.key);
                  const numeric = def.kind === "number" || def.kind === "integer" || def.kind === "nullable_number";
                  return (
                    <li key={def.key} className="flex items-center gap-3 px-3 py-2" data-setting={def.key} data-changed={changed || undefined}>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-medium">{def.label}</span>
                        <span className={cn("text-xs", changed ? "font-medium text-foreground" : "text-muted-foreground")}>
                          {changed ? `Changed: ${numeric ? settingMeaning(def.key, value) ?? words : words}` : words}
                        </span>
                      </span>
                      {def.kind === "boolean" ? (
                        <Switch checked={value === true} onCheckedChange={(v) => set(def.key, v)} aria-label={def.label} />
                      ) : numeric ? (
                        <Input type="number" inputMode="decimal" aria-label={def.label} className="h-11 w-24 text-right tabular-nums md:h-8"
                          min={def.min} max={def.max} step={def.kind === "integer" ? 1 : "any"}
                          value={typeof value === "number" ? value : ""} placeholder="none"
                          onChange={(ev) => set(def.key, ev.target.value === "" ? null : Number(ev.target.value))} />
                      ) : (
                        <span className="text-sm tabular-nums">{String(value)}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted-foreground">A change applies to the next run. The figures on the page stay those of the run shown.</p>
            </section>
            {a.judgement && (
              <section className="flex flex-col gap-2">
                <Label>How it decides</Label>
                <div role="radiogroup" aria-label="How it decides" className="grid grid-cols-2 gap-2">
                  {(["rules", "judgement"] as const).map((k) => {
                    const on = (minds[a.id] ?? "rules") === k;
                    return (
                      <button key={k} type="button" role="radio" aria-checked={on} data-mind={k} onClick={() => onMind(a.id, k)}
                        className={cn("min-h-11 rounded-sm border px-3 py-2 text-left text-sm", on ? "border-foreground bg-foreground text-background" : "border-[var(--hair-rule)] hover:bg-muted/50")}>
                        {k === "rules" ? "Fixed rules" : "Generative AI"}
                        <span className="block text-[11px] opacity-70">{KIND_WORDS[k]}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  With generative AI the agent picks a strategy from a fixed menu. It never sets a quantity, and every run records what it was shown and what it chose.
                </p>
              </section>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
