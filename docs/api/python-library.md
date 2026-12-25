# The Python library `suresuite`: function reference

> **Status:** AUTHORED. For people who write Python and want the exact arguments.
> The guide with worked examples is the page **Python library & notebooks** in the application
> (`/docs/python-library`).

The library reads the data and policies your API key may see, runs the platform's simulation engine on
your own computer, and calls the public API for you.

You need Python 3.11 or newer (the engine files require it) and a key from **Developer API › API keys**.
`read:data`, `read:policies` and `read:runs` are enough to read and to simulate on your computer.

```bash
pip install "suresuite[plots,excel] @ https://<your-app>/python/suresuite-0.1.0-py3-none-any.whl"
export SURESUITE_API_KEY="sk_test_…"
```

```python
import suresuite as ss

api = ss.connect()
ss.install_engine(api)                       # once for each Python installation
project = ss.pick_project(api, "your project id")
pid = project["id"]
data = ss.dataset(api, pid)                  # the newest version of the data
policy = ss.policy(api, pid)                 # the newest version of the policies

settings = dict(replications=30, project_model=project["supply_chain_model"])
normal = ss.simulate(data, policy, **settings)
stop = ss.simulate(data, policy, disruptions=[ss.outage("S-BOARD", start_day=112, duration_days=28)], **settings)
ss.assert_disruption_applied(stop["replications"])
print(ss.kpi_table(stop["run"]).to_string())
print(ss.paired_compare(normal["replications"], stop["replications"], ["fill_rate", "lost_sales_value"]).to_string())
```

## Connect

| Function | What it does |
|---|---|
| `ss.connect(api_key=None, base_url=None, demo_data=None)` | Opens the connection. Without `api_key` it reads `SURESUITE_API_KEY`, without `base_url` it reads `SURESUITE_BASE_URL` and then takes `ss.DEFAULT_BASE_URL`. Without any key it raises `ValueError`, unless you pass the recorded example of a notebook as `demo_data`. |
| `ss.pick_project(api, project_id="")` | The project with this id, or the newest one the key can see. |

## Read data and policies

| Function | What it does |
|---|---|
| `ss.dataset(api, project_id, version="latest")` | A frozen version of the data. `.tables` holds one pandas table per file, `.id` and `.graph_hash` say which version it is. |
| `ss.policy(api, project_id, version="latest")` | A saved policy version. `.snapshot["defaults"]` holds the settings of the project, `.snapshot["overrides"]` those of single rows. |

## Simulate on your computer

| Function | What it does |
|---|---|
| `ss.install_engine(api, version=None)` | Downloads the engine, compares each file with the SHA-256 the platform publishes, and installs it. `version` is a version such as `"0.6.0"`, or the exact build in a run's `code_version`. |
| `ss.engine_available()` | Whether the engine is installed. |
| `ss.simulate(data, policy, scenario=None, disruptions=None, project_model=None, progress=False, **settings)` | Calculates a run and returns `{"run", "replications", "series", "inputs"}`. |
| `ss.with_tables(data, **tables)` | A copy of the data with some tables replaced, for example `suppliers=…`. |
| `ss.outage(target, start_day=140, duration_days=42, magnitude_pct=100)` | One disruption. `target` is a `supplier_id` of the project or `"plant"`. With `magnitude_pct` below 100 it cuts the capacity by this share. A supplier without a capacity has nothing to cut: it stops completely. |

What to know about `ss.simulate`:

- `settings` are `horizon_days` (364 if you give none), `replications` (10), `seed` (42), `crn`
  (`True`), `warmup_mode` (`"auto"`), `warmup_days` and `recovery_overrides`. They count before the
  scenario. **A name it does not know is ignored without a message.**
- **A scenario from `api.scenarios(pid)` does not say how its warm-up is set.** If it was made from a
  Validated Model, add `warmup_mode="manual"`. Otherwise the warm-up is detected, and results such as the
  average stock differ from the platform.
- `project_model` is the project's `supply_chain_model`. The engine uses it for every product that has no
  fulfillment mode of its own. Without it, such a product is made to order.
- `result["run"]["mapping_warnings"]` lists what the engine changed or skipped. The API does not return
  this list for runs on the platform.
- `result["run"]` also names what the result came from: `dataset_version_id`, `graph_hash`,
  `policy_version_id`, `policy_hash` and `code_version`. Data changed with `ss.with_tables` has no
  `graph_hash`.

## Read results

These work with a run on your computer and with one from the platform, except the last one. The tables are
pandas tables: in a program, print them with `.to_string()`, because a narrow window hides columns otherwise.

| Function | What it does |
|---|---|
| `ss.kpi_table(run, kpis=None)` | The average of every measure with its ± (95%). |
| `ss.replications_frame(replications)` | One line per repeat. |
| `ss.paired_compare(reps_a, reps_b, kpis=None, labels=("A", "B"))` | The difference, repeat by repeat. It says "better" or "worse" only if the 95% range of the difference does not contain zero. |
| `ss.assert_disruption_applied(replications)` | Raises `AssertionError` if the engine skipped every event. |
| `ss.effective_window(event, run)` | The first week of an event and the week after its last. |
| `ss.capacity_binding(run)` | Which suppliers and products worked at their limit. |
| `ss.plot_kpis({"A": run_a, "B": run_b}, kpis)` | Bars with the ± range. |
| `ss.plot_series({"A": series_a}, column, window=None)` | A weekly value. `window` marks the weeks of a disruption. |
| `ss.kpi_label(key)`, `ss.fmt_kpi(key, value)` | The name and the value as the application shows them. |
| `ss.export_run_workbook(api, run, scenario, path)` | Writes the results to an Excel file. **Only for a run on the platform.** |

## Read from the platform

| Method | What it returns |
|---|---|
| `api.key()` | What the key may do at the moment. |
| `api.projects()`, `api.project(project_id)` | Projects. |
| `api.dataset_versions(project_id)`, `api.policy_versions(project_id)` | The lists of versions. |
| `api.dataset_version(project_id, version="latest", tables=None)`, `api.policy_version(project_id, version="latest")` | One version as the API sends it. |
| `api.policies(project_id)`, `api.policy_defaults(project_id)`, `api.catalog(project_id)` | The policies as they are now, only the settings of the project, and the policies the engine knows. |
| `api.scenarios(project_id)` | Scenarios. |
| `api.run(run_id)`, `api.replications(run_id)`, `api.series(run_id)`, `api.validation(run_id)` | One run, its repeats, its weekly values, and whether it belongs to a Validated Model. |
| `api.engine(version=None)` | The links to the engine's files. |

## Change something on the platform

Reading and `ss.simulate` change nothing. These functions do:

| Function | What it does | Right |
|---|---|---|
| `api.run_and_wait(project_id, scenario_id, policy_version_id, …)` | Starts a run and waits for the result. | `write:runs` |
| `api.dispatch(…)`, `api.wait(run_id)`, `api.cancel(run_id)` | The single steps. | `write:runs` |
| `api.create_scenario(project_id, name, **fields)` | Creates a scenario. | `write:runs` |
| `ss.stress_scenario(api, project_id, base, events, name)` | Creates a copy of a scenario with these events, unless it exists. | `write:runs` |
| `ss.baseline_scenario(api, project_id, scenario_id="")` | The newest scenario without a disruption. Creates one if there is none. | `write:runs` |
| `api.freeze_dataset(project_id, label=None)` | Saves the data as a version. | `write:data` |
| `api.snapshot_policies(project_id, label)` | Saves the policies as a version. | `write:policies` |
| `api.set_policy(project_id, family, **fields)` | Changes settings of the whole project. | `write:policies` |
| `ss.editing_policies(api, project_id)` | A `with` block. At its end the settings of the project are set back, also after an error. They are not set back if the program itself is stopped, and values of single rows are never set back. | `write:policies` |

`run_and_wait` and `dispatch` also take `acknowledge_warnings`, `force_rerun` and `idempotency_key`. For
24 hours, the same call returns the same run, **also after you have uploaded new data and also with
`force_rerun=True`**. To start another one, pass an `idempotency_key` of your own.
