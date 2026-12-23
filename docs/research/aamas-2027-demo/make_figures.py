#!/usr/bin/env python3
"""Figures and numbers for the AAMAS 2027 demo paper.

Every number the paper prints comes from the connected study's published data,
docs/research/control-tower.json (written by scsim/scripts/study_control_tower.py),
and from its decision trace, docs/research/control-tower-trace.json. Nothing is
typed by hand: this script writes

  figures/fig-storm.pdf   the teaser: the same storm, two outcomes
  figures/fig-storm.png   a preview of it
  numbers.tex             one LaTeX macro per number the text uses

Run from the repository root or from this folder:

  python3 docs/research/aamas-2027-demo/make_figures.py
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch, Rectangle  # noqa: E402

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
STUDY = json.loads((ROOT / "docs/research/control-tower.json").read_text())
TRACE = json.loads((ROOT / "docs/research/control-tower-trace.json").read_text())

# Palette, checked with the dataviz validator: the accent and the context gray pass
# the colour-vision and contrast checks as a pair; the gray is also dashed and every
# line is labelled at its end, so identity never rests on colour alone.
TOWER = "#0c6f75"   # with the agents (the product's teal, one step darker for print)
USUAL = "#8f8f8f"   # usual plan, context
CENTRAL = "#b5b5b5"  # weekly central planning, context
INK = "#1a1a1a"
INK2 = "#5c5c5c"
STORM = "#fbe9e9"   # event tint, not a series colour
GRID = "#e6e6e6"

# The paper is set in Libertine (acmart); figures use its sans companion, which
# reads better at 6-7 pt. Libertinus is the maintained fork of both.
from matplotlib import font_manager  # noqa: E402

for _otf in Path("/usr/share/texlive/texmf-dist/fonts/opentype/public/libertinus-fonts").glob("Libertinus*.otf"):
    font_manager.fontManager.addfont(str(_otf))

plt.rcParams.update({
    "font.family": "sans-serif",
    "font.sans-serif": ["Libertinus Sans", "DejaVu Sans"],
    "font.size": 7.5,
    "axes.edgecolor": INK2,
    "axes.linewidth": 0.5,
    "xtick.color": INK2,
    "ytick.color": INK2,
    "xtick.major.width": 0.5,
    "ytick.major.width": 0.5,
    "xtick.major.size": 2.5,
    "ytick.major.size": 2.5,
    "pdf.fonttype": 42,
})


def arm(key: str) -> dict:
    return next(a for a in STUDY["ladder"] if a["key"] == key)


def pct(x: float, nd: int = 1) -> str:
    return f"{100 * x:.{nd}f}"


def eur(x: float) -> str:
    return f"{x:,.0f}".replace(",", "{,}")


# ── numbers.tex ──────────────────────────────────────────────────────────────
def write_numbers() -> None:
    ev = STUDY["events"]
    s, c, v1, tw = arm("static"), arm("central"), arm("agents_v1"), arm("tower")
    e2e = STUDY["end_to_end"]["vs_static"]
    llm = STUDY["llm_strategist"]
    storm = next(w for w in llm["worlds"] if w["key"] == "perfect storm")
    alarm = next(w for w in llm["worlds"] if w["key"] == "false alarm")
    b1000 = next(b for b in STUDY["budgets"] if b["budget"] == 1000.0)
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
        "NexusFill": pct(b1000["nexus"]["fill"]["mean"]),
        "VolumeFill": pct(b1000["volume"]["fill"]["mean"]),
        "NexusGain": eur(b1000["d_net_revenue"]["mean"]),
        "Rehearsals": f"{tw_act['rehearsals']:.0f}",
        "Switched": f"{tw_act['plans_switched']:.1f}",
        "LlmModel": llm["model"],
        "LlmFill": pct(storm["llm_strategist"]["fill"]["mean"]),
        "LlmDeltaNet": eur(storm["d_net_revenue"]["mean"]),
        "LlmDeltaNetHW": eur(storm["d_net_revenue"]["half_width"]),
        "LlmUsedA": storm["simulator_test"]["22"]["used"],
        "LlmUsedB": storm["simulator_test"]["26"]["used"],
        "LlmRunsA": storm["simulator_test"]["22"]["runs"],
        "LlmAlarmKept": alarm["simulator_test"]["22"]["worse_so_default_kept"]
        + alarm["simulator_test"]["26"]["worse_so_default_kept"],
        "LlmAlarmRuns": alarm["simulator_test"]["22"]["runs"] + alarm["simulator_test"]["26"]["runs"],
        "AlarmGain": eur(next(w for w in STUDY["worlds"] if w["key"] == "false alarm")["d_net_revenue"]["mean"]),
        "CalmGain": eur(next(w for w in STUDY["worlds"] if w["key"] == "calm")["d_net_revenue"]["mean"]),
        "TraceRecords": TRACE["records_in_run"],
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
        "tower": "\\quad + Rehearsal = \\textbf{Control Tower}",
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
        f"\\quad + LLM strategists (recorded) & {pct(storm['fill']['mean'])}\\,$\\pm$\\,"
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


# ── Figure: the same storm, two outcomes ─────────────────────────────────────
def decisions() -> list[tuple[int, str, str]]:
    """The moments the teaser numbers, read from the decision trace of the
    replication the study publishes as typical of the Control Tower arm (the one
    closest to the arm's mean fill and net revenue). The asserts stop the build if
    a re-run of the study moves a moment, so the figure cannot silently disagree
    with the trace."""
    by_week = {w["week"]: w["records"] for w in TRACE["weeks"]}

    def has(week: int, node: str, rationale: str) -> bool:
        return any(r["node"] == node and r["rationale"] == rationale for r in by_week.get(week, []))

    funded = next(r for r in by_week[10] if r["rationale"] == "prep_funded")
    spend = funded["decision"]["spend_estimate"]
    assert has(10, "network_analyst", "msg_inform"), "trace changed: ranking moved"
    assert has(23, "mA", "alt_confirmed"), "trace changed: backup booking moved"
    assert has(32, "sales", "orders_pulled_in"), "trace changed: pull-in moved"
    assert has(33, "plant", "overtime_granted"), "trace changed: overtime moved"
    assert has(37, "sales", "orders_pushed_out"), "trace changed: push-out moved"
    budget = STUDY["preparedness_budget"]
    return [
        (10, "Prepare", f"Network analyst ranks parts by stress-test loss; Finance spends "
                        f"\u20ac{spend:,.0f} of \u20ac{budget:,.0f}, most of it on part mA"),
        (23, "Sense", "A warning two tiers up points at Supplier A; Procurement books backup capacity at B"),
        (32, "Respond", "Sales asks key customer K to take orders early; Production adds overtime"),
        (37, "Respond", "Customer R1 takes a later delivery for a discount; its stock goes to K"),
    ]


def fig_storm() -> None:
    import textwrap

    ev = STUDY["events"]
    o, s = ev["outage"], ev["surge"]
    w0, w1 = 8, 58
    sel = [w for w in range(len(arm("static")["weekly"]["fill"])) if w0 <= w <= w1]

    def series(key):
        return [100 * arm(key)["weekly"]["fill"][w] for w in sel]

    fig = plt.figure(figsize=(7.0, 2.05))
    ax = fig.add_axes([0.052, 0.155, 0.585, 0.635])
    strip = fig.add_axes([0.052, 0.815, 0.585, 0.105], sharex=ax)
    side = fig.add_axes([0.662, 0.03, 0.338, 0.94])
    side.axis("off")

    # the storm: one tint for the outage, a bracket for the surge
    ax.axvspan(o["from_week"] - 0.5, o["to_week"] + 0.5, color=STORM, lw=0, zorder=0)
    red = "#a23b3b"
    ax.text(40, 38, f"Supplier A stops\n(weeks {o['from_week']}\u2013{o['to_week']})", ha="center", va="center",
            fontsize=6.8, color=red, linespacing=1.05)
    ax.annotate("", xy=(s["from_week"] - 0.4, 17), xytext=(s["to_week"] + 0.4, 17),
                arrowprops=dict(arrowstyle="|-|", lw=0.6, color=red, mutation_scale=2.2, shrinkA=0, shrinkB=0))
    ax.text((s["from_week"] + s["to_week"]) / 2, 19.5, f"K orders \u00d7{s['factor']:.1f}", ha="center",
            va="bottom", fontsize=6.5, color=red)

    ax.plot(sel, series("central"), color=CENTRAL, lw=0.9, zorder=2, solid_joinstyle="round")
    ax.plot(sel, series("static"), color=USUAL, lw=1.2, ls=(0, (3.2, 1.6)), zorder=3)
    ax.plot(sel, series("tower"), color=TOWER, lw=2.0, zorder=4, solid_capstyle="round", solid_joinstyle="round")

    # direct labels on the lines, where each line is alone
    ax.text(38, 91.5, "Control Tower", ha="center", va="top", fontsize=7.2, color=TOWER, fontweight="bold")
    ax.text(41, 66.5, "one central planner", ha="center", va="bottom", fontsize=6.5, color=INK2)
    ax.text(40, 3, "usual plan", ha="center", va="bottom", fontsize=6.5, color=INK2)

    # the two early signals
    for wk, txt, ha in ((ev["supply_warning"]["week"], "warning ", "right"),
                        (ev["demand_forecast"]["week"], " forecast", "left")):
        ax.annotate("", xy=(wk, 97.5), xytext=(wk, 85),
                    arrowprops=dict(arrowstyle="-|>", lw=0.6, color=INK, mutation_scale=5, shrinkA=0, shrinkB=0))
        ax.text(wk, 86, txt, ha=ha, va="center", fontsize=6.2, color=INK)

    tw = arm("tower")["weekly"]["fill"]
    for i, (wk, _a, _t) in enumerate(decisions(), start=1):
        y = 100 * tw[wk]
        ax.plot([wk], [y], marker="o", ms=8.2, mfc="white", mec=TOWER, mew=1.0, zorder=6, clip_on=False)
        ax.text(wk, y - 0.3, str(i), ha="center", va="center", fontsize=6.2, color=TOWER, fontweight="bold",
                zorder=7)

    ax.set_xlim(w0 - 0.5, w1 + 0.5)
    ax.set_ylim(0, 104)
    ax.set_yticks([0, 25, 50, 75, 100])
    ax.set_yticklabels(["0", "25", "50", "75", "100%"])
    ax.set_xticks(list(range(10, w1 + 1, 5)))
    ax.tick_params(labelsize=6.5, pad=1.5)
    ax.set_xlabel("week", fontsize=6.8, color=INK2, labelpad=1)
    ax.set_ylabel("orders delivered on time", fontsize=6.8, color=INK2, labelpad=1.5)
    ax.grid(axis="y", color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    for sp in ("top", "right"):
        ax.spines[sp].set_visible(False)

    acts = [("Prepare", w0 - 0.5, ev["supply_warning"]["week"] - 0.5),
            ("Sense", ev["supply_warning"]["week"] - 0.5, o["from_week"] - 0.5),
            ("Respond", o["from_week"] - 0.5, o["to_week"] + 0.5),
            ("Recover", o["to_week"] + 0.5, w1 + 0.5)]
    for n, (name, a, b) in enumerate(acts, start=1):
        strip.add_patch(Rectangle((a + 0.15, 0), b - a - 0.3, 1, color="#e1eeef", lw=0))
        strip.text((a + b) / 2, 0.47, f"{n}  {name}", ha="center", va="center", fontsize=7, color=INK,
                   fontweight="bold")
    strip.set_ylim(0, 1)
    strip.axis("off")

    # the decisions behind the numbers
    side.text(0.0, 0.985, "What the agents did", fontsize=7.4, fontweight="bold", color=INK, va="top",
              transform=side.transAxes)
    y = 0.84
    items = [(str(i), f"week {wk} \u00b7 {act}", txt) for i, (wk, act, txt) in enumerate(decisions(), start=1)]
    for mark, head, txt in items:
        if mark.isdigit():
            side.plot([0.035], [y - 0.006], marker="o", ms=8.2, mfc="white", mec=TOWER, mew=1.0,
                      transform=side.transAxes, clip_on=False)
            side.text(0.035, y - 0.01, mark, ha="center", va="center", fontsize=6.2, color=TOWER,
                      fontweight="bold", transform=side.transAxes)
        else:
            side.plot([0.035], [y - 0.006], marker="o", ms=3.0, color=TOWER, transform=side.transAxes,
                      clip_on=False)
        side.text(0.095, y, head, fontsize=6.7, fontweight="bold", color=INK, va="center",
                  transform=side.transAxes)
        body = textwrap.fill(txt, 56)
        side.text(0.095, y - 0.04, body, fontsize=6.3, color=INK2, va="top", transform=side.transAxes,
                  linespacing=1.12)
        y -= 0.1 + 0.062 * (body.count("\n") + 1)

    out = HERE / "figures"
    out.mkdir(exist_ok=True)
    fig.savefig(out / "fig-storm.pdf")
    fig.savefig(out / "fig-storm.png", dpi=250)
    plt.close(fig)


# ── Figure: think slow, act fast ─────────────────────────────────────────────
LLM = "#6a4ce2"  # LLM strategists; validated with TOWER and USUAL as a trio


def fig_architecture() -> None:
    fig = plt.figure(figsize=(3.33, 2.62))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 79)
    ax.axis("off")

    def box(x, y, w, h, text, fc, ec, tc=INK, fs=6.3, bold=False, ls="-", lw=0.8, r=1.2):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}", fc=fc, ec=ec,
                                    lw=lw, ls=ls))
        ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs, color=tc,
                fontweight="bold" if bold else "normal", linespacing=1.05)

    def arrow(x0, y0, x1, y1, text="", color=INK2, side="right", ls="-", fs=5.9, dx=1.2):
        ax.annotate("", xy=(x1, y1), xytext=(x0, y0),
                    arrowprops=dict(arrowstyle="-|>", lw=0.7, color=color, mutation_scale=6, ls=ls,
                                    shrinkA=0, shrinkB=0))
        if text:
            xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
            ax.text(xm + (dx if side == "right" else -dx), ym, text, ha="left" if side == "right" else "right",
                    va="center", fontsize=fs, color=color, linespacing=1.05)

    def band_label(y, title, sub, color):
        ax.text(1.5, y, title, fontsize=7.0, fontweight="bold", color=color, va="center")
        ax.text(1.5, y - 3.3, sub, fontsize=5.9, color=INK2, va="center")

    # ── layer 1: think slow ──
    band_label(76, "Think slow", "LLM strategists, at two moments", LLM)
    box(3, 59, 23, 9, "Risk manager\nhow bad, how soon?", "#f1edfc", LLM, fs=5.9)
    box(32, 59, 23, 9, "Planning lead\nwhich settings?", "#f1edfc", LLM, fs=5.9)
    arrow(26, 63.5, 32, 63.5, color=LLM)
    box(64, 57.5, 33, 12, "Simulator gate\ntest each proposal in the twin;\nkeep it only if it scores better",
        "white", INK, fs=5.8, lw=0.9)
    arrow(55, 63.5, 64, 63.5, color=LLM)
    ax.text(59.5, 64.6, "propose", fontsize=5.6, color=LLM, ha="center", va="bottom")

    # ── layer 2: act fast ──
    ax.plot([1.5, 98.5], [53.5, 53.5], color=GRID, lw=0.6)
    band_label(50, "Act fast", "rule-based department agents, every week", TOWER)
    names = [("Risk", False), ("Network\nanalyst", False), ("Finance", False), ("Procure-\nment", False),
             ("Produc-\ntion", False), ("Planning\nlead", True), ("Logistics", False), ("Sales", False)]
    bw, gap, x0, y0 = 11.0, 1.2, 1.5, 33.5
    centers = []
    for i, (n, lead) in enumerate(names):
        x = x0 + i * (bw + gap)
        box(x, y0, bw, 8.5, n, TOWER if lead else "#e1eeef", TOWER, tc="white" if lead else INK, fs=5.6,
            bold=lead, r=1.0)
        centers.append(x + bw / 2)
    lead_x = centers[5]
    ax.plot([centers[0], centers[-1]], [30.6, 30.6], color=TOWER, lw=0.8)
    for c in centers:
        ax.plot([c, c], [30.6, y0], color=TOWER, lw=0.6)
    ax.text(2, 28.9, "FIPA-style messages", ha="left", va="top", fontsize=5.8, color=TOWER)
    # gate <-> planning lead: weekly rehearsal up, approved settings down
    arrow(lead_x - 2.6, 42.0, lead_x - 2.6, 57.5, "rehearse\nthe plan", color=TOWER, side="left", ls=(0, (2, 1.3)),
          fs=5.7, dx=1.0)
    arrow(lead_x + 2.6, 57.5, lead_x + 2.6, 42.0, "approved\nsettings", color=INK, side="right", fs=5.7, dx=1.0)

    # ── layer 3: the world ──
    ax.plot([1.5, 98.5], [24.0, 24.0], color=GRID, lw=0.6)
    band_label(20.5, "The world", "the simulator", INK)
    world = [("Rival\nbuyer", 2), ("Suppliers\nA\u2013E", 18.5), ("Plant", 35), ("Customers\nK, R1, R2", 51.5)]
    for n, x in world:
        box(x, 2.5, 14, 9, n, "white", USUAL, fs=5.8, r=1.0)
    for xa, xb in ((16, 18.5), (32.5, 35), (49, 51.5)):
        ax.annotate("", xy=(xb, 7), xytext=(xa, 7), arrowprops=dict(arrowstyle="-|>", lw=0.6, color=USUAL,
                                                                     mutation_scale=5, shrinkA=0, shrinkB=0))
    arrow(41, 11.5, 41, 30.6, "signals, stock,\ncustomer orders", color=INK2, fs=5.6, side="left", dx=1.0)
    arrow(47, 30.6, 47, 11.5, "orders, bookings,\nrequests to customers", color=INK2, fs=5.6, side="right", dx=1.0)
    box(76, 2.5, 21, 9, "Planner\nreads the trace", "#f4f4f4", INK2, fs=5.8, ls=(0, (2, 1.2)), r=1.0)
    ax.annotate("", xy=(86.5, 30.6), xytext=(86.5, 11.5),
                arrowprops=dict(arrowstyle="<|-", lw=0.6, color=INK2, ls=(0, (2, 1.3)), mutation_scale=5,
                                shrinkA=0, shrinkB=0))
    ax.text(85.3, 19.0, "every decision\nwith its reason", fontsize=5.6, color=INK2, va="center", ha="right")

    out = HERE / "figures"
    fig.savefig(out / "fig-architecture.pdf")
    fig.savefig(out / "fig-architecture.png", dpi=300)
    plt.close(fig)


if __name__ == "__main__":
    write_numbers()
    write_table()
    fig_storm()
    fig_architecture()
    print("wrote numbers.tex, table-ladder.tex, figures/fig-{storm,architecture}.{pdf,png}")
