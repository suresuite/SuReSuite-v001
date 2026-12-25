// The reference data the manual ships, compared with the data contract.
//
// `reference.generated.ts` is stored short, because every reader downloads it:
// a column is a row of values, its description sits in a second list, and empty
// facts are left out. That is safe only while the full form comes back exactly.
// One entry too few in one of the lists would put every description after it
// under the wrong column, and the page would look perfectly normal.
//
// So this reads the contract itself, not the generator, and compares value by
// value.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TIERS } from "../generated/dataModel.generated";
import { REFERENCE_TABLES } from "../generated/reference.generated";

type ContractColumn = {
  name: string; type: string; nullable: boolean; meaning?: string; unit?: string | null;
  primary_key?: boolean; unit_column?: string | null; computed_by?: string | null;
  references?: { table: string; on_delete?: string | null } | null;
  substitutions?: { when?: string; value?: string; visible_as?: string | null }[] | null;
  engine?: { consumed_by?: string; missing_default?: string; transform?: string } | null;
  ingest?: { csv_header?: string; required?: boolean; validate?: string; rule?: { kind?: string; blank?: string } } | null;
};
type ContractTable = {
  table: string; tier: string; tier_name: string; grain?: string; columns: ContractColumn[];
  natural_key_unique?: { columns: string[] }[]; natural_key_intended?: string[] | null;
  constraints: { kind: string; definition: string }[];
  ingest_dataset?: { wizard_id: string; server_set?: string[] } | null;
  governance?: { min_project_role?: string | null; audited?: boolean } | null;
  rls?: { enabled?: boolean };
};

const ROOT = join(__dirname, "..", "..", "..", "..");
const contract = JSON.parse(readFileSync(join(ROOT, "build", "data-contract.generated.json"), "utf8")) as {
  tables: Record<string, ContractTable>;
};
const tables = Object.values(contract.tables);
/** The contract keeps the line breaks of its source; a page does not. */
const line = (s?: string) => (s ?? "").replace(/\s+/g, " ").trim();

describe("the reference data the manual ships", () => {
  it("holds every table of the contract, in the same order", () => {
    expect(REFERENCE_TABLES.map((t) => t.table)).toEqual(tables.map((t) => t.table));
  });

  it.each(tables.map((t) => [t.table, t] as const))("says of %s what the contract says", (name, t) => {
    const { columns, ...facts } = REFERENCE_TABLES.find((x) => x.table === name)!;
    expect(facts).toEqual({
      table: t.table,
      tier: t.tier,
      grain: line(t.grain),
      naturalKey: (t.natural_key_unique ?? []).flatMap((k) => k.columns),
      naturalKeyIntended: t.natural_key_intended ?? null,
      checks: t.constraints.filter((c) => c.kind === "CHECK").map((c) => c.definition),
      ingestDataset: t.ingest_dataset
        ? { wizardId: t.ingest_dataset.wizard_id, serverSet: t.ingest_dataset.server_set ?? [] }
        : null,
      governance: t.governance
        ? { minProjectRole: t.governance.min_project_role ?? null, audited: Boolean(t.governance.audited) }
        : null,
      rls: { enabled: Boolean(t.rls?.enabled) },
    });
    expect(columns).toEqual(
      t.columns.map((c) => ({
        name: c.name,
        type: c.type,
        nullable: c.nullable,
        meaning: line(c.meaning),
        unit: c.unit ?? null,
        csvHeader: c.ingest?.csv_header ?? null,
        required: Boolean(c.ingest?.required),
        validate: c.ingest?.validate ?? null,
        primaryKey: Boolean(c.primary_key),
        references: c.references ? { table: c.references.table, onDelete: c.references.on_delete ?? null } : null,
        substitutions: (c.substitutions ?? []).map((s) => ({
          when: line(s.when), value: line(s.value), visibleAs: s.visible_as ?? null,
        })),
        blank: c.ingest?.rule?.kind ? (c.ingest.rule.blank ?? null) : null,
        engineField: c.engine?.consumed_by ?? null,
        engineMissingDefault: c.engine?.missing_default ?? null,
        engineTransform: c.engine?.transform ?? null,
        unitColumn: c.unit_column ?? null,
        computedBy: c.computed_by ?? null,
      })),
    );
  });

  it("puts every table under its own tier, with its own name for the tier", () => {
    const listed = TIERS.flatMap((tier) =>
      tier.tables.map((t) => ({ table: t.table, tier: tier.tier, name: tier.name, grain: t.grain, columns: t.columns })),
    );
    const sort = (xs: typeof listed) => [...xs].sort((a, b) => a.table.localeCompare(b.table));
    expect(sort(listed)).toEqual(
      sort(tables.map((t) => ({
        table: t.table, tier: t.tier, name: t.tier_name, grain: line(t.grain), columns: t.columns.length,
      }))),
    );
  });
});
