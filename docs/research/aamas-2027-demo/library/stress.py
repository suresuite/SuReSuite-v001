"""The stress test of the study, for the chat (stress-test.json), and the same test at eight start weeks: python3 stress.py
The platform starts every disruption in week 26. Every part is ordered about every 8 weeks, so the ranking depends on
the stock in that week; "starts" shows by how much."""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
HERE = Path(__file__).parent; REPO = HERE.resolve().parents[3]
sys.path[:0] = [str(REPO / "scsim/scripts"), str(REPO / "scsim")]
import study_control_tower as study  # noqa: E402
from scsim.stress import nexus  # noqa: E402
WEEKS, REPS = range(26, 34), 10

def base():
    s = study.scenario(study.WORLDS[-1], None)
    return s.model_copy(update={"settings": s.settings.model_copy(update={"model_seeds": REPS})})

def one(a):
    target, week = a
    r = nexus.run_nexus_battery(base(), targets=[target], spec=dict(nexus.NEXUS_SCENARIO, start_week=week))
    return round(float(r.rows[0].average_eur), 2)

if __name__ == "__main__":
    rows = sorted(study.nexus_ranking()[1], key=lambda r: -float(r.average_eur))
    kinds = {k: [dict(id=r.target.id, average_eur=round(float(r.average_eur), 2), by_duration={str(d): dict(mean=round(v["mean"], 2)) for d, v in r.by_duration.items()}) for r in rows if r.target.kind == k] for k in ("supplier", "material")}
    targets = [t for t in nexus.all_targets(base()) if t.kind == "supplier"]; todo = [(t, w) for t in targets for w in WEEKS]
    with ProcessPoolExecutor(4) as p: v = list(p.map(one, todo))
    starts = dict(replications=REPS, start_weeks=list(WEEKS), supplier=[dict(id=t.id, average_eur=v[i * len(WEEKS):(i + 1) * len(WEEKS)]) for i, t in enumerate(targets)])
    out = dict(source="scsim/scripts/study_control_tower.py, nexus_ranking()", replications=4, durations_weeks=sorted(rows[0].by_duration), start_week=nexus.NEXUS_SCENARIO["start_week"], **kinds, starts=starts)
    (HERE / "stress-test.json").write_text(json.dumps(out, indent=1) + "\n")
