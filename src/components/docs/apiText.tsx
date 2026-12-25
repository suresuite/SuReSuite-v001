// The public API and the Python library in words.
//
// WHICH addresses, fields, limits and error codes exist comes from the gateway itself
// (`API_ROUTES`, `API_BODIES`, `API_ERRORS`, generated); which functions exist comes from
// `python/suresuite/`. This file says what each one is for. `apiText.test.ts` fails when
// one of them has no text here, or when a text here belongs to nothing.
//
// Every statement was tried against the running gateway with a key made on the
// Developer API page, on the tutorial's project.

import type { ReactNode } from "react";
import { DocLink, Term } from "@/components/docs/prose";
import type { ApiField } from "@/components/docs/generated/policy.generated";

// ── Rights ────────────────────────────────────────────────────────────────────

/** The rights in the order of the dialog "Create API key". */
export const SCOPE_TEXT: Record<string, ReactNode> = {
  "read:data": "Read the projects and their frozen data with all rows, and download the engine.",
  "write:data": "Save the data as it is now as a frozen version. It cannot upload or change data.",
  "read:policies": "Read the policies and the saved policy versions.",
  "write:policies": "Change the project's policies and save them as a version.",
  "read:runs": "Read scenarios, runs and results.",
  "write:runs": "Create scenarios, start runs and cancel them.",
  "admin:keys": "List the organization's keys and revoke them. Only a program that looks after keys needs it.",
};

// ── Addresses ─────────────────────────────────────────────────────────────────

export interface RouteGroup {
  id: string;
  title: string;
  /** Handler names, in the order of the page. */
  routes: string[];
}

export const ROUTE_GROUPS: RouteGroup[] = [
  {
    id: "projects-and-data",
    title: "Projects and data",
    routes: ["listProjects", "getProject", "listDatasetVersions", "getDatasetVersion", "freezeDataset"],
  },
  {
    id: "policies",
    title: "Policies",
    routes: ["listPolicyVersions", "getPolicyVersion", "snapshotPolicyVersion", "getPolicies", "putPolicies", "getPolicyCatalog"],
  },
  { id: "scenarios", title: "Scenarios", routes: ["listScenarios", "createScenario"] },
  {
    id: "runs",
    title: "Runs",
    routes: ["createRun", "getRun", "getRunReplications", "getRunValidation", "cancelRun", "addRunReps"],
  },
  { id: "engine-and-keys", title: "Engine and keys", routes: ["getEngine", "getKey", "listKeys", "revokeKey"] },
];

/** What one address does, and what comes back. Keyed by the gateway's handler. */
export const ROUTE_TEXT: Record<string, { what: ReactNode; answer: ReactNode }> = {
  listProjects: {
    what: "The projects your key may read, the newest first.",
    answer: (
      <>
        <Term>id</Term>, <Term>name</Term>, <Term>plant_name</Term>, <Term>supply_chain_model</Term>, organization and
        dates.
      </>
    ),
  },
  getProject: { what: "One project.", answer: "The same fields." },
  listDatasetVersions: {
    what: "All frozen versions of the data, without their rows.",
    answer: (
      <>
        For each version <Term>id</Term>, <Term>version_no</Term>, <Term>label</Term>, <Term>graph_hash</Term> and the
        date.
      </>
    ),
  },
  getDatasetVersion: {
    what: (
      <>
        One version with its rows. <Term>{"{version}"}</Term> is an id or the word <Term>latest</Term>. Add{" "}
        <Term>?tables=suppliers,inbound</Term> to receive only these tables.
      </>
    ),
    answer: (
      <>
        <Term>snapshot.inputs</Term> holds the tables a simulation reads: suppliers, materials, products, customers, bom,
        bom_multi_level, inbound and outbound. <Term>snapshot.network</Term> holds the tables of the network pages.
      </>
    ),
  },
  freezeDataset: {
    what: "Saves the data as it is now as a version. If nothing has changed, you receive the existing version.",
    answer: (
      <>
        <Term>id</Term>, <Term>label</Term>, <Term>graph_hash</Term>, <Term>created_at</Term>.
      </>
    ),
  },
  listPolicyVersions: {
    what: "All saved policy versions, without their content.",
    answer: (
      <>
        For each version <Term>id</Term>, <Term>version_no</Term>, <Term>label</Term>, <Term>policy_hash</Term>, the date
        and the number of runs that used it.
      </>
    ),
  },
  getPolicyVersion: {
    what: (
      <>
        One saved version with its content. <Term>{"{version}"}</Term> is an id or the word <Term>latest</Term>.
      </>
    ),
    answer: (
      <>
        <Term>snapshot.defaults</Term> holds the settings of the whole project, <Term>snapshot.overrides</Term> the values
        of single rows.
      </>
    ),
  },
  snapshotPolicyVersion: {
    what: "Saves the policies as they are now as a version. Every run needs one. If nothing has changed, you receive the existing version.",
    answer: (
      <>
        <Term>id</Term>, <Term>label</Term>, <Term>policy_hash</Term>, <Term>created_at</Term>.
      </>
    ),
  },
  getPolicies: {
    what: "The policies as they are stored now, saved as a version or not.",
    answer: (
      <>
        <Term>defaults</Term> and <Term>overrides</Term>, as in a version.
      </>
    ),
  },
  putPolicies: {
    what: (
      <>
        Changes the stored policies. What you send <strong>replaces</strong> what is there, one family at a time: read the
        family first, change it, and send all of it. Nothing can be removed this way. There is no undo, so save a version
        before you write.
      </>
    ),
    answer: <Term>{'{"ok": true}'}</Term>,
  },
  getPolicyCatalog: {
    what: (
      <>
        The policies the engine knows, with the settings and the data each one needs. The settings carry the engine's names
        here. The stored policies use other names, so copy those from a saved version.
      </>
    ),
    answer: (
      <>
        <Term>engine_version</Term>, <Term>policies</Term>, <Term>kpis</Term>, <Term>base_data_requirements</Term>.
      </>
    ),
  },
  listScenarios: {
    what: "The scenarios of a project, the newest first.",
    answer: (
      <>
        The fields of the next address, with <Term>id</Term> and dates. One thing is missing: whether the warm-up is
        fixed. <DocLink to="python-library#same-numbers">When your numbers differ</DocLink> says why that matters.
      </>
    ),
  },
  createScenario: {
    what: "Creates a scenario. It appears in the Simulation Lab. Sending the same request twice creates two.",
    answer: (
      <>
        <Term>id</Term>, <Term>name</Term>, <Term>horizon_days</Term>, <Term>replications</Term>, <Term>seed</Term>,{" "}
        <Term>created_at</Term>.
      </>
    ),
  },
  createRun: {
    what: (
      <>
        Starts a run of one scenario with one policy version, on the data as it is now. Send the header{" "}
        <Term>Idempotency-Key</Term> as well, so that a repeated request does not start a second run (
        <DocLink to="rate-limits-and-idempotency#idempotency">how it works</DocLink>).
      </>
    ),
    answer: (
      <>
        <Term>run_id</Term>, <Term>status</Term>, <Term>policy_hash</Term>, <Term>graph_hash</Term>. If{" "}
        <Term>gate_skipped</Term> is <Term>true</Term>, the check of the data could not be done and the run started without
        it.
      </>
    ),
  },
  getRun: {
    what: (
      <>
        One run. Ask again every few seconds until <Term>status</Term> is <Term>done</Term>, <Term>failed</Term> or{" "}
        <Term>cancelled</Term>.
      </>
    ),
    answer: (
      <>
        <Term>aggregate_kpis</Term> holds the average of every measure, <Term>ci_half_widths</Term> the ± of its 95%
        range, <Term>warmup_detected_at</Term> the week in which measuring starts. The versions of data, policies and
        engine are named too, and <Term>error_message</Term> if the run failed.
      </>
    ),
  },
  getRunReplications: {
    what: (
      <>
        The results of every single repeat. Add <Term>?include=time_series</Term> for the weekly values.
      </>
    ),
    answer: (
      <>
        <Term>rep_index</Term>, <Term>seed_used</Term>, <Term>kpis</Term> and more for each repeat. The weekly values come
        as one Parquet file: <Term>series.url</Term> is valid for ten minutes. They are totals over all materials; for one
        material see <DocLink to="python-library#weekly-stock">Weekly stock of one material</DocLink>. If{" "}
        <Term>series.location</Term> is <Term>expired</Term>, only the averages are left.
      </>
    ),
  },
  getRunValidation: {
    what: (
      <>
        Whether the run belongs to a <DocLink to="model-validation">Validated Model</DocLink>.
      </>
    ),
    answer: (
      <>
        <Term>status</Term> is <Term>validated</Term>, <Term>stale</Term> or <Term>unvalidated</Term>. Here,{" "}
        <Term>stale</Term> means that a newer model has replaced this one, or that the run used other data, policies or
        settings than the model. On the screen, the same word beside a result means another version of the engine.
      </>
    ),
  },
  cancelRun: {
    what: "Stops a run that is waiting or running. A finished run stays as it is, although the answer reads the same.",
    answer: (
      <>
        <Term>run_id</Term> and <Term>{'"status": "cancelled"'}</Term>.
      </>
    ),
  },
  addRunReps: {
    what: "Meant to add repeats to a run. At the moment it has no effect: the request is accepted, and nothing is calculated. Create a scenario with more repeats instead.",
    answer: (
      <>
        <Term>run_id</Term>, <Term>added</Term>.
      </>
    ),
  },
  getEngine: {
    what: (
      <>
        The simulation engine for your own computer. Add <Term>?version=</Term> with a version or an exact build for an
        older one. The Python library does this for you with <Term>install_engine</Term>.
      </>
    ),
    answer: (
      <>
        <Term>engine_version</Term>, <Term>engine_build</Term>, and for every file a link that is valid for ten minutes and
        its SHA-256.
      </>
    ),
  },
  getKey: {
    what: "What your key may do at this moment. A good first line of a program: it can stop at once and say which right is missing.",
    answer: (
      <>
        <Term>scopes</Term>, <Term>project_ids</Term> (<Term>null</Term> means all projects), <Term>env</Term>, and in{" "}
        <Term>principal</Term> whose key it is: a person&apos;s or the organization&apos;s.
      </>
    ),
  },
  listKeys: {
    what: "The keys of the organization, without their secrets. This is the only place that shows the last day of a key.",
    answer: (
      <>
        <Term>name</Term>, <Term>key_prefix</Term>, <Term>scopes</Term>, <Term>status</Term>, <Term>expires_at</Term>,{" "}
        <Term>last_used_at</Term> and more.
      </>
    ),
  },
  revokeKey: {
    what: "Stops a key at once and for good.",
    answer: (
      <>
        <Term>id</Term> and <Term>{'"status": "revoked"'}</Term>.
      </>
    ),
  },
};

// ── Fields of a request ───────────────────────────────────────────────────────

/** What to write into each field. Keyed by the gateway's schema, then by the field. */
export const FIELD_TEXT: Record<string, Record<string, ReactNode>> = {
  Label: {
    label: "A name for the version.",
  },
  PoliciesPut: {
    defaults: "The settings of the whole project, by family. A family you send replaces the stored one completely.",
    fulfillment_strategy: (
      <>
        A label of the project, for example <Term>make_to_order</Term>. The engine does not use it: each product's own
        setting decides.
      </>
    ),
    overrides: "Values of single rows. An entry replaces the stored values of the same row and family.",
    "overrides.scope": (
      <>
        Always <Term>node</Term>.
      </>
    ),
    "overrides.target_key": (
      <>
        The row, as its codes joined by two colons: <Term>S-BOARD::M-BOARD</Term>.
      </>
    ),
    "overrides.family": "The family the values belong to.",
    "overrides.patch": (
      <>
        The values, for example <Term>{'{"coverage_weeks": 2, "safety_stock_days": 0}'}</Term>.
      </>
    ),
  },
  ScenarioCreate: {
    name: "The name in the Simulation Lab.",
    description: "Any text.",
    horizon_days: "How long to simulate. A run never covers less than 52 weeks (364 days), so a smaller number has no effect.",
    warmup_days: (
      <>
        Stored, but not used: in a scenario made here, the engine always chooses the{" "}
        <DocLink to="seeds-replications-confidence#warmup">warm-up</DocLink> itself.
      </>
    ),
    replications: (
      <>
        How many <DocLink to="seeds-replications-confidence#how-many">repeats</DocLink> to calculate.
      </>
    ),
    seed: (
      <>
        The <DocLink to="seeds-replications-confidence#seeds">start number</DocLink> of the random draws.
      </>
    ),
    crn: "Leave it on. Scenarios with the same start number then meet the same chance events and can be compared pair by pair.",
    disruption_schedule: "The events. The engine uses the first five and skips the rest.",
    "disruption_schedule.target": (
      <>
        A <Term>supplier_id</Term> of your project, or <Term>plant</Term>. The Simulation Lab stores{" "}
        <Term>supplier:S-BOARD</Term>, which means the same. An event with any other target is skipped, and the answer does
        not say so.
      </>
    ),
    "disruption_schedule.target_type": "Not needed.",
    "disruption_schedule.start_day": "Counted from the start of the project and rounded to weeks: day 112 is week 16. The first possible week is 1.",
    "disruption_schedule.duration_days": "Rounded to weeks: 28 days are 4 weeks. The longest event is 52 weeks.",
    "disruption_schedule.magnitude_pct": "How much of the capacity is lost: 80 leaves 20%, and 100 stops the deliveries. Do not send 0, it counts as 100. For a supplier without a capacity, every number counts as 100.",
    recovery_overrides: "The responses, as the application stores them. The easiest way is to read them from a scenario you made in the Simulation Lab.",
    primary_kpi: "The measure the application shows first. It changes nothing in the calculation.",
  },
  RunCreate: {
    scenario_id: "The scenario.",
    policy_version_id: "The saved policy version.",
    acknowledge_warnings: "Start although the check of the data has warnings. Read them first.",
    force_rerun: "Calculate again although the same result exists.",
  },
  AddReps: {
    n: "How many repeats to add.",
  },
};

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "whole number, 1 to 200, otherwise 10" — the facts of a field, read from the gateway's schema. */
export function fieldFacts(f: ApiField): string {
  const kind = {
    uuid: "id",
    string: "text",
    integer: "whole number",
    number: "number",
    boolean: "true or false",
    array: "list",
    object: "object",
    enum: `one of ${(f.values ?? []).join(" · ")}`,
  }[f.type];
  const range =
    f.type === "string" ? (f.max === undefined ? null : `up to ${plural(f.max, "character", "characters")}`)
    : f.type === "array" ? (f.max === undefined ? null : `up to ${plural(f.max, "entry", "entries")}`)
    : f.min !== undefined && f.max !== undefined ? `${f.min.toLocaleString("en-US")} to ${f.max.toLocaleString("en-US")}`
    : f.min !== undefined ? `${f.min} or more`
    : null;
  const given = typeof f.default === "number" || typeof f.default === "boolean" || (typeof f.default === "string" && f.default);
  const need = f.required ? "required" : given ? `otherwise ${String(f.default)}` : "optional";
  return [kind, range, need].filter(Boolean).join(", ");
}

// ── Errors ────────────────────────────────────────────────────────────────────

/**
 * What a refusal means and what to do. `repeat`: the same request can work later. `says`:
 * the message of a code whose text is written only when it happens, "…" for what differs.
 */
export const ERROR_TEXT: Record<string, { means: ReactNode; repeat?: "wait" | "later"; says?: string[] }> = {
  invalid_cursor: { means: "Use the cursor exactly as the last answer gave it, or leave it out." },
  invalid_json: { means: "The body is not valid JSON. Often a comma is left over or a quotation mark is missing." },
  invalid_request: {
    means: (
      <>
        A field is missing, wrong or unknown. <Term>details</Term> names it: under <Term>fieldErrors</Term> a wrong value,
        under <Term>formErrors</Term> a field that does not exist.
      </>
    ),
  },
  expired_key: { means: "Create a new key. Rotating an expired key does not help." },
  invalid_key: {
    means: (
      <>
        The key is missing, not complete or not one of the platform's. Check that the header begins with{" "}
        <Term>Bearer</Term> and that nothing was lost when you copied the key.
      </>
    ),
  },
  key_owner_inactive: {
    means: "A personal key stops when its owner's account is switched off or leaves the organization. Create another key.",
  },
  org_suspended: { means: "The organization is suspended. A super admin can change that." },
  revoked_key: { means: "Somebody has revoked the key. Create a new one." },
  quota_exceeded: {
    means: "Your organization, or your part of it, has used up its computing time for this month or its storage for results. The message gives the numbers. Ask a super admin.",
    says: ["this run needs … replication-weeks; the organization has … of … left this month", "this run is expected to keep … bytes; the organization keeps … of … bytes — release or let runs expire"],
  },
  missing_scope: {
    means: "The key does not have this right, and rights cannot be added later. Create a new key. A personal key also loses its write: rights when its owner is no longer a modeler or admin.",
  },
  replications_exceeded: {
    means: "The scenario has more repeats than your organization allows in one run. Lower the number.",
    says: ["this run asks for … replications; the limit is … per run"],
  },
  dataset_version_not_found: { means: "Look up the id again in the list of versions." },
  engine_version_not_published: { means: "The message names the versions you can have." },
  key_not_found: { means: "The key does not belong to your organization, or the id is wrong." },
  policy_version_not_found: { means: "Look up the id again in the list of versions." },
  project_not_found: {
    means: "The project does not exist, or your key may not reach it: it belongs to another organization, or the key is limited to other projects. The answer does not say which.",
  },
  route_not_found: {
    means: (
      <>
        The address or the method is wrong. Often a letter is missing, such as <Term>/project</Term> for{" "}
        <Term>/projects</Term>.
      </>
    ),
  },
  run_not_found: { means: "The run does not exist, or its project is out of reach for your key." },
  reuse_available: {
    means: (
      <>
        This result exists already. Read the run named in <Term>details.reuse_candidate.run_id</Term>, or send{" "}
        <Term>{'"force_rerun": true'}</Term>.
      </>
    ),
  },
  payload_too_large: { means: "Send less at once, for example fewer row values." },
  validation_failed: {
    means: (
      <>
        The check of your data found something. <Term>details.findings</Term> lists every point with its message. If{" "}
        <Term>details.ack_required</Term> is <Term>true</Term>, these are only warnings: read them, then send{" "}
        <Term>{'"acknowledge_warnings": true'}</Term>. Otherwise correct the data in the application.
      </>
    ),
  },
  concurrent_runs_exceeded: {
    means: "Your organization already has as many runs waiting or running as this key allows. Wait until one has finished.",
    says: ["the organization has … runs queued or running; the limit is …"],
    repeat: "wait",
  },
  daily_quota_exceeded: {
    means: "Your requests for today are used up. Counting starts again at midnight UTC, whatever Retry-After says.",
    repeat: "later",
  },
  rate_limited: { means: "Too many requests in this minute. Wait as many seconds as Retry-After says.", repeat: "wait" },
  too_many_failed_auths: {
    means: "Too many wrong keys came from your internet address. Correct the key, wait a minute, and try again.",
    repeat: "wait",
  },
  dispatch_failed: {
    means: "The run could not be started, and the message says why. With the two messages above, an id is wrong.",
    says: ["scenario not found", "policy version not found"],
  },
  internal_error: { means: "Something unexpected happened. Try again. If it happens again, report the number in X-Request-Id.", repeat: "later" },
  snapshot_failed: { means: "The version could not be saved. Try again.", repeat: "later" },
  write_failed: { means: "The change could not be saved. Try again.", repeat: "later" },
  auth_unavailable: { means: "The key could not be checked. Try again.", repeat: "later" },
  authz_unavailable: { means: "Access to the project could not be checked. Try again.", repeat: "later" },
  engine_unpublished: { means: "The engine cannot be downloaded at the moment. Ask the operator.", repeat: "later" },
  rate_limiter_unavailable: { means: "Your requests could not be counted, so none is accepted. Try again.", repeat: "later" },
  read_failed: {
    means: (
      <>
        The data could not be read. Try again. In a list of projects or scenarios, a cursor that was not encoded causes it
        too: see <DocLink to="endpoints-and-schemas#paging">Read a long list</DocLink>.
      </>
    ),
    repeat: "later",
  },
};

// ── The Python library ────────────────────────────────────────────────────────

/** The package file this site serves under `/python/`. The test compares it with the folder. */
export const LIBRARY_WHEEL = "suresuite-0.1.0-py3-none-any.whl";

export interface PythonGroup {
  title: string;
  /** Function or method → what it does. `api.` marks a method of the connection. */
  items: Record<string, ReactNode>;
}

/** Everything the package offers, by task. Methods of the client are written `api.name`. */
export const PYTHON_FUNCTIONS: PythonGroup[] = [
  {
    title: "Connect",
    items: {
      "ss.connect": (
        <>
          Opens the connection. Reads the key from <Term>SURESUITE_API_KEY</Term>.
        </>
      ),
      "ss.pick_project": "The project with the id you give, or the newest one your key can see.",
      "api.key": "What the key may do at the moment.",
      "api.projects": "All projects.",
      "api.project": "One project.",
    },
  },
  {
    title: "Read data and policies",
    items: {
      "ss.dataset": (
        <>
          A frozen version of the data. <Term>data.tables</Term> holds one pandas table per file.
        </>
      ),
      "ss.policy": "A saved policy version.",
      "api.dataset_versions": "The list of data versions.",
      "api.policy_versions": "The list of policy versions.",
      "api.dataset_version": "A data version as the API sends it.",
      "api.policy_version": "A policy version as the API sends it.",
      "api.policies": "The policies as they are stored now.",
      "api.policy_defaults": "The same, only the settings of the whole project.",
      "api.catalog": "The policies the engine knows.",
      "api.scenarios": "All scenarios.",
    },
  },
  {
    title: "Simulate on your computer",
    items: {
      "ss.install_engine": (
        <>
          Downloads and installs the engine. <Term>version=</Term> gives you an older one.
        </>
      ),
      "ss.engine_available": "Whether the engine is installed.",
      "ss.simulate": "Calculates a run.",
      "ss.outage": "Describes one disruption.",
      "ss.with_tables": "A copy of the data with some tables changed.",
      "api.engine": "The links to the engine's files.",
    },
  },
  {
    title: "Read results",
    items: {
      "ss.kpi_table": "The results of a run as a table, with the names of the Simulation Lab.",
      "ss.paired_compare": "The difference between two runs, repeat by repeat, as in Compare.",
      "ss.replications_frame": "One line per repeat.",
      "ss.assert_disruption_applied": "Stops with an error if the engine skipped every event.",
      "ss.effective_window": "The weeks a disruption really covered.",
      "ss.capacity_binding": "Which suppliers and products worked at their limit.",
      "ss.plot_series": "A chart of a weekly value, for one or more runs.",
      "ss.plot_kpis": "Bars with the ± range, for one or more runs.",
      "ss.kpi_label": "The name of a measure on screen.",
      "ss.fmt_kpi": "A value written as on screen.",
      "api.series": "The weekly values of a run on the platform.",
      "api.replications": "The repeats of a run on the platform.",
      "api.run": "One run on the platform.",
      "api.validation": "Whether that run belongs to a Validated Model.",
      "ss.export_run_workbook": "Writes the results of a run on the platform to an Excel file.",
    },
  },
  {
    title: "Change something on the platform",
    items: {
      "api.run_and_wait": "Starts a run and waits for the result.",
      "api.dispatch": "Starts a run without waiting.",
      "api.wait": "Waits for a run.",
      "api.cancel": "Stops a run.",
      "api.create_scenario": "Creates a scenario.",
      "ss.stress_scenario": "Creates a copy of a scenario with other disruptions, unless it exists.",
      "ss.baseline_scenario": "The newest scenario without a disruption. Creates one if there is none.",
      "api.freeze_dataset": "Saves the data as a version.",
      "api.snapshot_policies": "Saves the policies as a version.",
      "api.set_policy": "Changes some settings of the whole project.",
      "ss.editing_policies": (
        <>
          For a <Term>with</Term> block: at its end, the settings of the whole project are set back. The values of single
          rows are not.
        </>
      ),
    },
  },
];
