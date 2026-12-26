"""The runs of the film that pi/four/runs.json does not hold: run.py <runs.json>   (about 40 seconds)

Question 2 of the film compares the planning agents with no response. In a study they get no advance warning, so this
is the agents arm as the chat builds it (planningAgentsEntry): a study for question 2, and one replication
with the recorded messages for question 3. Data, policy, disruption and seed are those of pi/four/runs.py.

Question 4 invests 5,000 euros against a disruption of S-PRINT, the supplier the stress test ranks first: 9 weeks from
week 26, the longest delay of the stress test. Three strategies have the same agents and the same budget and differ only
in what the budget buys: the standard mix (4 weeks of stock and spare capacity), spare capacity only, or 9 weeks of stock.

Every study here has 30 replications, not the 12 of pi/four. With 12, the standard mix (99.8%) and the 9 weeks of stock
(100%) are a tie; tried with 20, 30 and 40, the stock is measurably better each time. So the baseline runs again as well.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "four"))
import runs as four  # noqa: E402

settings = {k: v for k, v in four.agents()["coordination"].items() if k != "risk_signals"} | {"enabled": True}
BASE = four.base_scenario() | {"replications": 30}
row = BASE | {"disruption_schedule": four.KESTREL, "recovery_overrides": {"coordination": settings}}

PRINT = [{"target": "supplier:S-PRINT", "target_type": "node", "start_day": 182, "duration_days": 63, "magnitude_pct": 100}]
MIX = settings | {"prep_budget": 5000}
STRATEGIES = {
    "No recovery": {},
    "Planning agents": {"coordination": MIX},
    "Spare capacity": {"coordination": MIX | {"prep_buffer_weeks": 0}, "cost_cap": 5000},
    "Extra stock for 9 weeks": {"coordination": MIX | {"prep_buffer_weeks": 9, "prep_reserve_share": 0}, "cost_cap": 5000},
}

if __name__ == "__main__":
    sys.path[:0] = [str(four.ROOT / "scsim")]
    jobs = [("baseline", BASE), ("no_recovery", BASE | {"disruption_schedule": four.KESTREL}), ("Planning agents", row), ("Messages", row | {"replications": 1, "inspection": True})]
    jobs += [(k, BASE | {"disruption_schedule": PRINT, "recovery_overrides": v}) for k, v in STRATEGIES.items()]
    with ProcessPoolExecutor(4) as pool:
        out = list(pool.map(four.one, jobs))
    for r in out:
        if r["label"] != "Messages":
            r["decision_trace"] = None
        print(r["label"], r["rep_count_done"], r["aggregate_kpis"])
    Path(sys.argv[1]).write_text(json.dumps(out), encoding="utf-8")
