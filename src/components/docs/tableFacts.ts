// The facts behind §6.3 section 3's table pages — WP 5.2b.
//
// Split out of `tableRef.tsx` because these are functions and types, not
// components, and a module that exports both breaks fast refresh for everything
// that imports it. The reasoning that matters is with the code below; the
// rendering that uses it is next door.
//
// Nothing here types a unit, a constraint, a default or an engine field. If a
// page needs a fact these cannot reach, the fix is a sidecar edit and a
// regenerate — never a literal. The two declarations at the bottom are the
// APPLICATION's facts (which tab offers a file, what a direct upload accepts),
// which no sidecar can carry; `uploadRoute.test.ts` reads each back out of the
// code it describes.

import {
  REFERENCE_TABLES,
  type RefColumn,
  type RefTable,
} from "@/components/docs/generated/reference.generated";
import { UPLOAD_ASSETS, type UploadAsset } from "@/components/docs/generated/policy.generated";
import { ALL_PAGES } from "@/components/docs/registry";

/** The contract row for a table, by name. Throws rather than rendering a blank. */
export function refTable(name: string): RefTable {
  const t = REFERENCE_TABLES.find((x) => x.table === name);
  if (!t) {
    // A page pointing at a table the contract does not describe is a broken
    // page, and a silent empty section is the worst way to find that out.
    throw new Error(
      `tableRef: no contract entry for "${name}". Either the sidecar is missing ` +
        `or the registry's \`table\` key is stale — registry.test.ts checks the ` +
        `schema, not the contract, so the two can disagree.`,
    );
  }
  return t;
}

// ── the columns of the file ────────────────────────────────────────────────

/**
 * What three uploads accept that the ingestion contract does not describe (§4 D56).
 *
 * Their sidecars carry no `csv_header`, because no header-to-column mapping
 * exists: the upload passes each cell to the column of the same name. So the
 * file's columns are declared here, and `uploadRoute.test.ts` compares them
 * with the database function that writes the rows and with the header line of
 * the template the panel offers.
 */
export type DirectUpload = {
  required: string[];
  optional: string[];
  /** What a blank cell in a required column does; these uploads do not all refuse it. */
  requiredBlank: string;
  /** What a second upload of the same rows does. */
  again: string;
};
export const DIRECT_UPLOADS: Record<string, DirectUpload> = {
  node_list: {
    required: ["node_id"],
    optional: ["description_text", "location_text", "longitude", "latitude"],
    requiredBlank: "the upload panel shows an error and offers no Upload button.",
    again: "Replaces the description and the place of every node in the file. A blank cell clears what is stored.",
  },
  network_nodes: {
    required: ["uid"],
    optional: [
      "depth", "name", "country", "industry", "website", "traded_as",
      "number_of_employees", "revenue", "lat", "long", "is_seed",
    ],
    requiredBlank: "the upload does not notice. The company is stored without a code, and no connection can refer to it.",
    again: "Fails as long as the project still holds companies with the same `uid`. Delete the old ones first.",
  },
  network_edges: {
    required: ["src_uid", "dst_uid"],
    optional: ["relation_type", "relative_revenue", "relative_revenue_percentage", "depth", "direction"],
    requiredBlank: "the upload does not notice. The connection is stored, and the network pages leave it out.",
    again: "Adds every connection a second time. Delete the old ones first.",
  },
};

/** Columns the user types, in the order the contract (or the direct upload) declares them. */
export function typed(t: RefTable): RefColumn[] {
  const direct = DIRECT_UPLOADS[t.table];
  if (!direct) return t.columns.filter((c) => c.csvHeader);
  return [...direct.required, ...direct.optional].flatMap((name) => t.columns.filter((c) => c.name === name));
}

/** Columns the system fills in. Shown, never hidden — they are on the row too. */
export function filled(t: RefTable): RefColumn[] {
  const file = new Set(typed(t).map((c) => c.name));
  return t.columns.filter((c) => !file.has(c.name));
}

/** The upload refuses a row that leaves this column blank. */
export const isRequired = (t: RefTable, c: RefColumn): boolean =>
  c.blank === "reject" || c.required || Boolean(DIRECT_UPLOADS[t.table]?.required.includes(c.name));

// ── "If you leave it blank" ────────────────────────────────────────────────

/** One rule about a cell's value: when it applies, what stands in, where the reader sees it. */
export type BlankRule = {
  /** `null` for the blank cell itself; otherwise a clause that follows "If". */
  when: string | null;
  value: string;
  /** Where the reader SEES that it happened, where the contract says (T2). */
  visibleAs: string | null;
};

/**
 * What happens to a cell without a usable value — resolved, never written.
 *
 * Every declared substitution is returned, not only the first. A column can
 * have more than one ("blank" and "0" are two rules on a lane's price), and a
 * page that showed the first alone would hide the second (§5.3 T2). The
 * engine's own fallback answers only for a column that declares none.
 *
 * An empty list on an optional column means the contract does not answer. The
 * page then says so (T3) rather than guessing.
 */
export function blankRules(c: RefColumn): BlankRule[] {
  const rules: BlankRule[] = c.substitutions.map((s) => ({
    when: s.when === "blank" ? null : s.when,
    value: s.value,
    visibleAs: s.visibleAs,
  }));
  if (!rules.length && c.engineMissingDefault) {
    rules.push({ when: null, value: c.engineMissingDefault, visibleAs: null });
  }
  // Where the upload refuses a blank cell, the rule can only meet a row that was
  // stored before it did. Without saying so, two lines under each other would give
  // the same blank cell two different answers.
  if (c.blank === "reject" || c.required) {
    return rules.map((r) => (r.when === null ? { ...r, when: "it is blank in a row stored before the upload refused that" } : r));
  }
  return rules;
}

/**
 * The unit a column's heading names.
 *
 * A duration whose unit is named by a neighbour is STORED in weeks and TYPED in
 * the neighbour's unit. Printing "weeks" beside `lead_time` told a planner who
 * typed days that the number was already in weeks.
 */
export function headingUnit(c: RefColumn): string | null {
  if (c.unitColumn && c.unit === "weeks") return `unit in \`${c.unitColumn}\``;
  return c.unit;
}

/**
 * The row key a table declares, and whether the database enforces it.
 *
 * "Enforced" means the declared key is the landed unique index — the only
 * case in which uploading the same rows twice updates them rather than adding
 * them again. Read by `RowKeyTable` and by a reference page's
 * upload card, so they cannot say different things about re-uploading.
 */
export function rowKey(t: RefTable) {
  // A sidecar states `natural_key_intended` only where it differs from what
  // landed (R5 fails a table whose two disagree). Where it is null and the
  // landed key carries no surrogate `id`, the landed unique key IS the natural
  // key — the item masters, since WP 3.3 — and it is enforced by definition.
  if (t.naturalKeyIntended === null && t.naturalKey.length > 0 && !t.naturalKey.includes("id")) {
    return { key: t.naturalKey, enforced: true };
  }
  const key = t.naturalKeyIntended ?? [];
  const enforced = key.length > 0 && key.every((k) => t.naturalKey.includes(k)) && t.naturalKey.length > 1;
  return { key, enforced };
}

/** Columns an analysis wrote, from the contract's declared `computed_by`. */
export const computedColumns = (t: RefTable) => t.columns.filter((c) => c.computedBy);
/** Everything else on the row — what a person or a discovery run supplied. */
export const suppliedColumns = (t: RefTable) => t.columns.filter((c) => !c.computedBy);

// ── the file a reader actually downloads (§4 D110) ─────────────────────────

/**
 * The wizard dataset that loads a table, and the assets it offers.
 *
 * Two routes, in order, and the order is the point. A table whose sidecar
 * carries `ingest_dataset` answers for itself — that is the contract, and it is
 * the route `ingest-file` builds its own parser from, so the manual and the
 * uploader cannot disagree about which dataset a table belongs to. The four
 * tables outside the ingestion contract (§4 D56) have no such block and must
 * not be given one; their binding is declared beside `table` in the docs
 * registry, where `docsAssets.test.ts` checks it resolves and checks it never
 * shadows a contract answer.
 *
 * Returns `null` when neither route answers — a table with no upload at all —
 * so a page renders nothing rather than an empty download button.
 */
export function uploadAssetFor(table: RefTable): UploadAsset | null {
  const declared =
    table.ingestDataset?.wizardId ??
    ALL_PAGES.find((p) => p.section === 3 && p.table === table.table)?.wizardId ??
    null;
  if (!declared) return null;
  return UPLOAD_ASSETS.find((a) => a.id === declared) ?? null;
}

/**
 * Where the upload panel offers a dataset: the tab, and the choice inside it.
 *
 * The labels are the ones on screen, and `uploadRoute.test.ts` reads them back
 * out of `UploadWizard.tsx` — a tab renamed there fails here instead of sending
 * a planner to a tab that does not exist. `null` means the dataset has a
 * template and a parser and NO tab: the card says that rather than a route.
 */
export type UploadRoute = { tab: string; choose?: string };
export const UPLOAD_ROUTES: Record<string, UploadRoute | null> = {
  bom_single_level: { tab: "BOM" },
  bom_multi_level: { tab: "BOM" },
  inbound_logistics: { tab: "Inbound" },
  outbound_logistics: { tab: "Outbound" },
  item_master_materials: { tab: "Item Master", choose: "Materials" },
  item_master_products: { tab: "Item Master", choose: "Products" },
  item_master_suppliers: { tab: "Item Master", choose: "Suppliers" },
  item_master_customers: { tab: "Item Master", choose: "Customers" },
  node_list: { tab: "Node List" },
  network_nodes: { tab: "Deep Tier Network", choose: "CSV Files" },
  network_edges: { tab: "Deep Tier Network", choose: "CSV Files" },
  deep_tier_json: { tab: "Deep Tier Network", choose: "JSON File" },
  demand_forecasts: null,
  tier2_suppliers: null,
  tier3_suppliers: null,
};
