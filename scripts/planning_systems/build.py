"""Build docs/research/planning-systems.json from the stored results of the paper's study.

The paper: Nguyen & Ivanov, "Coordinating Supply Chain Planning: From Sequential to
Orchestrated Multi-Agent Planning" (INCOM 2027). Its study is its own repository
(phunguyen285/autonomous-planning-IMS2027): a separate simulation of MRP, IBP and a
multi-agent system on Willems (2008) chain 10. Nothing here simulates; this script only
aggregates that repository's `results/` files, so every figure the app shows from this
file is the paper's own.

    python scripts/planning_systems/build.py /path/to/autonomous-planning-IMS2027
    python scripts/planning_systems/build.py /path/to/... --check
"""
import json, subprocess, sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "research" / "planning-systems.json"
SYSTEMS = ["MRP", "IBP", "MAS"]


def fill(df):
    g = df.groupby("week")[["sales", "orders"]].sum()
    return g.sales / g.orders


def series(df, window):
    """Value fill rate per measured week, pooled over the replications, as a centred moving average."""
    out = {}
    for s in SYSTEMS:
        f = fill(df[(df.system == s) & df.measured])
        out[s] = [None if pd.isna(v) else round(float(v), 4) for v in f.rolling(window, center=True).mean()]
    return out


def build(repo: Path) -> dict:
    res = repo / "results"
    settings = json.loads((res / "study_suppliers_settings.json").read_text())
    weekly = pd.read_csv(res / "weekly_runs.csv")
    study = pd.read_csv(res / "study_suppliers.csv")
    cycle = pd.read_csv(res / "study_cycle.csv")
    commit = subprocess.run(["git", "-C", str(repo), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    base = weekly[weekly.supplier == "none"]
    m = base[base.measured].groupby("system")[["sales", "orders"]].sum()
    weeks = sorted(int(w) for w in base[base.measured].week.unique())

    def by_duration(df, system):
        d = df[df.system == system].groupby("duration").fill_rate_dis.mean()
        return {str(int(k)): round(float(v), 4) for k, v in d.items()}

    cycles = [
        {"key": "ibp_monthly", "label": "IBP, monthly cycle", "none": round(float(study[study.system == "IBP"].fill_rate_base.mean()), 4), **by_duration(study, "IBP")},
        {"key": "ibp_weekly", "label": "IBP, weekly cycle", "none": round(float(cycle.fill_rate_base.mean()), 4), **by_duration(cycle, "IBP weekly")},
        {"key": "mas_weekly", "label": "MAS, weekly cycle", "none": round(float(study[study.system == "MAS"].fill_rate_base.mean()), 4), **by_duration(study, "MAS")},
        {"key": "mrp", "label": "MRP alone", "none": round(float(study[study.system == "MRP"].fill_rate_base.mean()), 4), **by_duration(study, "MRP")},
    ]
    start = int(settings["starts"]["at"])
    longest = max(settings["durations"])
    disruptions = []
    for sup in ["A", "B", "C", "Q"]:
        d = weekly[(weekly.supplier == sup) & (weekly.start == start) & (weekly.duration == longest)]
        mean = study[(study.supplier == sup) & (study.duration == longest)].groupby("system").fill_rate_dis.mean()
        disruptions.append({"supplier": sup, "from_week": start, "to_week": start + longest - 1,
                            "mean": {s: round(float(mean[s]), 4) for s in SYSTEMS}, "weekly": series(d, 4)})
    return {
        "generated_by": "scripts/planning_systems/build.py",
        "paper": {"title": "Coordinating Supply Chain Planning: From Sequential to Orchestrated Multi-Agent Planning",
                  "authors": "Nguyen, P. and Ivanov, D.", "venue": "IFAC INCOM 2027"},
        "source": {"repository": "phunguyen285/autonomous-planning-IMS2027", "commit": commit,
                   "files": ["results/weekly_runs.csv", "results/study_suppliers.csv", "results/study_cycle.csv", "results/study_suppliers_settings.json"]},
        "measure": "value fill rate: revenue of the units delivered on time over revenue of the units ordered",
        "design": {"data": "Willems (2008) chain 10: 13 products, 45 materials, 25 assumed suppliers", "replications": settings["n_rep"],
                   "warmup_weeks": settings["warmup"], "measured_weeks": settings["weeks"], "durations": settings["durations"],
                   "starts": settings["starts"], "capacity_factor": settings["cap_factor"], "push_out_acceptance": settings["accept"],
                   "runs_per_system": int(len(study) / 3)},
        "suppliers": [
            {"id": "A", "materials": "7 materials, one used in all 13 products", "alternative": "all 7 at B", "title": "Largest, with alternatives"},
            {"id": "B", "materials": "4 materials", "alternative": "2 of 4 at A", "title": "Large, partly with alternatives"},
            {"id": "C", "materials": "4 materials", "alternative": "none", "title": "Large, single source"},
            {"id": "Q", "materials": "1 material, lead time 18 weeks", "alternative": "none", "title": "One part, the longest lead time"},
        ],
        "weeks": weeks,
        "business_as_usual": {"mean": {s: round(float(m.sales[s] / m.orders[s]), 4) for s in SYSTEMS}, "weekly": series(base, 13), "smoothing_weeks": 13},
        "cycles": cycles,
        "disruptions": disruptions,
        "disruption_smoothing_weeks": 4,
        "limits": ["The agents follow fixed rules: no learning, at most three rounds a week.",
                   "Suppliers, alternative suppliers and capacities are assumed; the data set does not name them.",
                   "One manufacturer and one supplier disruption at a time; the supplier reports its remaining time every week."],
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    text = json.dumps(build(Path(args[0])), indent=1) + "\n"
    if "--check" in sys.argv:
        sys.exit(0 if OUT.exists() and OUT.read_text() == text else f"{OUT.relative_to(ROOT)} is stale")
    OUT.write_text(text)
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
