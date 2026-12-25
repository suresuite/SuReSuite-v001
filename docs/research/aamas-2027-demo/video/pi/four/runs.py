#!/usr/bin/env python3
"""The runs behind the four questions: every number the thread can say.

    python3 docs/research/aamas-2027-demo/video/pi/four/runs.py     # about 15 seconds

A LOCAL COPY of the demo project (scripts/control_tower_project: its data, its
policy, its scenario), run by the real engine through the platform's own path
(sim_worker.local). Nothing here is a platform run, and no number is typed in:

* the study of question 2: the baseline, no recovery, and the system recovery
  playbooks, on one Kestrel disruption (weeks 30-45), 12 replications;
* the inspection run of question 3: the same disruption with the planning agents
  of the demo project, ONE replication, with the messages they recorded;
* the stress test of question 4: every supplier and every material, alone.

Writes runs.json. The answers are made from it by the chat's own skills
(supabase/functions/project-ai-chat/eval/harness/demo_thread.ts).
Needs: pip install -e scsim -e sim-worker
"""
from __future__ import annotations

import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[6]
sys.path.insert(0, str(ROOT / "sim-worker"))
DEMO = ROOT / "scripts" / "control_tower_project"
OUT = Path(__file__).with_name("runs.json")
TABLES = ("suppliers", "materials", "products", "customers", "bom", "inbound", "outbound")

#: The disruption as question 2 states it: 16 weeks from week 30, all of it.
KESTREL = [{"target": "supplier:S-MCU", "target_type": "node", "start_day": 210, "duration_days": 112, "magnitude_pct": 100}]
#: The system playbooks (supabase/migrations/20260609000020, 20261027000003),
#: the four the skill takes: the shortest recovery targets.
PLAYBOOKS = [
    ("Full Resilience Response", {"response": ["dual_source_activate", "mode_shift", "safety_stock_drawdown"], "detection_lag_days": 1, "cost_cap": 100000, "recovery_target_days": 5}),
    ("Expedite Shipments", {"response": ["mode_shift"], "detection_lag_days": 1, "cost_cap": 50000, "recovery_target_days": 10}),
    ("Activate Backup Supplier", {"response": ["dual_source_activate"], "detection_lag_days": 2, "cost_cap": 20000, "recovery_target_days": 14}),
    ("Capacity Surge", {"response": ["capacity_flex", "safety_stock_drawdown"], "detection_lag_days": 2, "cost_cap": 30000, "recovery_target_days": 14}),
]
KPIS = ("fill_rate", "revenue", "lost_sales_value", "cost_of_resilience", "service_level", "backlog_peak")
STRESS_REPLICATIONS = 10


def load(name: str) -> dict:
    return json.loads((DEMO / name).read_text(encoding="utf-8"))


def base_scenario() -> dict:
    return {k: v for k, v in load("scenario.json").items() if k not in ("_about", "differences_from_study", "name")} | {
        "disruption_schedule": [], "recovery_overrides": {}}


def agents() -> dict:
    """The demo project's own agent settings, without its rise in demand: question 2 names only a disruption."""
    r = load("scenario.json")["recovery_overrides"]
    return {"enabled": r["enabled"], "detection_lag_days": r["detection_lag_days"],
            "coordination": {k: v for k, v in r["coordination"].items() if k != "demand_signals"}}


def frozen() -> tuple[dict, dict]:
    data = load("dataset.json")
    return {"schema_version": 3, "inputs": {k: data[k] for k in TABLES}}, load("platform.json")["policy"]


def one(job: tuple[str, dict]) -> dict:
    from sim_worker.local import run_from_snapshots

    label, row = job
    out = run_from_snapshots(*frozen(), row)
    pick = lambda d: {k: round(float(d[k]), 6) for k in KPIS if isinstance(d.get(k), (int, float))}  # noqa: E731
    u = out["run_update"]
    return {"label": label, "scenario": row, "engine_version": out["engine_version"], "rep_count_done": u["rep_count_done"],
            "aggregate_kpis": pick(u["aggregate_kpis"]),
            "replications": [{"rep_index": r["rep_index"], "kpis": pick(r["kpis"])} for r in out["replications"]],
            "decision_trace": out["decision_trace"]}


def shard(targets: list[tuple[str, str]]) -> dict:
    from scsim.io import from_project_data
    from scsim.stress.nexus import NexusTarget, run_nexus_battery
    from sim_worker.local import project_data_from_snapshots

    row = base_scenario() | {"replications": STRESS_REPLICATIONS}
    b = run_nexus_battery(from_project_data(project_data_from_snapshots(*frozen(), row)).scenario,
                          targets=[NexusTarget(*t) for t in targets])
    return {"summary": b.summary(), "results": b.results()}


def main() -> int:
    from scsim.stress.nexus import NEXUS_SCENARIO, merge_shards
    from sim_worker.build import code_version

    t0, base, data = time.time(), base_scenario(), load("dataset.json")
    jobs = [("baseline", base), ("no_recovery", base | {"disruption_schedule": KESTREL})]
    jobs += [(name, base | {"disruption_schedule": KESTREL, "recovery_overrides": cfg}) for name, cfg in PLAYBOOKS]
    jobs += [("agents", base | {"disruption_schedule": KESTREL, "recovery_overrides": agents(), "replications": 1, "inspection": True})]
    n = max(1, os.cpu_count() or 1)
    targets = [("supplier", s["supplier_id"]) for s in data["suppliers"]] + [("material", m["material_id"]) for m in data["materials"]]
    with ProcessPoolExecutor(n) as pool:
        runs = list(pool.map(one, jobs))
        shards = list(pool.map(shard, [targets[i::n] for i in range(min(n, len(targets)))]))
    out = {"_about": "GENERATED by runs.py on a local copy of the demo project. Not platform runs. Do not edit.",
           "code_version": code_version(), "runs": runs,
           "stress": {"scenario": NEXUS_SCENARIO, "summary": shards[0]["summary"],
                      "results": merge_shards([s["results"] for s in shards], NEXUS_SCENARIO)}}
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"), allow_nan=False, default=str) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {OUT.stat().st_size // 1024} KB in {time.time() - t0:.0f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
