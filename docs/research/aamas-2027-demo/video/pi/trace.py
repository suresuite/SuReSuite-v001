"""The agents' messages of question 2's own scenario, as one replication on the real engine.

Its scenario is the "Planning agents" arm of pi/card.json, on the demo project, with the seed and the
warm-up of the study (2027, ten weeks). The run must give the messages recorded in pi/messages.json,
else this script stops: then the engine or the data has changed, and the clip needs a new recording.

    python3 docs/research/aamas-2027-demo/video/pi/trace.py trace.json
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
sys.path[:0] = [str(ROOT / "scsim"), str(ROOT / "sim-worker")]
from sim_worker.local import INPUT_TABLES, run_from_snapshots  # noqa: E402


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


demo = read(ROOT / "scripts/demo_project/dataset.json")
arm = read(HERE / "card.json")["payload"]["arms"][2]
assert arm["label"] == "Planning agents"
trace = run_from_snapshots(
    {"schema_version": 2, "inputs": {k: demo[k] for k in INPUT_TABLES if k in demo}},
    read(ROOT / "scripts/control_tower_project/platform.json")["policy"],
    {"horizon_days": 560, "replications": 1, "seed": 2027, "warmup_mode": "manual", "warmup_days": 70,
     "inspection": True, "disruption_schedule": arm["disruption_schedule"]},
    recovery=arm["recovery_overrides"], project_model=demo["project"]["model"],
)["decision_trace"]

by_week = {w["week"]: w["records"] for w in trace["weeks"]}
checked = 0
for line in read(HERE / "messages.json"):
    ref, _route, _what, said = line.split("  ", 3)
    week, index = ref[1:].split("#")
    got = by_week[int(week)][int(index) - 1]["decision"]
    assert got == json.loads(said), f"{ref}: recorded {said}, now {got}"
    checked += 1
Path(sys.argv[1]).write_text(json.dumps(trace), encoding="utf-8")
print(f"{trace['record_count']} records; the {checked} recorded messages are the same")
