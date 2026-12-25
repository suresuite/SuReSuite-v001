"""Run the simulation cards of jobs.json (written by library.ts) on the engine of the platform.
   PYTHONPATH=scripts/control_tower_project:scsim:sim-worker:scsim/scripts python3 docs/research/aamas-2027-demo/library/runs.py <folder>
Equal arms run once. The planning agents also run once with their messages kept."""
import copy, hashlib, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import replay
from sim_worker.local import run_from_snapshots
HERE, OUT = Path(__file__).parent, Path(sys.argv[1])
SETUP = json.loads((HERE / "setup.json").read_text())

def key(job): return hashlib.sha256(json.dumps(job, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]

def go(job):
    f = OUT / f"run-{key(job)}.json"
    if f.exists(): return 0
    policy, data, s = replay.load("platform.json")["policy"], replay.load("dataset.json"), copy.deepcopy(SETUP)
    s.update(disruption_schedule=job["schedule"], recovery_overrides=job["recovery"], horizon_days=job["horizon"], replications=job["reps"])
    if job["reps"] == 1: s["inspection"] = True
    o = run_from_snapshots({"schema_version": 3, "inputs": {k: data[k] for k in replay.TABLES}}, policy, s)
    slim = [{"kpis": {k: v for k, v in x["kpis"].items() if isinstance(v, (int, float)) and not k.startswith("_")}, "fill": (x.get("time_series") or {}).get("fill_rate")} for x in o["replications"]]
    f.write_text(json.dumps(dict(engine=o["engine_version"], kpis=o["run_update"]["aggregate_kpis"], reps=slim, trace=o["decision_trace"] if job["reps"] == 1 else None), default=float))
    return 1

if __name__ == "__main__":
    jobs = {key(j): j for j in json.loads((OUT / "jobs.json").read_text())}
    with ProcessPoolExecutor(4) as p: print(sum(p.map(go, jobs.values())), "new of", len(jobs), "runs")
