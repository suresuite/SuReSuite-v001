// The facts behind the three stage pages, read from the grid's own modules.
//
// Functions, not components, for the reason `tableFacts.ts` exists: a module that
// exports both breaks fast refresh for everything importing it.
//
// Nothing about a column is typed here. Its heading is the one on screen, whether a run
// reads it is the grid's own answer (`cellEngineRead`, the rule behind the "not simulated"
// badge in the cell), and the file it starts from is the grid's own declaration.

import { POLICY_PARAMS } from "@/components/policies/policyGridUi";
import { cellEngineRead } from "@/lib/policies/cellEngineRead";
import {
  COLUMN_FIT, FG_POLICY_PARAMS, shortLabelFor, STAGE_TABLE_SPEC, type ColSpec,
} from "@/lib/policies/columnSpecs";
import type { PolicyStage } from "@/components/docs/stageText";

/** The grid's columns for a stage, without the cells that only group others. */
export function stageColumns(stage: PolicyStage): ColSpec[] {
  return STAGE_TABLE_SPEC[stage].cols.filter((c) => !c.synthetic);
}

export interface ColumnFacts {
  /** The heading a planner sees. */
  heading: string;
  /** The small line under it, or where a parameter sits. */
  sub: string | null;
  /** False when the grid marks the cell as not simulated. */
  reaches: boolean;
  readOnly: boolean;
  /** The upload the cell starts from, as `file.column`, or null when it is only set here. */
  startsFrom: string | null;
  /** The name it is stored, exported and sent through the API under. */
  stored: string;
}

/** The symbols a parameter carries inside the Replenishment cell: `reorder_point` is s or R. */
function symbolsOf(stage: PolicyStage, field: string): string[] {
  const lists = Object.values(stage === "plant" ? FG_POLICY_PARAMS : POLICY_PARAMS);
  return [...new Set(lists.flat().filter((p) => p.field === field).map((p) => p.symbol))];
}

export function columnFacts(stage: PolicyStage, col: ColSpec): ColumnFacts {
  const symbols = col.vectorGroup ? symbolsOf(stage, col.field) : [];
  const own = shortLabelFor(stage, col.field, col.label);
  return {
    heading: symbols.length ? `Replenishment: ${symbols.join(" or ")}` : own,
    sub: symbols.length ? null : (COLUMN_FIT[col.field]?.sub ?? null),
    reaches: cellEngineRead(stage, col).reaches,
    readOnly: col.readOnly === true,
    startsFrom: col.master
      ? `${col.master.table}.${col.master.field}`
      : col.field === "material_price"
        ? "inbound_logistics.unit_price"
        : null,
    stored: `${col.family}.${col.field}`,
  };
}
