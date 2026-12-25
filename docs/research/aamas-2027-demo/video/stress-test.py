"""The full stress test of the study (its report keeps only the six highest losses), for the chat of the video: stress-test.py > stress-test.json"""
import json, sys
from pathlib import Path
REPO = Path(__file__).resolve().parents[4]
sys.path[:0] = [str(REPO / "scsim/scripts"), str(REPO / "scsim")]
import study_control_tower as study  # noqa: E402
rows = sorted(study.nexus_ranking()[1], key=lambda r: -float(r.average_eur))
kinds = {k: [dict(id=r.target.id, average_eur=round(float(r.average_eur), 2), by_duration={str(d): dict(mean=round(v["mean"], 2)) for d, v in r.by_duration.items()}) for r in rows if r.target.kind == k] for k in ("supplier", "material")}
json.dump(dict(source="scsim/scripts/study_control_tower.py, nexus_ranking()", replications=4, durations_weeks=sorted(rows[0].by_duration), **kinds), sys.stdout, indent=1)
