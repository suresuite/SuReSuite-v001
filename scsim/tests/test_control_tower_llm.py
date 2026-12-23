# SCSIM — supply chain simulation library and stress-test framework.
# Copyright (c) 2023-2026 Phu Nguyen. All rights reserved until the open-access
# release; see scsim/NOTICE.md for licensing, funding and citation.
"""The LLM strategist of the control-tower study (docs/demo/storyline.md §5b).

No test here calls a language model. They hold the path around one: the brief
tells only what the firm knows, the menu comes from the registry, an answer
outside the schema is rejected, a strategy is tested before use, a recording
that no longer matches its brief is refused, and an example is never passed off
as a model's answer."""
from __future__ import annotations

import copy
import json
import sys
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import control_tower_llm as L  # noqa: E402
import study_control_tower as S  # noqa: E402
from scsim.core.phases import PhaseId  # noqa: E402
from scsim.policies.coordination.p_x2_coordinated_planning import CoordinatedPlanningParams  # noqa: E402

SCORES = {"S-PRINT": 16_426.5, "M-LABEL": 16_426.5, "S-PLASTIC": 15_866.0, "M-SHELL": 15_866.0,
          "S-SEAL": 15_866.0, "M-SEAL": 15_866.0, "S-MCU": 4_900.0, "M-MCU": 4_900.0}
EMPTY = {"entries": []}


def few(sc, n: int):
    return sc.model_copy(update={"settings": sc.settings.model_copy(update={"model_seeds": n})})


def kpis(res) -> dict:
    return {k: np.array([float(r.get(k, np.nan)) for r in res.kpis]) for k in S.KEYS}


def tower(n: int = 2):
    return few(S.scenario(S.WORLDS[0], dict(S.ladder(SCORES)[-1][1])), n)


def test_the_brief_never_reads_the_realized_future():
    """At both moments: scramble everything the firm cannot know (the drawn demand
    beyond the key customer's confirmed orders, when every event starts and ends,
    this week's true capacity, each supplier's private bias, the rival), and the
    brief is the same, value for value."""
    sc = tower(1)
    compiled = S.compile_scenario(sc)
    pol = next(p for p in compiled.policies if p.id == L.POLICY_ID)
    checked = []

    def probe(ctx) -> None:
        st = ctx.policy_state[L.POLICY_ID]
        if st["in_rehearsal"] or ctx.week not in S.MOMENTS:
            return
        t, p = ctx.week, pol.params
        before = json.dumps(L.lead_brief(ctx, st, p), sort_keys=True)
        saved = (ctx.demand_schedule.copy(), ctx.demand_schedule_rows, list(ctx.events),
                 ctx.cap_factor.copy(), st["competitors"], st["orch"].competitors,
                 [(s.bias, s.noise.copy()) for s in st["suppliers"]])
        ctx._materialize_rows()
        rows = ctx.demand_schedule_rows
        keep_rows = rows.copy()
        rng = np.random.default_rng(11)
        key, hz = st["belief"].key_rows, int(p.confirmation_horizon_weeks)
        rows[~key, t + 1:] = rng.uniform(0, 500, rows[~key, t + 1:].shape)
        rows[key, t + hz + 1:] = rng.uniform(0, 500, rows[key, t + hz + 1:].shape)
        ctx.demand_schedule = np.asarray(ctx.model.row_to_prod @ rows)
        ctx.events = [replace(e, start=e.start + 5, end=e.end + 14) for e in ctx.events]
        ctx.cap_factor[:] = rng.uniform(0, 1, ctx.cap_factor.shape)
        st["competitors"], st["orch"].competitors = [], []
        for s in st["suppliers"]:
            s.bias, s.noise = 0.9, np.full_like(s.noise, 3.0)
        after = json.dumps(L.lead_brief(ctx, st, p), sort_keys=True)
        rows[:] = keep_rows
        (ctx.demand_schedule, ctx.demand_schedule_rows, ctx.events, cap,
         st["competitors"], st["orch"].competitors, sup) = saved
        ctx.cap_factor[:] = cap
        for s, (b, n) in zip(st["suppliers"], sup):
            s.bias, s.noise = b, n
        checked.append((t, before == after))

    plan = compiled.dispatch[PhaseId.PH20]
    i = next(i for i, x in enumerate(plan) if x[0] == 70)
    plan.insert(i, (69, plan[i][1], probe))
    S.run_scenario(sc, compiled=compiled)
    assert checked == [(w, True) for w in S.MOMENTS]


def test_the_risk_brief_holds_the_article_and_the_map_and_nothing_of_the_run():
    b = L.risk_brief(S)
    assert set(b) == {"week", "article", "our_direct_suppliers", "supply_map", "what_each_supplier_delivers"}
    assert "Tavora" in b["article"] and "fictional" in b["article"]
    text = json.dumps(b)
    for truth in (f'"duration": {S.WEEKS}', "rival", "extra_units_per_week", "factor"):
        assert truth not in text
    assert b["week"] == S.MOMENTS[0] == S.SIGNAL[0]["sensed_week"]


def test_the_menu_is_generated_from_the_registry():
    """Names come from this study; every type and range is the registry's, which
    is the policy model's own schema."""
    props = L.menu_schema()["properties"]["settings"]["properties"]
    model = CoordinatedPlanningParams.model_json_schema()["properties"]
    assert set(props) == set(L.MENU)
    for name, spec in props.items():
        for f in ("type", "anyOf", "minimum", "maximum", "enum"):
            assert spec.get(f) == model[name].get(f), (name, f)
    # nothing the strategist must not touch is on it
    banned = {"risk_signals", "exposure_map", "competing_buyers", "nexus_scores", "rehearsal", "prep_budget",
              "prep_ranking", "overtime_factor", "pushout_discount_pct", "pullin_discount_pct",
              "expedite_premium_pct", "confirmation_fee_pct", "reserve_fee_pct", "key_customers"}
    assert not banned & set(L.MENU)
    assert not [k for k in L.MENU if "WORLD" in str(model[k].get("notes", ""))]


def test_a_setting_the_registry_does_not_have_fails_loudly(monkeypatch):
    monkeypatch.setattr(L, "MENU", L.MENU + ("how_cautious",))
    with pytest.raises(KeyError, match="how_cautious"):
        L.menu_schema()


CURRENT = {k: getattr(CoordinatedPlanningParams(), k) for k in L.MENU}


@pytest.mark.parametrize("raw, why", [
    ('{"settings": {"order_quantity": 500}, "reasoning": "x"}', "not on the menu"),
    ('{"settings": {"prep_budget": 5000}, "reasoning": "x"}', "not on the menu"),
    ('{"settings": {"safety_weeks": 99}, "reasoning": "x"}', "less than or equal to 26"),
    ('{"settings": {"overtime": "yes please"}, "reasoning": "x"}', "bool"),
    ('{"settings": {"safety_weeks": 3}}', "settings, reasoning"),
    ('{"settings": {"safety_weeks": 3}, "reasoning": "  "}', "no reasoning"),
    ("I would buy 500 more units.", "no JSON object"),
])
def test_an_answer_outside_the_schema_is_rejected(raw, why):
    with pytest.raises(Exception, match=why):
        L.parse_lead(raw, CoordinatedPlanningParams, CURRENT)


def test_a_fenced_answer_inside_the_schema_is_read():
    raw = 'Here it is:\n```json\n{"settings": {"safety_weeks": 3.0}, "reasoning": "More cover."}\n```'
    assert L.parse_lead(raw, CoordinatedPlanningParams, CURRENT)["settings"] == {"safety_weeks": 3.0}


@pytest.mark.parametrize("patch, why", [
    ({"likelihood": "certain"}, "likelihood"),
    ({"exposed_suppliers": ["Z"]}, "not one of our suppliers"),
    ({"duration_weeks_low": 20, "duration_weeks_high": 10}, "duration range"),
    ({"onset_weeks": 8.5}, "onset_weeks"),
    ({"probability": 0.8}, "unexpected"),
])
def test_a_risk_answer_outside_the_schema_is_rejected(patch, why):
    a = dict(L.FIXTURE_ANSWERS["risk-22"], **patch)
    with pytest.raises(ValueError, match=why):
        L.parse_risk(json.dumps(a), ["S-MCU", "S-MCU2", "S-PCB", "S-SENS", "S-CONN"])


def test_the_judgement_becomes_the_two_inputs_the_engine_already_reads():
    sig, edges = L.signals_from(L.FIXTURE_ANSWERS["risk-22"], S)
    assert sig == [{"target_id": "T2-X", "sensed_week": 22, "status": "verified",
                    "duration_estimate_weeks": 14.0, "onset_delay_weeks": 8}]
    assert edges == [{"upstream_id": "T2-X", "supplier_id": "S-MCU", "confidence": "verified"}]
    # an edge the supply map does not hold is the model's own guess: provisional
    guess = dict(L.FIXTURE_ANSWERS["risk-22"], exposed_suppliers=["S-MCU", "S-PCB"])
    assert L.signals_from(guess, S)[1][1] == {"upstream_id": "T2-X", "supplier_id": "S-PCB", "confidence": "provisional"}


def test_with_no_answer_the_arm_is_the_rule_based_control_tower_exactly():
    """The hook alone changes nothing: same demand, same decisions, same KPIs."""
    sc = tower(2)
    base = kpis(S.run_scenario(sc))
    compiled = S.compile_scenario(sc)
    L.Strategist(compiled, {}, moments=S.MOMENTS)
    again = kpis(S.run_scenario(sc, compiled=compiled))
    for k in S.KEYS:
        assert np.array_equal(base[k], again[k], equal_nan=True), k


def test_a_strategy_that_tests_worse_is_not_used_and_the_run_is_the_default():
    """Switch every lever off in week 22: the firm's own simulator scores it below
    the plan in force, so the default stays and the run does not move."""
    sc = tower(2)
    base = kpis(S.run_scenario(sc))
    bad = {S.MOMENTS[0]: {"overtime": False, "pushout": False, "pullin": False, "expediting": False,
                          "reschedule_open_orders": False, "weekly_budget": 0.0}}
    compiled = S.compile_scenario(sc)
    hook = L.Strategist(compiled, bad)
    out = kpis(S.run_scenario(sc, compiled=compiled))
    assert len(hook.tests) == 2
    for t in hook.tests:
        r = t[S.MOMENTS[0]]
        assert r["strategy"] < r["as_planned"] and r["used"] is False
    for k in S.KEYS:
        assert np.array_equal(base[k], out[k], equal_nan=True), k


def test_a_strategy_that_tests_better_is_installed_and_changes_the_run():
    sc = tower(1)
    compiled = S.compile_scenario(sc)
    hook = L.Strategist(compiled, {S.MOMENTS[1]: {"max_bid_pct": 45.0}})
    out = kpis(S.run_scenario(sc, compiled=compiled))
    r = hook.tests[0][S.MOMENTS[1]]
    assert r["used"] == (r["strategy"] > r["as_planned"])
    if r["used"]:
        assert not np.array_equal(out["cost_of_resilience"], kpis(S.run_scenario(sc))["cost_of_resilience"])
    # and the plugin is handed back as it came, for the next run of this compiled scenario
    assert hook.pol.params is hook.base


def test_the_committed_recording_matches_its_briefs_and_a_changed_one_is_refused():
    rec = L.load()
    assert L.verify(S, SCORES_FROM_FILE(), rec) == []
    moved = copy.deepcopy(rec)
    moved["entries"][1]["brief"]["week"] = 23
    assert "lead-22" in L.verify(S, SCORES_FROM_FILE(), moved)
    prompt = copy.deepcopy(rec)
    prompt["entries"][0]["hash"] = "0" * 64
    assert L.verify(S, SCORES_FROM_FILE(), prompt) == ["risk-22"]


def SCORES_FROM_FILE() -> dict:
    """The study's own nexus scores, as the committed data file holds the briefs' ranking."""
    rec = L.load()
    lead = next(e for e in rec["entries"] if e["role"] == "planning_lead")
    return _SCORES.setdefault("v", S.nexus_ranking()[0]) if lead else {}


_SCORES: dict = {}


def test_an_example_is_never_passed_off_as_a_models_answer():
    """While the recording is a fixture: it says so, names no model, and the page
    and the data file both carry the label wherever the arm appears."""
    rec = L.load()
    data = json.loads(S.DATA.read_text())["llm_strategist"]
    page = S.PAGE.read_text()
    assert data["fixture"] == rec["fixture"]
    if rec["fixture"]:
        assert all(e["model"] is None and e["raw_answer"] is None and e["recorded_at"] is None
                   for e in rec["entries"])
        assert L.EXAMPLE in rec["note"] and L.EXAMPLE in data["note"] and data["model"] is None
        assert f"## An LLM as strategist: does judgement add anything? ({L.EXAMPLE})" in page
        assert "They are not a result and must not be quoted as one" in page
        for e in rec["entries"]:
            assert e["parsed"]["reasoning"].startswith("Example.")
    else:
        assert all(e["model"] and e["raw_answer"] and e["recorded_at"] for e in rec["entries"])
        assert L.EXAMPLE not in page and data["model"]
