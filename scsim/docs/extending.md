# Extending the engine

To add a policy you write one Python file, register it, regenerate three files, and add a test.
This page has the steps, and the checks that every change to the engine must pass.

## Which kind of change is it?

| Tier | Change | What it needs | Version |
|---|---|---|---|
| 1 | A new policy that uses the existing phases | the steps below | an amendment to the current entry of the change record |
| 2 | A new field, or a correction | a default that changes nothing for old scenarios, or a new version that says what changed | patch, if results can change |
| 3 | A new phase, or a changed contract between phases | a decision record in `docs/adr/`, a new frozen pipeline schema | minor or major |

Every result carries `engine_version`. Results of different versions must be marked wherever they
are shown side by side.

## Add a policy

1. **Choose the phases** from the [pipeline contract](reference/pipeline.md). If the existing
   phases and values are enough, it is Tier 1.
2. **Describe the settings** in a subclass of `PolicyParams`. Give every field a unit, a scope
   and a note in `json_schema_extra`: the forms of the application and the reference pages use
   them. An unknown setting is an error, so a typing mistake cannot stay unnoticed.
3. **Write the policy** as a subclass of `PolicyPlugin`, decorated with `@register_plugin`.

    | Part | Purpose |
    |---|---|
    | `id`, `catalog_ref`, `stage`, `strategy_class`, `constraint_targeted`, `requires_predeployment`, `status`, `summary` | what the catalog shows |
    | `data_requirements` | the columns the policy needs, and what happens if they are blank |
    | `hooks` | the phases, the values it reads and writes, its priority |
    | `configure_model` | optional: prepare the network once, before the first replication |
    | `setup` | optional: prepare one replication |
    | `on_phase` | what the policy does |
    | `cost_contribution` | optional: costs that arise every week |
    | `kpi_contribution` | optional: measures of its own |
    | `feasibility` | optional: refuse or warn before a run |
    | `rationale_codes`, `decide()` | optional: say in the decision record why it acted |

4. **Import the file** in `_ensure_loaded` in `scsim/policies/registry.py`.
5. **Write a test** that shows the effect you claim. `tests/test_policies.py` has examples, such
   as "express transport cannot create goods that were never shipped".
6. **Connect it to the application**, if planners should use it: map its settings in
   `scsim/io/project_map.py` and in `supabase/functions/_shared/engineBridge.json`.

A planned policy uses `register_planned(…)` instead. It appears in the catalog with its settings,
and a scenario that switches it on stops with `PolicyNotImplementedError`. It is never ignored
silently.

## Rules a policy must follow

* Declare everything you read and write. The engine checks it when it loads and, in a debug run,
  while it runs.
* If another hook writes the same value in the same phase, choose a different priority and
  explain in `resolution` how the two combine. `p_p3_safety_stock.py` and
  `p_s1_backup_supplier.py` are good examples.
* Draw random numbers only from `ctx.rng(self.id)`.
* Keep the state of a replication in `ctx.policy_state[self.id]`, never on `self`: all
  replications share the same object.
* Book costs with `ctx.cost.add(part, amount)` when something happens, and with
  `cost_contribution` when they arise every week.

## Checks before you commit

Run these in `scsim/`:

```bash
python -m pytest tests -q
python scripts/gen_docs.py
python scripts/gen_frontend_registry.py
python scripts/engine_changelog.py generate
python scripts/engine_changelog.py check --base auto
```

Then in the root of the repository:

```bash
node scripts/check_registry_bridge.mjs
bash scripts/build_engine_wheels.sh
python notebooks/tools/record_demo.py
```

And in `sim-worker/`:

```bash
python -m pytest tests -q
python ../scsim/scripts/release_report.py
python ../scsim/scripts/study_demand_driven_planning.py
python ../scsim/scripts/study_mas_coordination.py
python ../scsim/scripts/study_control_tower.py
```

The scripts rewrite the files that depend on the engine; commit them with your change. CI runs
the same commands with `--check` and fails if a file is out of date.

## Write the change record

`scsim/CHANGELOG.yaml` is the only place that says what a version changed. The page
[Engine changelog](changelog.md) and the page "Engine versions & changes" in the manual come from
it. Its header explains every field. The most important rules:

* **You changed anything under `scsim/scsim/` but kept the version:** add an amendment to the
  current entry, with date, `commit: null`, tier and summary.
* **A frozen result changed** (`tests/test_golden_digests.py` or the one in `sim-worker` fails):
  raise `ENGINE_VERSION`, and list exactly the changed results in `goldens_moved`. To freeze the
  new ones, run the test with `SCSIM_WRITE_GOLDEN=1`, in `sim-worker` with
  `SIMWORKER_WRITE_GOLDEN=1`.
* **The contract between the phases changed:** Tier 3 with a decision record.
* **Never change an entry that is already on `main`.** Add to it.

## Add a field

Add it to the Pydantic model with a default that changes nothing for existing scenarios. The
frozen results must stay identical. `Lane` is a good example: its lead time, capacity and cost
are neutral until somebody sets them.

## Add a phase

Add a `PhaseSpec` to `PIPELINE` and say which values it owns. Then freeze the pipeline schema
again (`scsim/pipeline_schema.json`), write the decision record, and raise the minor or major
version. A test compares the schema, so this step cannot be forgotten.
