// The control-tower demo project, as the browser holds it: the upload files, the
// policy edits and the scenario that scripts/control_tower_project/build_dataset.py
// writes from the study script. Nothing about the network or the quarter is
// authored here. The "Replay this quarter" panel lands these files through the
// normal upload path and builds the seven arms with the lab's own `ladderArms`.
import suppliersCsv from "../../../scripts/control_tower_project/csv/suppliers.csv?raw";
import materialsCsv from "../../../scripts/control_tower_project/csv/materials.csv?raw";
import productsCsv from "../../../scripts/control_tower_project/csv/products.csv?raw";
import customersCsv from "../../../scripts/control_tower_project/csv/customers.csv?raw";
import bomCsv from "../../../scripts/control_tower_project/csv/bom_single_level.csv?raw";
import inboundCsv from "../../../scripts/control_tower_project/csv/inbound_logistics.csv?raw";
import outboundCsv from "../../../scripts/control_tower_project/csv/outbound_logistics.csv?raw";
import datasetJson from "../../../scripts/control_tower_project/dataset.json";
import policyEditsJson from "../../../scripts/control_tower_project/policy_edits.json";
import scenarioJson from "../../../scripts/control_tower_project/scenario.json";
import { DEFAULT_BUNDLE, type PolicyFamily } from "@/lib/policies/schemas";
import type { OverrideRow } from "@/lib/policies/resolve";
import { ladderArms, readCoordination, type CoordinationConfig } from "./coordination";
import type { ArmKey } from "./demoStory";

export interface ReplayFile {
  /** The committed file under scripts/control_tower_project/csv. */
  file: string;
  /** The upload wizard's dataset kind (`ingest-file`'s `dataset`). */
  dataset: string;
  /** What the progress line calls it. */
  label: string;
  text: string;
}

/** Masters first, then the lanes that refer to them. */
export const REPLAY_FILES: ReplayFile[] = [
  { file: "suppliers.csv", dataset: "item_master_suppliers", label: "suppliers", text: suppliersCsv },
  { file: "materials.csv", dataset: "item_master_materials", label: "materials", text: materialsCsv },
  { file: "products.csv", dataset: "item_master_products", label: "products", text: productsCsv },
  { file: "customers.csv", dataset: "item_master_customers", label: "customers", text: customersCsv },
  { file: "bom_single_level.csv", dataset: "bom_single_level", label: "bill of materials", text: bomCsv },
  { file: "inbound_logistics.csv", dataset: "inbound_logistics", label: "supplier lanes", text: inboundCsv },
  { file: "outbound_logistics.csv", dataset: "outbound_logistics", label: "customer lanes", text: outboundCsv },
];

export const REPLAY_PROJECT = (datasetJson as { project: { name: string; plant: string; model: string; bom_level: string } }).project;

export interface StudyDifference { key: string; study: string; replay: string; words: string }

interface ScenarioFile {
  name: string;
  horizon_days: number;
  replications: number;
  seed: number;
  crn: boolean;
  warmup_mode: "manual" | "auto";
  warmup_days: number;
  demand_model: { kind: string };
  disruption_schedule: Record<string, unknown>[];
  recovery_overrides: Record<string, unknown> & { coordination: Record<string, unknown> };
  differences_from_study: StudyDifference[];
}
const SCENARIO = scenarioJson as unknown as ScenarioFile;

/** What a replay cannot carry from the study, in the words the screen shows. */
export const REPLAY_DIFFERENCES: StudyDifference[] = SCENARIO.differences_from_study;

/** The scenario row's fields (everything but the project and the name). */
export function replayScenarioFields() {
  const { name: _n, differences_from_study: _d, ...fields } = SCENARIO as ScenarioFile & { _about?: string };
  delete (fields as { _about?: string })._about;
  return fields;
}
export const REPLAY_SCENARIO_NAME = SCENARIO.name;

const EDITS = policyEditsJson as unknown as {
  defaults: Partial<Record<PolicyFamily, Record<string, unknown>>>;
  overrides: OverrideRow[];
};

/** Each policy family the project changes, whole: the page's defaults with the edits over them. */
export function replayPolicyDefaults(): Partial<Record<PolicyFamily, Record<string, unknown>>> {
  const out: Partial<Record<PolicyFamily, Record<string, unknown>>> = {};
  for (const [family, patch] of Object.entries(EDITS.defaults) as [PolicyFamily, Record<string, unknown>][]) {
    out[family] = { ...(DEFAULT_BUNDLE[family] as Record<string, unknown>), ...patch };
  }
  return out;
}
export const REPLAY_POLICY_OVERRIDES: OverrideRow[] = EDITS.overrides;

/** The study's seven arms, in ladder order: the key the story uses for each. */
export const REPLAY_ARM_KEYS: ArmKey[] = ["static", "central", "agents_v1", "prepare", "internal", "revenue", "tower"];

export interface ReplayArm { key: ArmKey; suffix: string; coordination: CoordinationConfig }

/** The lab's own ladder over the demo scenario — the same call "Build the ladder" makes. */
export function replayArms(): ReplayArm[] {
  const arms = ladderArms(readCoordination(SCENARIO.recovery_overrides.coordination));
  if (arms.length !== REPLAY_ARM_KEYS.length) throw new Error("the ladder is not seven arms");
  return arms.map((a, i) => ({ key: REPLAY_ARM_KEYS[i], ...a }));
}

/** What the platform makes of the project: the policy snapshot a run binds and the
 *  seven arms. Committed as scripts/control_tower_project/platform.json for the
 *  Python side, and held equal to this by controlTowerProject.test.ts. */
export function platformView() {
  return {
    _about: "GENERATED from src/lib/sim/demoReplayProject.ts by controlTowerProject.test.ts; do not edit.",
    policy: {
      schema_version: 2,
      defaults: { ...DEFAULT_BUNDLE, ...replayPolicyDefaults() },
      overrides: REPLAY_POLICY_OVERRIDES,
    },
    arms: replayArms(),
  };
}
