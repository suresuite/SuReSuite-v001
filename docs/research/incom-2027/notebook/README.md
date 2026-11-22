# The INCOM 2027 report notebook

`incom2027_report.ipynb` is the study's report in a form anyone can run again. It opens a
recorded run, proves the record has not been changed, replays every answer from the recorded
provider responses, scores every answer again and rebuilds the paper's Table 2 and Fig. 2,
all with the study's own code. It needs no key and no network unless you ask it to go live.

```bash
pip install -r scripts/research/requirements.txt jupyterlab
jupyter lab docs/research/incom-2027/notebook/incom2027_report.ipynb
```

As committed it runs in **cache** mode in about five seconds. With [Deno](https://deno.land)
installed it also replays both records.

## Three ways to open a record

| `DEMO_RUN` / `STUDY_RUN` | What it opens | Needs | Costs |
|---|---|---|---|
| `record/control-unit`, `record/study-mock` | the bundled stand-in records | a clone of the repository | nothing |
| `incom-results:<run name>` | a run the study's workflow published | a clone with access to the `incom-results` branch | nothing |
| `MODE = "live"` | a new run of the worked example, made by the notebook | Deno and three keys (below) | about $0.10 per model, capped |

The bundled records are **offline stand-ins**. They come from the real pipeline (tools, checker,
scorer, log) driven by a mock model that answers correctly but slips one invented id into every
answerable reply. Each manifest says so in its `model` field. They are replaced by the live
recordings: `mode=demo` for the worked example and `mode=pilot` / `mode=main` for the experiment,
pushed in `.github/incom-battery-request`.

## What a record holds, and how it proves itself

| File | What it is | What it proves |
|---|---|---|
| `raw.jsonl` | every answer: reply, tool calls, checker verdict, tokens, cost, the provider's response id and model version | each line carries the SHA-256 of the line before it, so an edit, a dropped line or a reordering breaks the chain at that point |
| `cassette.jsonl` | every provider response, keyed by the SHA-256 of the request (never a key or a header) | chained the same way; it is what the replay answers from |
| `manifest.json` | the SHA-256 of every published file, the commit, the workflow run, the study settings and the models; in live mode also the SuReSuite project, dataset version and `graph_hash` | that the files are the ones the run wrote, and where the data came from |
| `replay_check.json` | the replay's verdict | that the pipeline, re-run from the cassette with no network and no key, gives every answer exactly as recorded |

A reviewer can also check a record without the notebook. `python3 scripts/research/record_tools.py
verify results/<run>` checks the chains and the manifest. The replay is the runner with
`--cache=replay --cassette=… --replay-of=…`, compared with the record by `record_tools.py replay`;
the workflow's "Replay check" step shows the exact commands.

At publication the records are deposited with a DOI (pre-registration §3.11).

## Running it live

The study's own runs are made by its workflow, where the two model keys are repository
secrets and the budget stop counts every run. To ask the models from the notebook instead,
use keys of your own: `SURESUITE_API_KEY` (a `read:data` key from the app's /developer page),
`OPENAI_API_KEY` and `GEMINI_API_KEY`. The notebook looks in the Colab Secrets panel, then the
environment, then asks with a hidden prompt. It never prints or stores a key.

In live mode the notebook finds the project named in `SURESUITE_PROJECT` (by default
"Demo — Control Unit Supply Network": a project made from the tutorial files under
`public/examples/control-unit`), reads its latest frozen dataset version and stops unless that
version holds the tutorial network in every field the questions are computed from. A recorded
answer can then be traced to a frozen platform dataset by its id and `graph_hash`.

## Files

| File | Role |
|---|---|
| `incom2027_report.py` | the notebook's source, in percent format; edit this one |
| `incom2027_report.ipynb` | built from it, without outputs: `python3 scripts/research/build_notebook.py` (CI runs `--check`) |
| `record/` | the bundled stand-ins, made by `scripts/research/make_notebook_records.py` |
| `_work/` | everything a run of the notebook writes; git-ignored |

`scripts/research/test_notebook.py` executes the whole notebook in cache mode and checks what
it reports. It also checks the comparison of a project with the tutorial data, including that a
changed price, an extra supplier or a missing bill-of-materials row is named.

---

## The SuReSuite API: what the notebook uses, and what an evaluation API could add

*A research note. It proposes nothing for the platform's plan by itself (see "Before it could be built").*

### What the notebook uses today

- **The network comes through the API.** Live mode makes the same calls as the notebooks on
  /developer, through the platform's Python client: `GET /v1/projects`, then
  `GET /v1/projects/{id}/dataset-versions/latest` (`ss.connect`, `ss.dataset`). A `read:data`
  key is enough. The notebook writes nothing to the platform.
- **The answers do not.** The runner calls the platform's chat pipeline (its tools, its checker
  and the checker's retry) in-process, on a frozen copy of the data. That is what makes the
  experiment reproducible: the data cannot change under a run, and the cassette can replay it.

### What an AI-evaluation API could add

The platform already evaluates its AI layer. The AI-agent design (`docs/design/ai-agents.md`
§7.4) runs a deterministic tier on every pull request and a model-scored tier on demand, and its
§19.7 and §22 define the entity-fabrication measure and the pre-send checker this study tests.
What the study adds is how a result is recorded: questions whose answers are computed from the
data, a chained log, a cassette, a replay, a cost meter with a stop, and paired statistics.
Offered through the API, an organisation could measure the assistant on its own network before
relying on it.

| Endpoint (proposed, not built) | What it would do |
|---|---|
| `POST /v1/projects/{id}/ai-evaluations` | generate questions with computed answers from the project's frozen dataset version and run them under the chosen architectures and models, within a budget. The evaluation is bound to the dataset version, the question set's hash, the model ids and the code version, as a simulation run is |
| `GET /v1/ai-evaluations/{id}` | status, spend so far, and the rates per condition |
| `GET /v1/ai-evaluations/{id}/record` | the record (log, cassette, manifest), which `record_tools.py` verifies offline |
| `POST /v1/ai-evaluations/{id}:replay` | every answer re-derived from the cassette, with no provider call, and the replay check |

**Why this shape.** The record is the contract. This notebook would open an evaluation the API
made exactly as it opens one the workflow made; only its live branch would change, calling the
endpoint instead of running the runner locally. It applies the platform's transparency
commitments to AI answers, above all T4 (*reproducible or not published*). And it turns the
release check into evidence a customer can read.

### Before it could be built

1. **Who pays the provider calls?** The organisation's quota, or keys of its own?
2. **Confidential networks.** Data that may not leave the organisation needs the self-hosted
   model rung, which the runner already supports for offline tests.
3. **Questions on real data.** The generator's traps need ids absent from the network and an
   injected copy of one supplier's name. On a company's network that copy must stay inside the
   evaluation and never reach the project.
4. **The checker's id rule.** The worked example shows that the checker treats a word as a
   possible id only when it contains a digit, while `docs/design/ai-agents.md` §22 asks for "the
   syntactic id patterns the project's data exhibits". An invented id on a network with
   word-code ids (S-BOARD) is not caught today, and an evaluation API would report that on every
   such network.
5. **Its place in the plan.** This is AI and experimentation platform work. It needs a row in
   the blueprint's roadmap (`docs/design/next-gen-platform-design.md` §13) and in the AI-agent
   design's §7 before any code is written.
