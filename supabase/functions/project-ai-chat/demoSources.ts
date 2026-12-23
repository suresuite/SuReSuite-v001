// Fictional reports written for a demonstration (sourceRegistry.ts,
// `demonstration: true`) are read only where the deployment says
// demonstrations happen: DEMO_SOURCES_ENABLED=true. It is off by default, so
// a made-up report cannot become evidence in a deployment that never asked
// for it. Projects carry no "fictional" mark today, so this is a switch for
// the whole deployment, not for one project.
import type { SourceRegistryEntry } from "../_shared/sourceRegistry.ts";

export function demonstrationSourcesEnabled(): boolean {
  return (Deno.env.get("DEMO_SOURCES_ENABLED") ?? "").trim().toLowerCase() === "true";
}

/** The refusal for a demonstration source where demonstrations are off, or null. */
export function demonstrationRefusal(entry: SourceRegistryEntry): string | null {
  if (entry.demonstration !== true || demonstrationSourcesEnabled()) return null;
  return `source "${entry.source_id}" holds fictional reports for a demonstration, and demonstrations are not ` +
    `enabled in this deployment (DEMO_SOURCES_ENABLED). Use a real registered source.`;
}
