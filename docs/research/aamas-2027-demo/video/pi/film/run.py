"""The two runs of the film that pi/four/runs.json does not hold: run.py <runs.json>   (about 40 seconds)

Question 2 of the film compares the planning agents with no response. In a study they get no advance warning, so this
is the agents arm as the chat builds it (planningAgentsEntry): 12 replications for question 2, and one replication
with the recorded messages for question 3. Data, policy, disruption and seed are those of pi/four/runs.py.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "four"))
import runs as four  # noqa: E402

settings = {k: v for k, v in four.agents()["coordination"].items() if k != "risk_signals"} | {"enabled": True}
row = four.base_scenario() | {"disruption_schedule": four.KESTREL, "recovery_overrides": {"coordination": settings}}

if __name__ == "__main__":
    sys.path[:0] = [str(four.ROOT / "scsim")]
    with ProcessPoolExecutor(2) as pool:
        study, inspection = pool.map(four.one, [("Planning agents", row), ("Messages", row | {"replications": 1, "inspection": True})])
    study["decision_trace"] = None
    Path(sys.argv[1]).write_text(json.dumps([study, inspection]), encoding="utf-8")
    print(study["aggregate_kpis"], inspection["decision_trace"]["record_count"], "messages")
