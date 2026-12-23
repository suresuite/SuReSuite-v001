# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
# Developed in part within the ACCURATE project (Horizon Europe, GA 101138269).

"""The LLM strategist of the control-tower study: the LLM proposes, the simulator disposes.

``docs/demo/storyline.md`` §5b and ``docs/demo/plan.md`` §8. Two agents of the roster
judge, at two moments; everything else stays rule-based:

* the **risk manager** reads the warning (``docs/demo/news-article.md``) in week 22 and
  says how likely, how long and which of our suppliers. Its answer becomes the P-X.2
  ``risk_signals`` and ``exposure_map`` the engine already reads;
* the **planning lead** sets the strategy in week 22 and again in week 26, from a menu
  of existing P-X.2 settings. Before a strategy is used it is played forward against the
  rule-based default in the firm's own belief copy of the run (the rehearsal harness,
  ``scsim/agents/rehearsal.py``); when it scores worse, the default stays.

No engine change. A strategy is installed by a hook this script inserts into a compiled
run's own dispatch list, the way the study's observer is.

**Record, then replay.** No run here calls an LLM. ``study_control_tower.py --record-llm``
is run once by a person with a provider key; it writes
``docs/research/control-tower-llm-decisions.json`` (brief, prompt, their hash, the model
id, the raw answer, the parsed result, a timestamp). Every other run reads that file,
and fails when a brief or a prompt no longer has the hash it was recorded with. Until a
recording exists the file is a **fixture** (``"fixture": true``): an example written by
hand, and every output built from it says so.

What an LLM may NOT set, and why, is in ``MENU`` and ``NOT_ON_THE_MENU`` below.
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import numpy as np

from scsim.agents import rehearsal as R
from scsim.core.phases import PhaseId
from scsim.io.registry_export import build_registry

ROOT = Path(__file__).resolve().parents[2]
DECISIONS = ROOT / "docs" / "research" / "control-tower-llm-decisions.json"
ARTICLE = ROOT / "docs" / "demo" / "news-article.md"
RECORDER = ROOT / "supabase" / "functions" / "project-ai-chat" / "eval" / "record_study_decision.ts"
POLICY_ID = "coordinated_planning"

# ── the menu: NAMES only; every type, range and note comes from the registry ──

#: The P-X.2 settings the planning lead may choose. Each can still change in week 22
#: or 26, and none is a price or an assumption about other firms.
MENU = (
    "overtime", "pushout", "pullin", "expediting", "reschedule_open_orders",
    "safety_weeks", "max_bid_pct", "weekly_budget", "alert_threshold",
    "pushout_weeks", "pullin_weeks",
)

#: Why the rest of P-X.2 is not offered (shown in the study's page).
NOT_ON_THE_MENU = [
    ("The preparation (ranking, budget, buffers, reserved capacity)",
     "decided once in week 10, before either moment; a later choice would change nothing"),
    ("The warnings and the exposure map", "they are the risk manager's reading, not a strategy"),
    ("Prices, fees, discounts and the overtime factor",
     "they are terms of trade, not choices: a customer accepts a moved order at any discount, "
     "so a discount of zero would be free money"),
    ("How suppliers, customers and the rival behave", "assumptions about the world, the same in every run"),
    ("Testing plans in the simulator", "the guardrail is not the strategist's to switch off"),
    ("Overtime before or after moved orders",
     "P-X.2 has no such setting: orders are moved only for what overtime cannot cover; "
     "each of the two can be switched on or off"),
]


def _entry() -> dict:
    return next(p for p in build_registry()["policies"] if p["id"] == POLICY_ID)


def menu_schema() -> dict:
    """The planning lead's answer as a JSON schema, GENERATED from the registry
    export: this module supplies the names in ``MENU`` and nothing else."""
    props = _entry()["params_schema"]["properties"]
    missing = [k for k in MENU if k not in props]
    if missing:
        raise KeyError(f"the registry has no P-X.2 setting named {missing}")
    keep = ("type", "anyOf", "enum", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum")
    settings = {k: {**{f: props[k][f] for f in keep if f in props[k]},
                    "description": " ".join(str(props[k].get(f, "")) for f in ("notes", "unit")).strip()}
                for k in MENU}
    return {
        "type": "object", "additionalProperties": False, "required": ["settings", "reasoning"],
        "properties": {
            "settings": {"type": "object", "additionalProperties": False, "properties": settings,
                         "description": "Only the settings you want to change. An empty object keeps the plan."},
            "reasoning": {"type": "string", "description": "Two or three plain sentences."},
        },
    }


def risk_schema(suppliers: list[str]) -> dict:
    """The risk manager's answer. ``likelihood`` takes the registry's own signal
    statuses, because that is the only likelihood a P-X.2 risk signal can carry."""
    sig = _entry()["params_schema"]["$defs"]["RiskSignal"]["properties"]
    return {
        "type": "object", "additionalProperties": False,
        "required": ["severity", "likelihood", "onset_weeks", "duration_weeks_low",
                     "duration_weeks_high", "exposed_suppliers", "reasoning"],
        "properties": {
            "severity": {"type": "string", "enum": ["low", "medium", "high"],
                         "description": "How bad for us if it happens. Shown to people; the planner "
                                        "treats a supplier under warning as fully stopped."},
            "likelihood": {"type": "string", "enum": list(sig["status"]["enum"]),
                           "description": "verified: confirmed by those involved. corroborated: several "
                                          "independent reports. provisional: one unconfirmed report."},
            "onset_weeks": {"type": "integer", "minimum": 0, "maximum": int(sig["onset_delay_weeks"]["maximum"]),
                            "description": "Weeks from now until deliveries stop."},
            "duration_weeks_low": {"type": "number", "exclusiveMinimum": 0, "maximum": 104},
            "duration_weeks_high": {"type": "number", "exclusiveMinimum": 0, "maximum": 104},
            "exposed_suppliers": {"type": "array", "items": {"type": "string", "enum": suppliers},
                                  "description": "Which of OUR direct suppliers this reaches."},
            "reasoning": {"type": "string", "description": "Two or three plain sentences."},
        },
    }


# ── prompts ───────────────────────────────────────────────────────────────────

RISK_SYSTEM = (
    "You are the risk manager of a mid-sized manufacturer. You read one warning and judge it for the "
    "planning team. Use only what the brief says: the article, and the company's own supply map. Do not "
    "assume anything the brief does not state. Answer with one JSON object that follows the schema, and "
    "nothing else. Give a range for how long a stoppage would last; the planners will use its midpoint."
)
LEAD_SYSTEM = (
    "You are the planning lead of a mid-sized manufacturer. Once, now, you set the strategy the "
    "department agents (procurement, production, logistics, sales, finance) will follow in their weekly "
    "plans. You choose only from the settings in the schema, and you never write an order quantity: the "
    "department agents calculate those. Use only what the brief says the company knows this week. Change "
    "a setting only when you can say why; an empty settings object keeps the current plan. Your strategy "
    "will be tested in the company's simulator against the current plan before it is used, and dropped "
    "if it does worse. Answer with one JSON object that follows the schema, and nothing else."
)


def article() -> str:
    text = ARTICLE.read_text()
    m = re.search(r"<!-- article:start -->\n(.*?)\n<!-- article:end -->", text, re.S)
    if not m:
        raise ValueError(f"{ARTICLE} has no article between its two markers")
    return m.group(1).strip()


def _user(brief: dict, schema: dict) -> str:
    return ("BRIEF\n" + json.dumps(brief, indent=1, ensure_ascii=False, sort_keys=True)
            + "\n\nANSWER SCHEMA\n" + json.dumps(schema, indent=1, ensure_ascii=False, sort_keys=True))


def brief_hash(brief: dict, system: str, user: str) -> str:
    blob = json.dumps(brief, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n" + system + "\n" + user
    return hashlib.sha256(blob.encode()).hexdigest()


# ── the briefs: only what the firm knows ──────────────────────────────────────

def _r(x: Any, d: int = 1) -> float:
    return round(float(x), d) + 0.0


def risk_brief(S) -> dict:
    """Week 22: the article, and the company's own supply map (the Cartographer's
    approved edges). Nothing from the run, and nothing about what will happen."""
    net = S.network()
    return {
        "week": S.SIGNAL[0]["sensed_week"],
        "article": article(),
        "our_direct_suppliers": [{"supplier": s.id} for s in net.suppliers],
        "supply_map": [{"upstream_firm": e["upstream_id"], "supplies_our_supplier": e["supplier_id"],
                        "confidence": e["confidence"]} for e in S.EXPOSURE],
        "what_each_supplier_delivers": sorted(
            {(l.supplier_id, l.material_id) for l in net.supplier_links}),
    }


def lead_brief(ctx, st: dict, p) -> dict:
    """What the firm knows in ``ctx.week``, for the planning lead. Reads the firm's
    own state and beliefs only; never ``ctx.events`` (the world's schedule), the
    future of ``demand_schedule``, a supplier agent's private bias, or the rival.
    ``test_the_brief_never_reads_the_realized_future`` holds it to that."""
    m, t = ctx.model, ctx.week
    orch, belief = st["orch"], st["belief"]
    warnings = []
    for sig in orch.risk.signals:
        if sig.sensed_week > t:
            continue
        warnings.append({
            "about": sig.target_id, "heard_in_week": int(sig.sensed_week), "status": sig.status,
            "expected_to_start_in_week": int(round(sig.sensed_week + sig.onset_delay_weeks)),
            "expected_to_last_weeks": _r(sig.duration_estimate_weeks),
            "reaches_our_suppliers": [m.sup_ids[s] for s, _ in orch.mapping.resolve(sig.target_id)],
        })
    demand_warnings = [{
        "product": d.product_id, "customer": d.customer_id, "heard_in_week": int(d.sensed_week),
        "from_week": int(d.start_week), "for_weeks": int(d.duration_weeks),
        "expected_factor": _r(d.factor_estimate, 2), "status": d.status,
    } for d in belief.signals if d.sensed_week <= t]
    stopped = sorted({m.sup_ids[e.supplier_idx] for e in ctx.events_visible()
                      if not (e.is_plant or e.is_material)})
    H = 12
    ahead = belief.products(ctx, t + 1, H)
    hz = int(p.confirmation_horizon_weeks)
    key_rows = belief.rows(ctx, t + 1, hz)[belief.key_rows]
    key_prod = m.row_prod[belief.key_rows]
    plan = st.get("prep_plan")
    need = np.asarray(m.exp_demand_m, dtype=float)
    return {
        "week": int(t),
        "supply_warnings": warnings,
        "demand_warnings": demand_warnings,
        "suppliers_stopped_now": stopped,
        "stress_test_ranking": [{"target": k, "loss_if_it_fails": _r(v, 0)}
                                for k, v in sorted(p.nexus_scores.items(), key=lambda kv: (-kv[1], kv[0])) if v > 0],
        "preparation_already_paid_for": None if plan is None else {
            "budget": _r(p.prep_budget, 0), "spent": _r(plan.spend_estimate, 0),
            "safety_stock_units": {m.mat_ids[i]: _r(u, 0) for i, u in enumerate(plan.buffers) if u > 0},
            "reserved_backup_units_per_week": [
                {"supplier": m.sup_ids[m.link_sup[k]], "material": m.mat_ids[m.link_mat[k]], "units": _r(u, 0)}
                for k, u in sorted(plan.reserved.items())],
        },
        "key_customers": list(p.key_customers),
        "key_customer_orders_next_weeks": {
            "weeks": hz,
            "units_by_product": {m.prod_ids[j]: _r(key_rows[key_prod == j].sum(), 0)
                                 for j in sorted(set(int(x) for x in key_prod))},
        },
        "products": [{
            "product": m.prod_ids[j], "price": _r(m.unit_price[j], 2), "capacity_per_week": _r(m.capacity[j]),
            "expected_orders_per_week_next_12": _r(ahead[j].mean()),
            "highest_expected_week": _r(ahead[j].max()),
            "finished_stock": _r(ctx.fg_on_hand[j]), "orders_waiting": _r(ctx.backlog[j]),
        } for j in range(m.n_prods)],
        "materials": [{
            "material": m.mat_ids[i], "stock": _r(ctx.on_hand[i], 0), "usual_need_per_week": _r(need[i]),
            "weeks_of_stock": None if need[i] <= 0 else _r(ctx.on_hand[i] / need[i]),
        } for i in range(m.n_mats)],
        "current_settings": {k: getattr(p, k) for k in MENU},
    }


# ── parsing: an answer that fails its schema is rejected, and the default stays ─

def _json_of(raw: str) -> dict:
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        raise ValueError("the answer holds no JSON object")
    return json.loads(m.group(0))


def parse_risk(raw: str, suppliers: list[str]) -> dict:
    a = _json_of(raw)
    sch = risk_schema(suppliers)
    extra = set(a) - set(sch["properties"])
    lack = set(sch["required"]) - set(a)
    if extra or lack:
        raise ValueError(f"unexpected {sorted(extra)}, missing {sorted(lack)}")
    for k in ("severity", "likelihood"):
        if a[k] not in sch["properties"][k]["enum"]:
            raise ValueError(f"{k} is {a[k]!r}")
    lo, hi = float(a["duration_weeks_low"]), float(a["duration_weeks_high"])
    if not (0 < lo <= hi <= 104):
        raise ValueError("the duration range is not 0 < low <= high <= 104")
    on = a["onset_weeks"]
    if not isinstance(on, int) or isinstance(on, bool) or not (0 <= on <= sch["properties"]["onset_weeks"]["maximum"]):
        raise ValueError(f"onset_weeks is {on!r}")
    if not isinstance(a["exposed_suppliers"], list) or any(s not in suppliers for s in a["exposed_suppliers"]):
        raise ValueError("exposed_suppliers names a firm that is not one of our suppliers")
    if not isinstance(a["reasoning"], str) or not a["reasoning"].strip():
        raise ValueError("no reasoning")
    return a


def parse_lead(raw: str, params_cls, current: dict) -> dict:
    a = _json_of(raw)
    if set(a) != {"settings", "reasoning"} or not isinstance(a["settings"], dict):
        raise ValueError("the answer is not {settings, reasoning}")
    off = set(a["settings"]) - set(MENU)
    if off:
        raise ValueError(f"not on the menu: {sorted(off)}")
    if not isinstance(a["reasoning"], str) or not a["reasoning"].strip():
        raise ValueError("no reasoning")
    params_cls.model_validate({**current, **a["settings"]})   # the registry model's own ranges
    return a


def signals_from(judgement: dict, S) -> tuple[list, list]:
    """The risk manager's judgement as the two P-X.2 inputs. Likelihood is the
    signal's status; the range becomes its midpoint; severity is not an input
    (a supplier under warning is planned for as fully stopped)."""
    base = S.SIGNAL[0]
    sig = {"target_id": base["target_id"], "sensed_week": base["sensed_week"],
           "status": judgement["likelihood"],
           "duration_estimate_weeks": (float(judgement["duration_weeks_low"])
                                       + float(judgement["duration_weeks_high"])) / 2.0,
           "onset_delay_weeks": int(judgement["onset_weeks"])}
    known = {(e["upstream_id"], e["supplier_id"]): e["confidence"] for e in S.EXPOSURE}
    edges = [{"upstream_id": base["target_id"], "supplier_id": s,
              "confidence": known.get((base["target_id"], s), "provisional")}
             for s in judgement["exposed_suppliers"]]
    return [sig], edges


# ── the hook: test first, then install ────────────────────────────────────────

class Strategist:
    """Inserted before P-X.2's weekly plan. At each moment it writes down the
    brief, and, when given a strategy for that week, plays it against the plan in
    force in the firm's belief copy (``R.rehearse``, the rehearsal harness, with
    two candidates instead of three) and installs it only when it scores higher."""

    def __init__(self, compiled, strategies: Optional[dict[int, dict]] = None, moments=()) -> None:
        self.pol = next(p for p in compiled.policies if p.id == POLICY_ID)
        self.base = self.pol.params
        self.strategies = strategies or {}
        self.moments = tuple(moments) or tuple(sorted(self.strategies))
        self.briefs: list[dict[int, dict]] = []
        self.tests: list[dict[int, dict]] = []
        self.horizon = compiled.model.settings.horizon
        plan = compiled.dispatch[PhaseId.PH20]
        i = next(i for i, x in enumerate(plan) if x[2] is not self and x[0] == 70)
        plan.insert(i, (69, plan[i][1], self))
        last = compiled.dispatch[PhaseId.PH99]
        last.append((10 ** 6 + 1, last[-1][1], self._end))

    def _end(self, ctx) -> None:
        # The plugin object is shared by the replications: hand it back as it came,
        # so the next replication is set up with the study's own parameters.
        st = ctx.policy_state.get(POLICY_ID) or {}
        if not st.get("in_rehearsal") and ctx.week == self.horizon - 1:
            self.pol.params = self.base

    def __call__(self, ctx) -> None:
        st = ctx.policy_state[POLICY_ID]
        if st["in_rehearsal"]:
            return
        if ctx.week == 0:
            self.pol.params = self.base
            self.pol._install(st, self.base)
            self.briefs.append({})
            self.tests.append({})
        t = ctx.week
        if t not in self.moments:
            return
        self.briefs[-1][t] = lead_brief(ctx, st, self.pol.params)
        change = self.strategies.get(t)
        if not change:
            return
        new = type(self.base).model_validate({**self.pol.params.model_dump(), **change})
        keep = R.DEFAULT_CANDIDATES
        R.DEFAULT_CANDIDATES = {"as_planned": {}, "strategy": dict(change)}
        try:
            best, scores = R.rehearse(self.pol, ctx, st, self.pol._install)
        finally:
            R.DEFAULT_CANDIDATES = keep
        used = best == "strategy"
        if used:
            self.pol.params = new
            self.pol._install(st, new)
        self.tests[-1][t] = {"used": used, "strategy": float(scores["strategy"]),
                             "as_planned": float(scores["as_planned"])}


# ── the recording ─────────────────────────────────────────────────────────────

#: The example answers of the FIXTURE: written by hand, never presented as a model's.
FIXTURE_ANSWERS = {
    "risk-22": {
        "severity": "high", "likelihood": "verified", "onset_weeks": 8,
        "duration_weeks_low": 10, "duration_weeks_high": 18, "exposed_suppliers": ["A"],
        "reasoning": "Example. The union and the company both confirm the vote, so this is more than a "
                     "rumour. The walkout starts in eight weeks and an analyst expects ten to eighteen. "
                     "Our map shows this firm supplies Supplier A.",
    },
    "lead-22": {
        "settings": {"safety_weeks": 3.0, "max_bid_pct": 45.0},
        "reasoning": "Example. Supplier A is expected to stop in eight weeks and it is first in the stress "
                     "test. I would hold a week more cover and be ready to outbid other buyers for backup "
                     "capacity.",
    },
    "lead-26": {
        "settings": {"safety_weeks": 4.0, "pushout_weeks": 3},
        "reasoning": "Example. The key customer will now order much more of P2 while Supplier A is down. "
                     "I would hold more cover and ask smaller customers for a shorter delay.",
    },
}


def load() -> dict:
    if not DECISIONS.exists():
        raise FileNotFoundError(
            f"{DECISIONS.relative_to(ROOT)} is missing: run study_control_tower.py --write-llm-fixture "
            "(an example) or --record-llm (a model's answers)")
    return json.loads(DECISIONS.read_text())


def _call_model(system: str, user: str, model_id: Optional[str]) -> tuple[str, str]:
    """One call through the chat function's own provider module, by a Deno script
    beside it. Needs Deno and that provider's key in the environment."""
    req = json.dumps({"model_id": model_id, "system": system, "user": user})
    out = subprocess.run(["deno", "run", "--allow-env", "--allow-net", "--allow-read", str(RECORDER)],
                         input=req, capture_output=True, text=True, timeout=180)
    if out.returncode != 0:
        raise RuntimeError(f"the recorder failed: {out.stderr.strip()[:1500]}")
    ans = json.loads(out.stdout)
    return ans["model"], ans["reply"]


def _entry_for(eid: str, role: str, week: int, brief: dict, system: str, schema: dict) -> dict:
    user = _user(brief, schema)
    return {"id": eid, "role": role, "week": week, "brief": brief,
            "prompt": {"system": system, "user": user}, "hash": brief_hash(brief, system, user)}


def build_recording(S, scores: dict, live: bool, model_id: Optional[str] = None) -> dict:
    """The three calls, in order: each later brief is read from a run in which the
    earlier answers are already in force. ``live`` calls the model; otherwise the
    fixture's example answers are used and the file says so."""
    suppliers = [s.id for s in S.network().suppliers]
    entries: list[dict] = []

    def answer(e: dict, parse) -> None:
        if live:
            e["model"], e["raw_answer"] = _call_model(e["prompt"]["system"], e["prompt"]["user"], model_id)
            e["recorded_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        else:
            e["model"], e["recorded_at"] = None, None
            e["raw_answer"] = None
        try:
            e["parsed"] = parse(e["raw_answer"] if live else json.dumps(FIXTURE_ANSWERS[e["id"]]))
            e["rejected"] = None
        except Exception as err:   # noqa: BLE001 — any malformed answer falls back to the default
            e["parsed"], e["rejected"] = None, str(err)
        entries.append(e)

    risk = _entry_for("risk-22", "risk_manager", S.MOMENTS[0], risk_brief(S), RISK_SYSTEM, risk_schema(suppliers))
    answer(risk, lambda raw: parse_risk(raw, suppliers))
    rec = {"entries": entries}
    for week in S.MOMENTS:
        brief = moment_brief(S, scores, rec, week)
        e = _entry_for(f"lead-{week}", "planning_lead", week, brief, LEAD_SYSTEM, menu_schema())
        answer(e, lambda raw, b=brief: parse_lead(raw, _params_cls(), b["current_settings"]))
    return {
        "generated_by": "scsim/scripts/study_control_tower.py --" + ("record-llm" if live else "write-llm-fixture"),
        "fixture": not live,
        "note": ("Recorded answers of a language model." if live else
                 "EXAMPLE, NOT A RECORDED MODEL ANSWER. The answers below were written by hand so the "
                 "pipeline can be built and tested without a provider key. Run --record-llm to replace them."),
        "replication": S.LLM_REPLICATION + 1,
        "entries": entries,
    }


def _params_cls():
    from scsim.policies.coordination.p_x2_coordinated_planning import CoordinatedPlanningParams
    return CoordinatedPlanningParams


def strategies_of(rec: dict, upto: Optional[int] = None) -> dict[int, dict]:
    return {e["week"]: e["parsed"]["settings"] for e in rec["entries"]
            if e["role"] == "planning_lead" and e.get("parsed") and e["parsed"]["settings"]
            and (upto is None or e["week"] < upto)}


def tower_cp(S, scores: dict, rec: dict) -> tuple[dict, Optional[tuple[list, list]]]:
    """The full control tower's settings, and the risk manager's reading of the
    warning when one was recorded and passed its schema."""
    cp = dict(S.ladder(scores)[-1][1])
    risk = next((e for e in rec["entries"] if e["role"] == "risk_manager"), None)
    return cp, (signals_from(risk["parsed"], S) if risk and risk.get("parsed") else None)


def scenario_for(S, world: tuple, scores: dict, rec: dict):
    cp, reading = tower_cp(S, scores, rec)
    sc = S.scenario(world, cp)
    if reading is not None and world[5]:   # the world has a supply warning to read
        pol = dict(sc.policies)
        pol[POLICY_ID] = dict(pol[POLICY_ID], risk_signals=reading[0], exposure_map=reading[1])
        sc = sc.model_copy(update={"policies": pol})
    return sc


def moment_brief(S, scores: dict, rec: dict, week: int) -> dict:
    """The planning lead's brief for ``week``, from the recorded replication of the
    perfect storm with every earlier recorded answer already in force."""
    sc = scenario_for(S, S.WORLDS[0], scores, rec)
    compiled = S.compile_scenario(sc)
    hook = Strategist(compiled, strategies_of(rec, upto=week), moments=(week,))
    t_w = (compiled.warmup or S.resolve_warmup(compiled)).adopted_week
    S.run_replication(compiled, S.LLM_REPLICATION, 0, S.resolve_events(compiled.model, t_w, 0, {}),
                      warmup_week=t_w)
    return hook.briefs[-1][week]


def verify(S, scores: dict, rec: dict) -> list[str]:
    """Every recorded brief and prompt, rebuilt and compared with its hash."""
    suppliers = [s.id for s in S.network().suppliers]
    stale = []
    for e in rec["entries"]:
        if e["role"] == "risk_manager":
            now = _entry_for(e["id"], e["role"], e["week"], risk_brief(S), RISK_SYSTEM, risk_schema(suppliers))
        else:
            now = _entry_for(e["id"], e["role"], e["week"], moment_brief(S, scores, rec, e["week"]),
                             LEAD_SYSTEM, menu_schema())
        if now["hash"] != e["hash"] or e["hash"] != brief_hash(e["brief"], e["prompt"]["system"], e["prompt"]["user"]):
            stale.append(e["id"])
    return stale


# ── the arm ───────────────────────────────────────────────────────────────────

def run_arm(S, world: tuple, scores: dict, rec: dict) -> dict:
    sc = scenario_for(S, world, scores, rec)
    compiled = S.compile_scenario(sc)
    hook = Strategist(compiled, strategies_of(rec), moments=S.MOMENTS)
    res = S.run_scenario(sc, compiled=compiled)
    out = {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in S.KEYS}
    out["net"] = out["revenue"] - (out["cost_of_resilience"] - out["lost_sales_value"])
    out["_tests"] = hook.tests
    return out


def compute(S, d: dict) -> dict:
    """The strategist's arms, beside the study's own control tower in the same worlds."""
    rec = load()
    stale = verify(S, d["scores"], rec)
    if stale:
        raise SystemExit(
            f"✗ {DECISIONS.relative_to(ROOT)}: the brief or the prompt of {', '.join(stale)} is no longer the "
            "one that was answered. Record again (--record-llm), or rewrite the example (--write-llm-fixture).")
    tower_label = d["arms"][-1][0]
    worlds = []
    for key in ("perfect storm", "false alarm"):
        world = next(w for w in S.WORLDS if w[0] == key)
        base = d["runs"][tower_label] if key == "perfect storm" else \
            next(r for r in d["worlds"] if r["world"][0] == key)["runs"]["control tower"]
        worlds.append({"world": world, "tower": base, "strategist": run_arm(S, world, d["scores"], rec)})
    return {"recording": rec, "worlds": worlds}


# ── the page and the data ─────────────────────────────────────────────────────

EXAMPLE = "EXAMPLE, NOT A RECORDED MODEL ANSWER"


def _counts(tests: list[dict], week: int) -> dict:
    rows = [t[week] for t in tests if week in t]
    return {"runs": len(rows), "used": sum(1 for r in rows if r["used"]),
            "worse_so_default_kept": sum(1 for r in rows if r["strategy"] < r["as_planned"]),
            "no_difference": sum(1 for r in rows if r["strategy"] == r["as_planned"])}


def model_name(rec: dict) -> Optional[str]:
    names = sorted({(e.get("model") or {}).get("api_model") or (e.get("model") or {}).get("id") or ""
                    for e in rec["entries"]} - {""})
    return ", ".join(names) or None


def build_data(S, llm: dict) -> dict:
    rec = llm["recording"]
    out = {
        "fixture": bool(rec["fixture"]), "note": rec["note"], "model": model_name(rec),
        "recording": str(DECISIONS.relative_to(ROOT)), "briefed_on_replication": rec["replication"],
        "moments": list(S.MOMENTS), "menu": list(MENU),
        "decisions": [{"id": e["id"], "role": e["role"], "week": e["week"], "hash": e["hash"],
                       "answer": e["parsed"], "rejected_by_schema": e["rejected"]} for e in rec["entries"]],
        "worlds": [],
    }
    for row in llm["worlds"]:
        a, b = row["strategist"], row["tower"]
        side = lambda r: {"fill": S.stat(r["fill_rate"], 3), "key_fill": S.stat(r["cp_key_fill_rate"], 3),   # noqa: E731
                          "lost_sales": S.stat(r["lost_sales_value"], 0), "net_revenue": S.stat(r["net"], 0)}
        out["worlds"].append({
            "key": row["world"][0], "control_tower": side(b), "llm_strategist": side(a),
            "d_fill": S.delta(a["fill_rate"], b["fill_rate"], 3),
            "d_key_fill": S.delta(a["cp_key_fill_rate"], b["cp_key_fill_rate"], 3),
            "d_lost_sales": S.delta(a["lost_sales_value"], b["lost_sales_value"], 0),
            "d_net_revenue": S.delta(a["net"], b["net"], 0),
            "simulator_test": {str(w): _counts(a["_tests"], w) for w in S.MOMENTS},
            # What the test did in the replication the strategist was briefed on
            # (the one whose conversation the story screen shows).
            "briefed_replication_test": {
                str(w): {"used": t["used"], "strategy_score": round(t["strategy"], 0) + 0.0,
                         "plan_in_force_score": round(t["as_planned"], 0) + 0.0}
                for w, t in sorted(a["_tests"][S.LLM_REPLICATION].items())},
        })
    return out


def section(S, llm: dict) -> list[str]:
    rec = llm["recording"]
    fx = bool(rec["fixture"])
    tag = f" ({EXAMPLE})" if fx else ""
    lines = [f"## An LLM as strategist: does judgement add anything?{tag}", ""]
    if fx:
        lines += [f"> **{EXAMPLE}.** No language model has been asked yet. The answers below were written "
                  "by hand so the whole path (brief, menu, schema, simulator test, paired runs) can be built "
                  "and checked without a provider key. The numbers in this section are what THOSE example "
                  "answers produce. They are not a result and must not be quoted as one. A person with a "
                  "key replaces them with `study_control_tower.py --record-llm`.", ""]
    else:
        lines += [f"> Recorded answers of `{model_name(rec)}`, replayed. No run of this script calls a model; "
                  f"it reads `{DECISIONS.relative_to(ROOT)}` and fails when a brief or a prompt has changed "
                  "since it was answered.", ""]
    lines += [
        "Two agents of the roster judge; the others keep their rules (`docs/demo/storyline.md` §5b). The "
        f"**risk manager** reads one news article in week {S.MOMENTS[0]} and says how likely, how long, and "
        "which of our suppliers; its answer becomes the warning the planners act on. The **planning lead** "
        f"sets the strategy in week {S.MOMENTS[0]} and again in week {S.MOMENTS[1]}, choosing from a menu of "
        "existing P-X.2 settings (generated from the policy registry) and never an order quantity. Before a "
        "strategy is used it is played forward against the plan in force, in the firm's own belief copy of "
        "the run; when it scores worse, the rule-based plan stays. Both are briefed on what the firm knows "
        f"in replication {rec['replication']} (the one the conversation shows), and the same answers are "
        f"applied in all {S.REPS} paired replications.", "",
        "| Moment | Agent | Answer | In its own words |", "|---|---|---|---|"]
    for e in rec["entries"]:
        who = "Risk manager" if e["role"] == "risk_manager" else "Planning lead"
        a = e["parsed"]
        if a is None:
            ans, why = f"rejected by the schema ({e['rejected']}); the rule-based default is used", "—"
        elif e["role"] == "risk_manager":
            ans = (f"severity {a['severity']}, {a['likelihood']}, starts in {a['onset_weeks']} weeks, lasts "
                   f"{a['duration_weeks_low']:g}–{a['duration_weeks_high']:g} weeks, reaches "
                   f"{', '.join(a['exposed_suppliers']) or 'none of our suppliers'}")
            why = a["reasoning"]
        else:
            ans = ", ".join(f"`{k}` = {json.dumps(v)}" for k, v in a["settings"].items()) or "keep the plan"
            why = a["reasoning"]
        lines.append(f"| Week {e['week']} | {who} | {ans} | {why} |")
    lines += ["", f"| World | Arm | Fill | K's fill | Lost sales (€) | Net revenue (€) |", "|---|---|---|---|---|---|"]
    for row in llm["worlds"]:
        for label, r in (("control tower (rules)", row["tower"]), ("+ LLM strategist", row["strategist"])):
            lines.append(f"| {row['world'][0]} | {label} | {S.fmt(r['fill_rate'], 3)} | "
                         f"{S.fmt(r['cp_key_fill_rate'], 3)} | {S.fmt(r['lost_sales_value'], 0)} | "
                         f"{S.fmt(r['net'], 0)} |")
    lines += ["", "| World | Δ fill | Δ K's fill | Δ lost sales (€) | Δ net revenue (€) | "
              + " | ".join(f"Week {w}: used / worse, default kept / no difference" for w in S.MOMENTS) + " |",
              "|---|---|---|---|---|" + "---|" * len(S.MOMENTS)]
    for row in llm["worlds"]:
        a, b = row["strategist"], row["tower"]
        cells = []
        for w in S.MOMENTS:
            c = _counts(a["_tests"], w)
            cells.append(f"{c['used']} / {c['worse_so_default_kept']} / {c['no_difference']} of {S.REPS}"
                         if c["runs"] else "no strategy to test")
        lines.append(f"| {row['world'][0]} | {S.diff(a['fill_rate'], b['fill_rate'], 3)} | "
                     f"{S.diff(a['cp_key_fill_rate'], b['cp_key_fill_rate'], 3)} | "
                     f"{S.diff(a['lost_sales_value'], b['lost_sales_value'], 0)} | "
                     f"{S.diff(a['net'], b['net'], 0)} | " + " | ".join(cells) + " |")
    lines += ["", "Δ is the paired difference, strategist minus control tower; `*` when its interval excludes "
              "zero. The last columns count, per replication, what the simulator's test did with the strategy.", "",
              "**What the planning lead may choose** (names from this script; types and ranges from the "
              "registry export): " + ", ".join(f"`{k}`" for k in MENU) + ".", "",
              "**What it may not, and why:**", ""]
    lines += [f"- {what}: {why}." for what, why in NOT_ON_THE_MENU]
    lines += ["", "**Limits of this arm.** A signalled outage is planned for as total, so the risk manager's "
              "severity is shown and not used. Its likelihood takes the three levels a P-X.2 signal has, and "
              "its range enters as the midpoint. One answer per moment is applied to every replication, so "
              "the arm measures one strategy, not the model's spread of answers.", ""]
    return lines
