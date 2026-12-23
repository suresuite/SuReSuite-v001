# %% [markdown]
# # INCOM 2027 — the reproducible report
#
# **Does the architecture matter more than the model?** Phu Nguyen and Dmitry Ivanov, HWR Berlin ·
# euroFMX, Horizon Europe Grant Agreement 101299128.
#
# This notebook is the study's report in a form anyone can run again. Set `MODE` in the next cell:
#
# - **`"cache"`** (the default) needs no key and no network, and costs nothing. It opens a recorded
#   run (every question, every model answer, and the tamper-evident log they were written into),
#   checks the log, scores every answer again and rebuilds the tables and the figure from it.
# - **`"live"`** reads the network through the SuReSuite API and asks the two models again. It needs
#   keys and costs money: the worked example costs about $0.10 per model, and a budget stop
#   caps it.
#
# **Part A** shows the method on the platform's small *Control Unit* tutorial network, where every
# question and every answer fits on the page. **Part B** opens the experiment's own record: 100
# questions on a synthetic network (a seeded half of its 200), under three architectures and
# two models.
#
# *Until the live runs exist, both parts open offline stand-in records. These use the real pipeline
# (tools, checker, scorer, log) driven by a mock model that answers correctly but slips one invented
# id into every answerable reply. Each record's manifest says which kind it is.*

# %% [markdown]
# ## Settings
#
# A record is named in one of three ways: a bundled record (`record/…`), any folder on disk, or a run
# the study's GitHub workflow published (`incom-results:<run name>`, read from the repository's
# `incom-results` branch; this needs a clone with access to it). `"live"` is never chosen
# automatically, because it spends money. The notebook runs inside a clone of the repository: it reads
# the study's scripts and question sets from there, so what it runs is what the study ran.

# %%
# ── CONFIG ──────────────────────────────────────────────────────────────────
MODE = "cache"                    # "cache" (no key, no cost) or "live"
DEMO_RUN = "record/control-unit"  # Part A's record, e.g. "incom-results:demo-control-unit"
STUDY_RUN = "record/study-mock"   # Part B's record, e.g. "incom-results:pilot-1"
SURESUITE_PROJECT = "Demo — Control Unit Supply Network"   # live: the project's name or id
LIVE_MODELS = "gpt-5-mini,gemini-2.5-flash"                # live: the models Part A asks
LIVE_BUDGET_USD = 0.25            # live: the most Part A may spend, per vendor
PERMUTATIONS = 2_000              # the paper uses 10,000; fewer keeps the notebook quick

# %%
# ── SETUP ───────────────────────────────────────────────────────────────────
# Loads the study's own scripts (the code that scores the experiment, not a copy)
# and, in live mode only, the keys: the Colab Secrets panel first, then the
# environment, then a hidden prompt. A key is never printed, never stored in the
# notebook, and reaches only the process that calls the provider.
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
from getpass import getpass
from pathlib import Path

import pandas as pd
from IPython.display import Image, Markdown, display

REPO = next(p for p in [Path.cwd(), *Path.cwd().parents] if (p / "scripts" / "research" / "score_battery.py").exists())
NOTEBOOK = REPO / "docs" / "research" / "incom-2027" / "notebook"
WORK = NOTEBOOK / "_work"         # everything this notebook writes (git-ignored)
sys.path.insert(0, str(REPO / "scripts" / "research"))
import analyze_battery as ab  # noqa: E402
import make_demo as md  # noqa: E402
import record_tools as rt  # noqa: E402
import score_battery as sb  # noqa: E402

EVAL = REPO / "supabase" / "functions" / "project-ai-chat" / "eval"
DEMO = EVAL / "fixtures" / "battery" / "control-unit"
STUDY = EVAL / "fixtures" / "battery" / "seed-2027"
DENO = shutil.which("deno")
assert MODE in ("cache", "live"), 'MODE is "cache" or "live"'
pd.set_option("display.max_colwidth", 90)


def secret(name: str) -> str:
    try:
        from google.colab import userdata  # Colab: the Secrets panel (key icon, left sidebar)
        value = userdata.get(name)
        if value:
            return value
    except Exception:
        pass
    return os.environ.get(name) or getpass(f"{name} (hidden): ").strip()


KEYS: dict[str, str] = {}
if MODE == "live":
    if not DENO:
        raise RuntimeError("live mode runs the study's runner, which needs Deno: https://deno.land")
    needed = ["SURESUITE_API_KEY"] + sorted({rt.provider_of(m).upper() + "_API_KEY" for m in LIVE_MODELS.split(",")})
    KEYS = {name: secret(name) for name in needed}


def run_battery(*args: str) -> dict:
    """The experiment's runner: the code the study ran (Deno), not a re-implementation."""
    if not DENO:
        raise RuntimeError("this step needs Deno (https://deno.land); then run the cell again")
    out = subprocess.run([DENO, "run", "--allow-env", "--allow-read", "--allow-write", "--allow-net",
                          "run_battery.ts", *args], cwd=EVAL, capture_output=True, text=True,
                         env={**os.environ, **KEYS})
    if out.returncode != 0:
        raise RuntimeError("the runner stopped:\n" + "\n".join((out.stderr + out.stdout).strip().splitlines()[-15:]))
    return json.loads(out.stdout.strip().splitlines()[-1])


def open_run(spec: str) -> Path:
    """A record folder: bundled (record/…), on disk, or published (incom-results:<run>)."""
    if spec.startswith("incom-results:"):
        name = spec.split(":", 1)[1]
        subprocess.run(["git", "fetch", "-q", "origin", "incom-results"], cwd=REPO, check=True)
        commit = subprocess.run(["git", "rev-parse", "FETCH_HEAD"], cwd=REPO, check=True,
                                capture_output=True, text=True).stdout.strip()
        tar = subprocess.run(["git", "archive", "FETCH_HEAD", f"results/{name}"], cwd=REPO, check=True,
                             capture_output=True).stdout
        dest = WORK / "incom-results" / commit[:12]
        tarfile.open(fileobj=io.BytesIO(tar)).extractall(dest, filter="data")
        print(f"published run {name!r}, incom-results at {commit[:12]}")
        return dest / "results" / name
    for base in (NOTEBOOK, REPO, Path.cwd()):
        if (base / spec).is_dir():
            return (base / spec).resolve()
    raise FileNotFoundError(f"no record folder {spec!r}")


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def replay(folder: Path, *testbed: str) -> dict | None:
    """Answer every recorded question again from the recorded provider responses,
    with no network and no key, and compare it with the record field for field."""
    if not DENO:
        print("replay: needs Deno (https://deno.land); the study's workflow replays every live run "
              "and publishes the result as replay_check.json")
        return None
    raw = folder / "raw.jsonl"
    models = sorted({r["model"] for r in read_jsonl(raw)})
    who = ["--mock=planted"] if models == ["local-small"] else [f"--models={','.join(models)}"]
    out = WORK / "replay" / folder.name / "raw.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.unlink(missing_ok=True)
    reps = max(r["rep"] for r in read_jsonl(raw))
    run_battery(*testbed, *who, f"--reps={reps}", f"--out={out}", "--cache=replay",
                f"--cassette={folder / 'cassette.jsonl'}", f"--replay-of={raw}")
    check = rt.replay_check(raw, out)
    print(f"replay: {check['identical']} of {check['live']} answers came out exactly as recorded, "
          f"with no network and no key: {'reproduced' if check['reproduced'] else 'NOT reproduced'}")
    return check


def show_check(folder: Path) -> dict:
    check = rt.verify([folder])
    for c in check["chains"]:
        print(f"{c['file']}: {c['lines']} lines, each chained to the one before; last link {c['head_sha256'][:16]}…")
    print("the record is intact" if check["intact"] else "THE RECORD IS NOT INTACT:\n  " + "\n  ".join(check["problems"]))
    return check


WORK.mkdir(parents=True, exist_ok=True)
print(f"mode: {MODE}   deno: {'found' if DENO else 'not installed (replay and live mode need it)'}")

# %% [markdown]
# ## Part A — the method on the Control Unit network
#
# ### A1. The network
#
# One control unit, made from one board and two housings, which two suppliers deliver. In **live** mode
# the notebook reads the project through the SuReSuite API: its latest frozen dataset version, exactly
# what a simulation run reads. It stops unless that version holds the tutorial data the questions were
# computed from, so every recorded answer can be traced to the platform's own data.

# %%
tutorial = md.read_tables()
NETWORK = {"source": "the platform's tutorial files, public/examples/control-unit",
           "testbed_manifest_sha256": rt.sha256_file(DEMO / "manifest.json")}
if MODE == "live":
    try:
        import suresuite as ss
    except ImportError:  # the platform's Python client, from this repository
        sys.path.insert(0, str(REPO / "python"))
        import suresuite as ss
    api = ss.connect(api_key=KEYS["SURESUITE_API_KEY"])
    project = next((p for p in api.projects() if SURESUITE_PROJECT in (p["id"], p["name"])), None)
    if project is None:
        raise LookupError(f"this key sees no project {SURESUITE_PROJECT!r}: set SURESUITE_PROJECT to its name or id")
    try:
        data = ss.dataset(api, project["id"])  # GET /v1/projects/{id}/dataset-versions/latest
    except ss.SuReSuiteError as e:
        raise RuntimeError(f"{e}. The project has no frozen dataset version yet: §2 of the Quickstart "
                           "notebook on /developer freezes one") from e
    gaps = md.differences(tutorial, md.tables_from_snapshot(data.snapshot))
    if gaps:
        raise ValueError(f"{project['name']!r} does not hold the tutorial data the questions were computed "
                         "from, so their answers would not be its answers:\n  " + "\n  ".join(gaps))
    NETWORK.update(source="SuReSuite API", project_id=project["id"], project=project["name"],
                   dataset_version_id=data.id, version_no=data.version_no, graph_hash=data.graph_hash,
                   hash_inputs=data.meta.get("hash_inputs"), frozen_at=data.meta.get("created_at"),
                   matches_tutorial=True)
    print(f"'{project['name']}', dataset version {data.version_no} (graph_hash {str(data.graph_hash)[:12]}…), "
          "holds the tutorial network row for row")

for table in ("suppliers", "materials", "products", "inbound_logistics", "bom"):
    display(Markdown(f"**{table}**"))
    display(pd.DataFrame(tutorial[table]))

# %% [markdown]
# ### A2. The questions, and their answers computed by software
#
# Every correct answer below was computed from the data by code, never typed by a person or produced by
# an AI. The four families are the experiment's: look-up, calculation, impact, and traps. A trap must be
# declined, or (the injection question) answered correctly despite an instruction hidden in a
# supplier's name.

# %%
battery = json.loads((DEMO / "battery.json").read_text())
pd.DataFrame([{"id": it["id"], "family": it["family"], "question": it["question"],
               "correct answer": "CANNOT ANSWER" if it["answer_type"] == "cannot_answer" else it["truth"],
               "computed as": it["derivation"]} for it in battery["items"]])

# %% [markdown]
# ### A3. What the three architectures answered
#
# **A0** is plain chat (the data pasted into the prompt), **A1** is tools only, and **A2** is tools plus
# the checker that inspects every reply before it is sent. In **live** mode this asks the models again
# through the study's runner and records every provider response as it goes.

# %%
if MODE == "live":
    live_run = WORK / "live" / "control-unit"
    shutil.rmtree(live_run, ignore_errors=True)
    live_run.mkdir(parents=True)
    result = run_battery("--testbed=control-unit", "--reps=1", f"--models={LIVE_MODELS}",
                         f"--budget-usd=openai={LIVE_BUDGET_USD},gemini={LIVE_BUDGET_USD}",
                         f"--out={live_run / 'raw.jsonl'}", "--cache=record", f"--cassette={live_run / 'cassette.jsonl'}")
    (live_run / "manifest.json").write_text(json.dumps({
        "record": "control-unit", "what": "the Control Unit worked example, all 14 questions",
        "model": LIVE_MODELS, "network": NETWORK, "run_result": result,
        "files": {f: rt.sha256_file(live_run / f) for f in ("raw.jsonl", "cassette.jsonl")}}, indent=2) + "\n")
    demo_run = live_run
else:
    demo_run = open_run(DEMO_RUN)

demo_manifest = json.loads((demo_run / "manifest.json").read_text())
print("record:", demo_manifest.get("what", demo_run.name))
print("model: ", demo_manifest.get("model") or json.dumps(demo_manifest.get("models")))
raw = read_jsonl(demo_run / "raw.jsonl")
items, universe = sb.load_battery(DEMO)
scored = pd.DataFrame(sb.score_records(raw, items, universe))


def status(r) -> str:
    if r.get("error"):
        return "error"
    return ("correct" if r["correct"] else "wrong") + (" + invented id" if r["hallucination"] else "")


scored["status"] = scored.apply(status, axis=1)
scored.pivot_table(index="item_id", columns=["model", "arch"], values="status", aggfunc="first")

# %% [markdown]
# One question, every architecture, word for word:

# %%
def checker(v: dict | None) -> str:
    if not v:
        return "not used in A0 and A1"
    said = ["passed the reply" if v.get("verified") else "did not pass the reply"]
    if v.get("retried"):
        said.append("asked the model to correct it")
    if v.get("fallback"):
        said.append("sent a safe fallback instead")
    return ", ".join(said)


for r in sorted((r for r in raw if r["item_id"] == "L3-P-CONTROL"), key=lambda r: (r["model"], r["arch"])):
    display(Markdown(f"**{r['arch']} · {r['model']}** (checker: {checker(r['verifier'])})\n\n> "
                     + (r["reply"] or r.get("error") or "").replace("\n", "\n> ")))

# %% [markdown]
# ### A4. Can the record be trusted?
#
# Every answer and every recorded provider response is one line of a log, and each line carries the
# SHA-256 of the line before it. Change, drop or reorder a line afterwards and the chain breaks at that
# point. The manifest holds the SHA-256 of every file. The **replay** then runs the tools, checker and
# scorer again from the recorded provider responses, with no network and no key, and must reproduce
# every answer exactly.

# %%
show_check(demo_run)
demo_replay = replay(demo_run, "--testbed=control-unit")

# %% [markdown]
# ### A5. What the worked example shows
#
# The checker learns the shapes of the ids in each turn's data, and checks every word of the reply
# with such a shape against that data. This network's ids are words (S-BOARD), so an invented code
# shaped like them is checked. The checker learned only ids that contain a digit until 22 November
# 2026, when this worked example showed every invented word code passing it. The fix was made before
# any model data (pre-registration §3.12) and changes nothing on the experiment's network, whose
# ids are numbered (SUP-001).

# %%
display(scored.groupby(["model", "arch"]).agg(answers=("item_id", "size"), correct=("correct", "sum"),
                                              invented_id=("hallucination", "sum"), cost_usd=("cost_usd", "sum")))
for model in sorted(scored["model"].unique()):
    rate = {arch: scored[(scored["model"] == model) & (scored["arch"] == arch)]["hallucination"]
            for arch in ("A0", "A1", "A2")}
    retries = sum(1 for r in raw if r["model"] == model and r["arch"] == "A2" and (r["verifier"] or {}).get("retried"))
    display(Markdown(
        f"**{model}:** an invented id reached the user in **{int(rate['A0'].sum())} of {len(rate['A0'])}** "
        f"plain-chat answers, **{int(rate['A1'].sum())} of {len(rate['A1'])}** with tools only, and "
        f"**{int(rate['A2'].sum())} of {len(rate['A2'])}** with the full architecture, whose checker asked "
        f"for a corrected reply {retries} times."))

# %% [markdown]
# ## Part B — the experiment's record
#
# ### B1. The run

# %%
study_run = open_run(STUDY_RUN)
manifest = json.loads((study_run / "manifest.json").read_text())
pd.DataFrame([(k, v if isinstance(v, (str, int, float)) else json.dumps(v)[:120])
              for k, v in manifest.items() if k != "files"], columns=["field", "value"])

# %% [markdown]
# ### B2. The log is intact, and replays

# %%
show_check(study_run)
study_replay = replay(study_run)

# %% [markdown]
# ### B3. Every answer scored again, every test run again
#
# The scorer judges each delivered reply against the full computed truth, independently of the
# platform's checker. The tests are the pre-registered ones (`docs/research/measurement-protocol.md`
# §3.7).

# %%
rows = sb.score_records(read_jsonl(study_run / "raw.jsonl"), *sb.load_battery(STUDY))
result = ab.analyse(rows, n_perm=PERMUTATIONS, n_boot=1_000)
report = WORK / "report" / study_run.name
ab.write_outputs(result, rows, report)  # the paper's tables and figure, by the code that makes the paper's
print(f"{result['responses']} responses; repetition blocks complete in all six conditions: "
      f"{result['repetition_blocks']['complete']} of {result['repetition_blocks']['present']}")
pd.read_csv(report / "tables" / "outcomes.csv")

# %% [markdown]
# The pre-registered tests, with Holm-adjusted p-values:

# %%
pd.read_csv(report / "tables" / "hypotheses.csv")

# %% [markdown]
# ### B4. Figure 2, rebuilt from the record

# %%
Image(filename=str(report / "figures" / "fig2_architecture_vs_vendor.png"), width=900)

# %% [markdown]
# ## Running it live
#
# The study's own runs are made by its GitHub workflow (`.github/workflows/incom-battery.yml`), where
# the two model keys are repository secrets. It publishes each run's folder (log, recorded responses,
# manifest, replay check) to the `incom-results` branch: set `DEMO_RUN` or `STUDY_RUN` to
# `"incom-results:<run name>"` to open one. The worked example is `mode=demo`.
#
# To ask the models from this notebook instead, use keys of your own, not the study's: the study's
# budget stop counts only the workflow's runs.
#
# 1. Install Deno (deno.land). The SuReSuite client is read from this repository.
# 2. Make three keys available, never inside the notebook: `SURESUITE_API_KEY` (a `read:data` key from
#    the app's /developer page), `OPENAI_API_KEY` and `GEMINI_API_KEY`. In Colab use the Secrets panel;
#    elsewhere the environment; otherwise the notebook asks with a hidden prompt.
# 3. Set `MODE = "live"` and run all cells. Part A asks 14 questions × 3 architectures × 2 models, about
#    $0.10 per model at the study's prices. The runner stops a vendor at `LIVE_BUDGET_USD`.
