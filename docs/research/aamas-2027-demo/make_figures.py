#!/usr/bin/env python3
"""Figures and numbers for the AAMAS 2027 demo paper.

Every number the paper prints comes from the connected study's published data,
docs/research/control-tower.json (written by scsim/scripts/study_control_tower.py),
from its decision trace, docs/research/control-tower-trace.json, and, for what a
disruption signal is worth, from docs/research/planning-systems-demo.json. These are
the files the Control Tower page reads. Nothing is typed by hand. The figures are drawn in TikZ/pgfplots in the house style of our
INCOM paper (figures/ss-style.tex); this script writes only what they read:

  numbers.tex          one LaTeX macro per number the text and figures use
  table-ladder.tex     every step of the study (not in the paper)

Run from the repository root or from this folder:

  python3 docs/research/aamas-2027-demo/make_figures.py
"""
from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
STUDY = json.loads((ROOT / "docs/research/control-tower.json").read_text())
NOTICE = json.loads((ROOT / "docs/research/planning-systems-demo.json").read_text())
TRACE = json.loads((ROOT / "docs/research/control-tower-trace.json").read_text())


def arm(key: str) -> dict:
    return next(a for a in STUDY["ladder"] if a["key"] == key)


def pct(x: float, nd: int = 1) -> str:
    return f"{100 * x:.{nd}f}"


def eur(x: float) -> str:
    return f"{x:,.0f}".replace(",", "{,}")


def keur(x: float) -> str:
    """Euros to the nearest thousand: the precision the paper and the video state."""
    return eur(round(x, -3))


# ── numbers.tex ──────────────────────────────────────────────────────────────
def write_numbers() -> None:
    ev = STUDY["events"]
    s, c, v1, tw = arm("static"), arm("central"), arm("agents_v1"), arm("tower")
    e2e = STUDY["end_to_end"]["vs_static"]
    llm = STUDY["llm_strategist"]
    storm = next(w for w in llm["worlds"] if w["key"] == "perfect storm")
    alarm = next(w for w in llm["worlds"] if w["key"] == "false alarm")
    funded = next(b for b in STUDY["budgets"] if b["budget"] == STUDY["preparedness_budget"])
    world = {w["key"]: w for w in STUDY["worlds"]}
    case = next(c for c in NOTICE["sensing"]["cases"] if c["id"] == ev["supply_warning"]["supplier"])
    lost = {n["notice_weeks"]: n["lost_sales"] for n in case["notices"]}
    notice = ev["outage"]["from_week"] - ev["supply_warning"]["week"]
    tw_act = tw["activity"]

    m = {
        "Reps": STUDY["replications"],
        "Seed": STUDY["seed"],
        "Horizon": STUDY["horizon_weeks"],
        "MeasFrom": STUDY["measured_weeks"]["from"],
        "MeasTo": STUDY["measured_weeks"]["to"],
        "EngineVersion": STUDY["engine_version"],
        "Budget": eur(STUDY["preparedness_budget"]),
        "WarnWeek": ev["supply_warning"]["week"],
        "ForecastWeek": ev["demand_forecast"]["week"],
        "OutFrom": ev["outage"]["from_week"],
        "OutTo": ev["outage"]["to_week"],
        "OutWeeks": ev["outage"]["weeks"],
        "RivalUnits": ev["rival"]["units_per_week"],
        "SurgeFrom": ev["surge"]["from_week"],
        "SurgeTo": ev["surge"]["to_week"],
        "SurgeFactor": f"{ev['surge']['factor']:.1f}",
        "FillStatic": pct(s["fill"]["mean"]),
        "FillCentral": pct(c["fill"]["mean"]),
        "FillVone": pct(v1["fill"]["mean"]),
        "FillTower": pct(tw["fill"]["mean"]),
        "KeyFillCentral": pct(c["key_fill"]["mean"]),
        "KeyFillTower": pct(tw["key_fill"]["mean"]),
        "LostStatic": eur(s["lost_sales"]["mean"]),
        "LostTower": eur(tw["lost_sales"]["mean"]),
        "NetStatic": eur(s["net_revenue"]["mean"]),
        "NetTower": eur(tw["net_revenue"]["mean"]),
        "DeltaFill": pct(e2e["fill"]["mean"]),
        "DeltaNet": eur(e2e["net_revenue"]["mean"]),
        "DeltaNetHW": eur(e2e["net_revenue"]["half_width"]),
        "NexusFill": pct(funded["nexus"]["fill"]["mean"]),
        "VolumeFill": pct(funded["volume"]["fill"]["mean"]),
        "NexusGain": eur(funded["d_net_revenue"]["mean"]),
        "Rehearsals": f"{tw_act['rehearsals']:.0f}",
        "Switched": f"{tw_act['plans_switched']:.1f}",
        "LlmModel": llm["model"],
        "LlmFill": pct(storm["llm_strategist"]["fill"]["mean"]),
        "LlmDeltaNet": eur(storm["d_net_revenue"]["mean"]),
        "LlmDeltaNetHW": eur(storm["d_net_revenue"]["half_width"]),
        "LlmUsedA": storm["simulator_test"]["22"]["used"],
        "LlmUsedB": storm["simulator_test"]["26"]["used"],
        "LlmRunsA": storm["simulator_test"]["22"]["runs"],
        "LlmRunsB": storm["simulator_test"]["26"]["runs"],
        "LlmAlarmUsed": alarm["simulator_test"]["26"]["used"],
        # against the agents without resilience investments; negative in the study, so a cost
        "AlarmCost": eur(-world["false alarm"]["d_net_revenue"]["mean"]),
        "CalmCost": eur(-world["calm"]["d_net_revenue"]["mean"]),
        "CalmFillStatic": pct(world["calm"]["fill"]["static"]["mean"]),
        "CalmFillTower": pct(world["calm"]["fill"]["control_tower"]["mean"]),
        "SurgeFillStatic": pct(world["demand only"]["fill"]["static"]["mean"]),
        "SurgeFillTower": pct(world["demand only"]["fill"]["control_tower"]["mean"]),
        "FillOvertime": pct(arm("internal")["fill"]["mean"]),
        "FillCustomers": pct(arm("revenue")["fill"]["mean"]),
        "Notice": notice,
        "LostNoSignal": eur(lost[0]),
        "LostSignal": eur(lost[notice]),
        "NoticeReps": NOTICE["design"]["replications"],
        "TraceRecords": TRACE["records_in_run"],
        # The rounded figures main.tex prints (the video says the same ones).
        "RFillTrad": pct(s["fill"]["mean"], 0),
        "RFillReplan": pct(v1["fill"]["mean"], 0),
        "RFillAgents": pct(tw["fill"]["mean"], 0),
        "RDeltaNet": keur(e2e["net_revenue"]["mean"]),
        "RLostNoSignal": keur(lost[0]),
        "RLostSignal": keur(lost[notice]),
        "RSurgeTrad": pct(world["demand only"]["fill"]["static"]["mean"], 0),
        "RSurgeAgents": pct(world["demand only"]["fill"]["control_tower"]["mean"], 0),
    }
    lines = ["% GENERATED by make_figures.py from docs/research/control-tower*.json. Do not edit."]
    lines += [f"\\newcommand{{\\{k}}}{{{v}}}" for k, v in m.items()]
    (HERE / "numbers.tex").write_text("\n".join(lines) + "\n")


# ── Table 1 rows (also generated) ────────────────────────────────────────────
def write_table() -> None:
    names = {
        "static": "Usual plan (static)",
        "central": "Weekly central planning",
        "agents_v1": "Department agents (sense, respond)",
        "prepare": "\\quad + Prepare (nexus budget)",
        "internal": "\\quad + Internal levers",
        "revenue": "\\quad + Customer negotiation",
        "tower": "\\quad + Rehearsal = \\textbf{SuReSuite agents}",
    }
    rows = []
    for a in STUDY["ladder"]:
        f = a["fill"]
        k = a.get("key_fill")
        kf = pct(k["mean"]) if k else "--"
        rows.append(
            f"{names[a['key']]} & {pct(f['mean'])}\\,$\\pm$\\,{pct(f['half_width'])} & {kf} & "
            f"{a['net_revenue']['mean'] / 1000:.1f} \\\\"
        )
    storm = next(w for w in STUDY["llm_strategist"]["worlds"] if w["key"] == "perfect storm")["llm_strategist"]
    rows.append("\\midrule")
    rows.append(
        f"\\quad + LLM advisors (recorded) & {pct(storm['fill']['mean'])}\\,$\\pm$\\,"
        f"{pct(storm['fill']['half_width'])} & {pct(storm['key_fill']['mean'])} & "
        f"{storm['net_revenue']['mean'] / 1000:.1f} \\\\"
    )
    head = [
        "% GENERATED by make_figures.py from docs/research/control-tower.json. Do not edit.",
        "\\begin{tabular}{@{}lccr@{}}",
        "\\toprule",
        "& \\multicolumn{2}{c}{On-time delivery (\\%)} & Net rev. \\\\",
        "\\cmidrule(lr){2-3}",
        "Planning approach & all orders & key cust. & (k\\euro) \\\\",
        "\\midrule",
    ]
    (HERE / "table-ladder.tex").write_text("\n".join(head + rows + ["\\bottomrule", "\\end{tabular}"]) + "\n")


if __name__ == "__main__":
    write_numbers()
    write_table()
    print("wrote numbers.tex, table-ladder.tex")
