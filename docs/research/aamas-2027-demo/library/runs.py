"""Run the simulations of the library on the engine of the platform. Equal runs run once; the results stay in <folder>.
   PYTHONPATH=scripts/control_tower_project:scsim:sim-worker:scsim/scripts python3 docs/research/aamas-2027-demo/library/runs.py <folder>
jobs.json (written by library.ts) lists the runs that the chat asks for. studies() adds the runs behind the prepared
answers and the check of the chat's 5 runs with 30 runs. runs.json gets the averages with their 95% intervals."""
import ast, copy, hashlib, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.stats import t as student
import replay
from sim_worker.local import run_from_snapshots
HERE, OUT = Path(__file__).parent, Path(sys.argv[1])
SETUP = json.loads((HERE / "setup.json").read_text())
STARTS, SUPPLIERS = range(26, 42), [s["supplier_id"] for s in replay.load("dataset.json")["suppliers"]]

def key(job): return hashlib.sha256(json.dumps(job, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
def team(job): return bool(((job["recovery"] or {}).get("coordination") or {}).get("enabled"))

def studies(jobs):
    """Two studies: every case of the chat again with 30 runs; and disruptions of 12 weeks (of Kestrel also 4, 8 and 16)
    that start in each of the weeks 26 to 41. Every part is ordered about every 8 weeks, so 16 weeks are two rounds."""
    check = [dict(j, reps=30) for j in jobs if j["reps"] == 5]
    at = {team(j): j for j in reversed(jobs) if j["reps"] == 5 and j["schedule"] and j["horizon"] == SETUP["horizon_days"]}
    case = lambda s, w, n, agents: dict(at[agents], reps=10, schedule=[dict(at[agents]["schedule"][0], target=f"supplier:{s}", start_day=w * 7, duration_days=n * 7)])
    grid = [(s, 12, a) for s in SUPPLIERS for a in (False, True)] + [("S-MCU", n, False) for n in (4, 8, 16)] + [("S-MCU", 16, True)]
    return check, {g: [case(g[0], w, g[1], g[2]) for w in STARTS] for g in grid}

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

def mean(x): return sum(x) / len(x)
def half(x): return float(student.ppf(.975, len(x) - 1)) * (sum((v - mean(x)) ** 2 for v in x) / (len(x) - 1) / len(x)) ** .5
def both(x, d): return [round(mean(x), d), round(half(x), d)]
def got(job, kpi): return [r["kpis"].get(kpi) for r in json.loads((OUT / f"run-{key(job)}.json").read_text())["reps"]]

def tests(jobs):
    """The plans that the planning lead tests in simulation, week by week, in the run with the agents' messages: the
    margin that it expects of each plan, the plan it selects, how often financial control refuses, and what arrives."""
    main = {k: SETUP["disruption_schedule"][0][k] for k in ("target", "start_day", "duration_days")}
    job = next(j for j in jobs if j["reps"] == 1 and team(j) and all(j["schedule"][0][k] == v for k, v in main.items())); rows = []
    for w in json.loads((OUT / f"run-{key(job)}.json").read_text())["trace"]["weeks"]:
        what = lambda name: [r for r in w.get("records", []) if r["rationale"] == name]
        for r in what("plan_rehearsed"):
            rows.append(dict(week=w["week"], selected=r["decision"]["committed"], margin={k: round(v) for k, v in ast.literal_eval(r["inputs"]["scores"]).items()},
                             refused=sum(x["decision"].get("reason") == "over budget" for x in what("msg_reject")), confirmed=round(sum(x["decision"]["confirmed"] for x in what("alt_confirmed")))))
    return rows

def summary(jobs, grid):
    """The averages, each with its 95% interval. "pairs" compares the agents with no response, run by run: the fill rate
    they gain, the sales they save, and what they spend. In "starts" each run is first averaged over the 16 start weeks."""
    rows = []
    for j in jobs:
        if j["reps"] != 5: continue
        e = (j["schedule"] or [{}])[0]; many = dict(j, reps=30)
        rows.append(dict(supplier=e.get("target", ":").split(":")[1] or None, start=e.get("start_day", 0) // 7, weeks=e.get("duration_days", 0) // 7, agents=team(j),
                         **{k + n: both(got(x, kpi), d) for x, n in ((j, "_5"), (many, "_30")) for k, kpi, d in (("fill", "fill_rate", 4), ("lost", "lost_sales_value", 0))}))
    pairs = []
    for j in jobs:
        no = next((x for x in jobs if x["reps"] == 5 and x["schedule"] == j["schedule"] and x["horizon"] == j["horizon"] and x["recovery"] == {}), None)
        if j["reps"] != 5 or not team(j) or not no: continue
        e, row = j["schedule"][0], {}
        for n in (5, 30):
            (f1, l1, c1), (f0, l0, c0) = ([got(dict(x, reps=n), k) for k in ("fill_rate", "lost_sales_value", "cost_of_resilience")] for x in (j, no))
            row[f"gain_{n}"], row[f"saved_{n}"] = both([a - b for a, b in zip(f1, f0)], 4), both([b - a for a, b in zip(l1, l0)], 0)
            row[f"spend_{n}"] = both([(c - l) - (d - m) for c, l, d, m in zip(c1, l1, c0, l0)], 0)
        pairs.append(dict(supplier=e["target"].split(":")[1], start=e["start_day"] // 7, weeks=e["duration_days"] // 7, **row))
    starts = []
    for (s, n, a), js in grid.items():
        fill, lost, holds = ([got(j, k) for j in js] for k in ("fill_rate", "lost_sales_value", "tts_weeks"))
        flat = [[v for v in h if v is not None] for h in holds]
        starts.append(dict(supplier=s, weeks=n, agents=a, fill=both([mean(r) for r in zip(*fill)], 4), lost=both([mean(r) for r in zip(*lost)], 0),
                           fill_by_start=[round(mean(f), 4) for f in fill], lost_by_start=[round(mean(f)) for f in lost], holds_by_start=[round(mean(h), 1) if h else None for h in flat]))
    engine = json.loads((OUT / f"run-{key(jobs[0])}.json").read_text())["engine"]
    (HERE / "runs.json").write_text(json.dumps(dict(engine=engine, start_weeks=list(STARTS), chat=rows, pairs=pairs, starts=starts, plans=tests(jobs)), indent=None, separators=(",", ":")).replace("},{", "},\n{") + "\n")

if __name__ == "__main__":
    asked = json.loads((OUT / "jobs.json").read_text()); check, grid = studies(asked) if len(sys.argv) < 3 else ([], {})
    jobs = {key(j): j for j in [*asked, *check, *(j for js in grid.values() for j in js)]}
    with ProcessPoolExecutor(4) as p: print(sum(p.map(go, jobs.values())), "new of", len(jobs), "runs")
    if grid: summary(list({key(j): j for j in asked}.values()), grid)
