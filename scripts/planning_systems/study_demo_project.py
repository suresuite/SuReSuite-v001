"""The paper's question on the demo project, with the platform's own engine.

Nguyen & Ivanov (INCOM 2027) compare MRP, monthly IBP and a weekly multi-agent system.
This script asks the same question of the demo project (scripts/demo_project/dataset.json,
the control-unit assembly) and REGENERATES docs/research/planning-systems-demo.json.

Every run goes through `sim_worker.local.run_from_snapshots`, the function the browser
engine and the `suresuite` package call, so the dataset, the policies and the scenario
are read exactly as a run in the Simulation Lab reads them:

* dataset   the demo project's six input tables, unchanged;
* policies  two versions, the ones scripts/seed_demo_runs.mjs saves in the project:
            "Baseline policies" (the defaults) and "Safety stock 28 days";
* scenario  132 weeks, a full outage of one supplier, and the planning system as
            `recovery_overrides.coordination` (the Lab's own field).

Design, as in the paper: outages of 4, 8, 12 and 16 weeks starting in week 31, 32 or 33,
ten replications with common random numbers, every planning system on the same draws.

    python scripts/planning_systems/study_demo_project.py           # rewrite the file
    python scripts/planning_systems/study_demo_project.py --check   # drift gate
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "sim-worker"), str(ROOT / "scsim")]
from sim_worker.local import run_from_snapshots  # noqa: E402

DATASET = ROOT / "scripts" / "demo_project" / "dataset.json"
OUT = ROOT / "docs" / "research" / "planning-systems-demo.json"
TABLES = ("suppliers", "materials", "products", "bom_multi_level", "inbound", "outbound")
HORIZON_WEEKS, REPS, SEED = 132, 10, 2027
DURATIONS, STARTS, CHART_START = [4, 8, 12, 16], [31, 32, 33], 32

# The planning systems, as the Lab stores them on a scenario.
SYSTEMS = [
    ("mrp", "MRP alone", None),
    ("ibp_monthly", "IBP, monthly cycle", {"enabled": True, "mode": "central", "cycle_weeks": 4, "plan_latency_weeks": 4}),
    ("ibp_weekly", "IBP, weekly cycle", {"enabled": True, "mode": "central"}),
    ("mas_weekly", "MAS, weekly cycle", {"enabled": True, "mode": "mas"}),
]
CHART = {"MRP": "mrp", "IBP": "ibp_monthly", "MAS": "mas_weekly"}
POLICIES = [
    ("baseline", "Baseline policies", {}),
    ("safety_28", "Safety stock 28 days", {"inventory": {"safety_stock_method": "fixed_days", "safety_stock_days": 28}}),
]
# The paper's supplier cases, found in the demo project.
CASES = [("S-MCU", "Main source, with an alternative"), ("S-MCU2", "Second source"),
         ("S-SENS", "Single source"), ("S-PCB", "Single source, long lead time")]


def run(tables, policy, coordination, supplier=None, start=0, duration=0):
    schedule = [] if supplier is None else [{"target": supplier, "target_type": "node", "start_day": start * 7,
                                             "duration_days": duration * 7, "magnitude_pct": 100}]
    scenario = {"horizon_days": HORIZON_WEEKS * 7, "replications": REPS, "seed": SEED, "crn": True,
                "warmup_mode": "auto", "disruption_schedule": schedule}
    if coordination:
        scenario["recovery_overrides"] = {"coordination": coordination}
    out = run_from_snapshots({"schema_version": 2, "inputs": tables},
                             {"schema_version": 2, "defaults": policy, "overrides": []}, scenario,
                             project_model="Make-To-Order")
    return out


def fill(out):
    return round(float(out["run_update"]["aggregate_kpis"]["fill_rate"]), 4)


def weekly(out, warmup):
    """Mean fill rate per week over the replications, for the weeks after the warm-up."""
    s = out["series"]
    by = {}
    for w, f in zip(s["week"], s["fill_rate"]):
        if f is not None and f == f:
            by.setdefault(int(w), []).append(float(f))
    return [round(sum(by[w]) / len(by[w]), 4) if w in by else None for w in range(warmup, HORIZON_WEEKS)]


def build():
    ds = json.loads(DATASET.read_text())
    tables = {k: ds[k] for k in TABLES}
    suppliers = {s["supplier_id"]: s for s in ds["suppliers"]}
    lanes = {}
    for r in ds["inbound"]:
        lanes.setdefault(r["material_id"], []).append(r)
    names = {m["material_id"]: m["name"] for m in ds["materials"]}

    def describe(sid, title):
        mine = [r for r in ds["inbound"] if r["supplier_id"] == sid]
        others = [suppliers[o["supplier_id"]]["name"] for r in mine for o in lanes[r["material_id"]] if o["supplier_id"] != sid]
        share = round(100 * mine[0]["volume"] / sum(o["volume"] for o in lanes[mine[0]["material_id"]]))
        return {"id": sid, "name": suppliers[sid]["name"], "title": title,
                "materials": f"{names[mine[0]['material_id']]}, {share} % of it, lead time {mine[0]['lead_time']} weeks",
                "alternative": ", ".join(others) or "none"}

    engine, warmup, policies = None, None, []
    for pkey, plabel, policy in POLICIES:
        rows, charts, bau_weekly = [], {sid: {} for sid, _ in CASES}, {}
        for skey, slabel, coordination in SYSTEMS:
            base = run(tables, policy, coordination)
            engine = base["engine_version"]
            warmup = int(base["run_update"]["warmup_detected_at"])
            row = {"key": skey, "label": slabel, "none": fill(base)}
            per_supplier = {}
            for d in DURATIONS:
                vals = []
                for sid, _ in CASES:
                    for t0 in STARTS:
                        out = run(tables, policy, coordination, sid, t0, d)
                        vals.append(fill(out))
                        per_supplier.setdefault(sid, {}).setdefault(d, []).append(fill(out))
                        if d == DURATIONS[-1] and t0 == CHART_START:
                            charts[sid][skey] = weekly(out, warmup)
                row[str(d)] = round(sum(vals) / len(vals), 4)
            row["by_supplier"] = {sid: {str(d): round(sum(v) / len(v), 4) for d, v in ds_.items()} for sid, ds_ in per_supplier.items()}
            bau_weekly[skey] = weekly(base, warmup)
            rows.append(row)
        by = {r["key"]: r for r in rows}
        policies.append({
            "key": pkey, "label": plabel, "defaults": policy, "cycles": rows,
            "business_as_usual": {"mean": {k: by[v]["none"] for k, v in CHART.items()},
                                  "weekly": {k: bau_weekly[v] for k, v in CHART.items()}},
            "disruptions": [{"supplier": sid, "from_week": CHART_START, "to_week": CHART_START + DURATIONS[-1] - 1,
                             "mean": {k: by[v]["by_supplier"][sid][str(DURATIONS[-1])] for k, v in CHART.items()},
                             "weekly": {k: charts[sid][v] for k, v in CHART.items()}} for sid, _ in CASES],
        })
    runs = len(POLICIES) * len(SYSTEMS) * (1 + len(DURATIONS) * len(CASES) * len(STARTS))
    return {
        "generated_by": "scripts/planning_systems/study_demo_project.py",
        "project": ds["project"]["name"], "dataset": "scripts/demo_project/dataset.json",
        "engine": engine, "measure": "fill rate: units delivered on time over units ordered (one product, so equal to the value fill rate)",
        "design": {"horizon_weeks": HORIZON_WEEKS, "warmup_weeks": warmup, "replications": REPS, "seed": SEED,
                   "durations": DURATIONS, "starts": STARTS, "runs": runs, "outage": "the supplier ships nothing"},
        "systems": [{"key": k, "label": l, "coordination": c} for k, l, c in SYSTEMS],
        "suppliers": [describe(sid, title) for sid, title in CASES],
        "weeks": list(range(warmup, HORIZON_WEEKS)),
        "policies": policies,
        "limits": ["The demo project's demand has no customer schedule changes, so without a disruption all planning systems deliver the same.",
                   "The agents here are the platform's rule-based agents with every extra capability at its default; the paper's agents are a separate implementation.",
                   "One supplier stops at a time, and it ships nothing for the whole outage."],
    }


def main():
    text = json.dumps(build(), indent=1) + "\n"
    if "--check" in sys.argv:
        ok = OUT.exists() and OUT.read_text() == text
        print(("ok " if ok else "STALE ") + str(OUT.relative_to(ROOT)))
        sys.exit(0 if ok else 1)
    OUT.write_text(text)
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
