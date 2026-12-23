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


KPIS = ("fill_rate", "lost_sales_value", "cost_of_resilience", "avg_on_hand_value", "revenue")
# Use case 2: how early a warning has to come. The outage is the same; only the notice changes.
WARNINGS = [0, 4, 8, 12]
# A tier-2 firm of the project's own deep-tier graph that feeds two of our suppliers.
SHARED_UPSTREAM = "Aurelia Wafer Foundry"
_TABLES = None


def _tables():
    global _TABLES
    if _TABLES is None:
        ds = json.loads(DATASET.read_text())
        _TABLES = {k: ds[k] for k in TABLES}
    return _TABLES


def run(task):
    """One run. `task` = (policy defaults, coordination, [supplier ids], start week, duration weeks, want)."""
    policy, coordination, suppliers, start, duration, want = task
    schedule = [{"target": s, "target_type": "node", "start_day": start * 7, "duration_days": duration * 7,
                 "magnitude_pct": 100} for s in suppliers]
    scenario = {"horizon_days": HORIZON_WEEKS * 7, "replications": REPS, "seed": SEED, "crn": True,
                "warmup_mode": "auto", "disruption_schedule": schedule}
    if coordination:
        scenario["recovery_overrides"] = {"coordination": coordination}
    out = run_from_snapshots({"schema_version": 2, "inputs": _tables()},
                             {"schema_version": 2, "defaults": policy, "overrides": []}, scenario,
                             project_model="Make-To-Order")
    k = out["run_update"]["aggregate_kpis"]
    warmup = int(out["run_update"]["warmup_detected_at"])
    res = {"engine": out["engine_version"], "warmup": warmup, "kpis": {a: float(k[a]) for a in KPIS}}
    for col in want:
        res[col] = weekly(out, warmup, col)
    return res


def weekly(out, warmup, col="fill_rate"):
    """Mean of one weekly column over the replications, for the weeks after the warm-up."""
    s = out["series"]
    by = {}
    for w, f in zip(s["week"], s[col]):
        if f is not None and f == f:
            by.setdefault(int(w), []).append(float(f))
    nd = 4 if col == "fill_rate" else 0
    return [round(sum(by[w]) / len(by[w]), nd) if w in by else None for w in range(warmup, HORIZON_WEEKS)]


def mean(xs, nd=4):
    return round(sum(xs) / len(xs), nd)


def warned(supplier_ids, lead):
    c = {"enabled": True, "mode": "mas"}
    if lead:
        c["risk_signals"] = [{"target_id": "T2", "sensed_week": CHART_START - lead, "status": "verified",
                              "duration_weeks": DURATIONS[-1], "onset_delay_weeks": lead}]
        c["exposure_map"] = [{"upstream_id": "T2", "supplier_id": s, "confidence": "verified"} for s in supplier_ids]
    return c


def build():
    from concurrent.futures import ProcessPoolExecutor
    ds = json.loads(DATASET.read_text())
    suppliers = {s["supplier_id"]: s for s in ds["suppliers"]}
    by_name = {s["name"]: s["supplier_id"] for s in ds["suppliers"]}
    lanes = {}
    for r in ds["inbound"]:
        lanes.setdefault(r["material_id"], []).append(r)
    names = {m["material_id"]: m["name"] for m in ds["materials"]}
    firms = {n["uid"]: n for n in ds["network_nodes"]}
    firm_uid = {n["name"]: n["uid"] for n in ds["network_nodes"]}

    def upstream(sid):
        u = firm_uid[suppliers[sid]["name"]]
        return [{"name": firms[e["dst_uid"]]["name"], "country": firms[e["dst_uid"]]["country"],
                 "industry": firms[e["dst_uid"]]["industry"], "share_pct": e["relative_revenue_percentage"]}
                for e in ds["network_edges"] if e["src_uid"] == u and e["direction"] == "suppliers"]

    def describe(sid, title):
        mine = [r for r in ds["inbound"] if r["supplier_id"] == sid]
        others = [suppliers[o["supplier_id"]]["name"] for r in mine for o in lanes[r["material_id"]] if o["supplier_id"] != sid]
        share = round(100 * mine[0]["volume"] / sum(o["volume"] for o in lanes[mine[0]["material_id"]]))
        return {"id": sid, "name": suppliers[sid]["name"], "title": title,
                "materials": f"{names[mine[0]['material_id']]}, {share} % of it, lead time {mine[0]['lead_time']} weeks",
                "lead_time_weeks": mine[0]["lead_time"], "alternative": ", ".join(others) or "none", "upstream": upstream(sid)}

    shared_fed = sorted(by_name[firms[e["src_uid"]]["name"]] for e in ds["network_edges"]
                        if e["dst_uid"] == firm_uid[SHARED_UPSTREAM] and firms[e["src_uid"]]["name"] in by_name)
    sense_cases = [("S-MCU", ["S-MCU"]), ("S-SENS", ["S-SENS"]), ("S-PCB", ["S-PCB"]), ("T2-SHARED", shared_fed)]

    # Every run of the study, keyed, then computed in parallel. The order of the keys fixes the output.
    tasks = {}
    for pkey, _, policy in POLICIES:
        for skey, _, coordination in SYSTEMS:
            tasks[(pkey, skey, None, 0, 0)] = (policy, coordination, [], 0, 0, ("fill_rate", "on_hand_value"))
            for d in DURATIONS:
                for sid, _ in CASES:
                    for t0 in STARTS:
                        want = ("fill_rate",) if d == DURATIONS[-1] and t0 == CHART_START else ()
                        tasks[(pkey, skey, sid, t0, d)] = (policy, coordination, [sid], t0, d, want)
    for cid, sids in sense_cases:
        for lead in WARNINGS:
            tasks[("sense", cid, lead)] = (POLICIES[0][2], warned(sids, lead), sids, CHART_START, DURATIONS[-1], ("fill_rate",))
    keys = list(tasks)
    with ProcessPoolExecutor() as pool:
        done = dict(zip(keys, pool.map(run, [tasks[k] for k in keys], chunksize=4)))
    first = done[keys[0]]
    engine, warmup = first["engine"], first["warmup"]

    def cell(pkey, skey, sid, d):
        """One supplier case and outage length: the KPIs, averaged over the start weeks."""
        rs = [done[(pkey, skey, sid, t0, d)]["kpis"] for t0 in STARTS]
        return {"fill": mean([r["fill_rate"] for r in rs]), "lost_sales": mean([r["lost_sales_value"] for r in rs], 0),
                "cost": mean([r["cost_of_resilience"] for r in rs], 0), "stock": mean([r["avg_on_hand_value"] for r in rs], 0)}

    policies = []
    for pkey, plabel, policy in POLICIES:
        rows = []
        for skey, slabel, _ in SYSTEMS:
            base = done[(pkey, skey, None, 0, 0)]
            row = {"key": skey, "label": slabel, "none": round(base["kpis"]["fill_rate"], 4)}
            for d in DURATIONS:
                row[str(d)] = mean([round(done[(pkey, skey, sid, t0, d)]["kpis"]["fill_rate"], 4) for sid, _ in CASES for t0 in STARTS])
            row["by_supplier"] = {sid: {str(d): cell(pkey, skey, sid, d)["fill"] for d in DURATIONS} for sid, _ in CASES}
            row["cells"] = {sid: {str(d): cell(pkey, skey, sid, d) for d in DURATIONS} for sid, _ in CASES}
            rows.append(row)
        by = {r["key"]: r for r in rows}
        calm = done[(pkey, "mas_weekly", None, 0, 0)]
        policies.append({
            "key": pkey, "label": plabel, "defaults": policy, "cycles": rows,
            "business_as_usual": {"mean": {k: by[v]["none"] for k, v in CHART.items()},
                                  "weekly": {k: done[(pkey, v, None, 0, 0)]["fill_rate"] for k, v in CHART.items()}},
            "calm": {"fill": round(calm["kpis"]["fill_rate"], 4), "stock": round(calm["kpis"]["avg_on_hand_value"]),
                     "revenue": round(calm["kpis"]["revenue"]), "stock_weekly": calm["on_hand_value"]},
            "disruptions": [{"supplier": sid, "from_week": CHART_START, "to_week": CHART_START + DURATIONS[-1] - 1,
                             "mean": {k: by[v]["by_supplier"][sid][str(DURATIONS[-1])] for k, v in CHART.items()},
                             "weekly": {k: done[(pkey, v, sid, CHART_START, DURATIONS[-1])]["fill_rate"] for k, v in CHART.items()}}
                            for sid, _ in CASES],
        })

    def sense(cid, sids):
        rows = []
        for lead in WARNINGS:
            r = done[("sense", cid, lead)]
            rows.append({"notice_weeks": lead, "fill": round(r["kpis"]["fill_rate"], 4), "lost_sales": round(r["kpis"]["lost_sales_value"]),
                         "cost": round(r["kpis"]["cost_of_resilience"]), "weekly": r["fill_rate"]})
        return {"id": cid, "suppliers": sids, "lead_time_weeks": max(next(r["lead_time"] for r in ds["inbound"] if r["supplier_id"] == s) for s in sids),
                "name": SHARED_UPSTREAM if cid == "T2-SHARED" else suppliers[cid]["name"], "tier": 2 if cid == "T2-SHARED" else 1, "notices": rows}

    up = firms[firm_uid[SHARED_UPSTREAM]]
    return {
        "generated_by": "scripts/planning_systems/study_demo_project.py",
        "project": ds["project"]["name"], "dataset": "scripts/demo_project/dataset.json",
        "engine": engine, "measure": "fill rate: units delivered on time over units ordered (one product, so equal to the value fill rate)",
        "design": {"horizon_weeks": HORIZON_WEEKS, "warmup_weeks": warmup, "replications": REPS, "seed": SEED,
                   "durations": DURATIONS, "starts": STARTS, "runs": len(keys), "outage": "the supplier ships nothing",
                   "outage_from_week": CHART_START},
        "systems": [{"key": k, "label": l, "coordination": c} for k, l, c in SYSTEMS],
        "suppliers": [describe(sid, title) for sid, title in CASES],
        "weeks": list(range(warmup, HORIZON_WEEKS)),
        "policies": policies,
        "sensing": {"policy": POLICIES[0][0], "system": "mas_weekly", "outage_weeks": DURATIONS[-1], "warnings": WARNINGS,
                    "shared_upstream": {"name": up["name"], "country": up["country"], "industry": up["industry"],
                                        "feeds": [suppliers[s]["name"] for s in shared_fed]},
                    "cases": [sense(cid, sids) for cid, sids in sense_cases]},
        "limits": ["The demo project's demand has no customer schedule changes, so without a disruption all planning systems deliver the same.",
                   "The agents here are the platform's rule-based agents with every extra capability at its default; the paper's agents are a separate implementation.",
                   "One supplier stops at a time, and it ships nothing for the whole outage. The tier-2 case stops the two suppliers it feeds together.",
                   "A warning is a verified signal with the right outage length; a real warning can be wrong or late."],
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
