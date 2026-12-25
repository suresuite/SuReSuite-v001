# sim-worker

The program that calculates simulation runs on the server. It waits for a run in a queue,
calculates it with the engine in [`../scsim`](../scsim/README.md), and writes the result to
the database.

## What happens to a run

1. The function `supabase/functions/sim-command` writes the run to the queue: the Redis
   stream `sim.cmd.<project id>`. If the worker is stopped, the function starts it.
2. The worker takes the run. It reads the frozen data (`dataset_versions`) and the frozen
   policies (`policy_versions`) that belong to it. It does not read the live tables of the
   project. A run without frozen data is refused.
3. `run_from_snapshots` in `sim_worker/local.py` calculates it. The browser engine and the
   Python library call the same function, so all three give the same numbers.
4. The worker writes the result: the totals to `simulation_runs`, one row per replication to
   `run_replications`, and the weekly numbers as one file to the storage bucket
   `run-results`. A run with the full record also fills `run_item_series` and
   `run_decision_traces`.

If something goes wrong, the run gets the status `failed` and the reason. It is never
calculated in another way instead.

One project's runs are calculated one after the other. [Data lifecycle](../docs/data/lifecycle.md)
describes where each kind of data is kept.

## Settings

| Variable | Needed | What it is |
|---|---|---|
| `UPSTASH_REDIS_URL` | yes | The native address of the queue. It begins with `rediss://` and ends with `:6379`. The `https://` address belongs to the server functions and is refused here. |
| `SUPABASE_URL` | yes | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | The service role key. It bypasses all access rules, so keep it out of the repository. |
| `SCSIM_ENGINE` | yes | Set it to `1`. Without it the worker starts with the retired engine and refuses every run. |
| `IDLE_SHUTDOWN_SECONDS` | no | The worker ends after this time without a run. `900` on the server, `0` (never) if it is not set. |
| `IDLE_TTL_SECONDS` | no | How long a project's network stays in memory. `600` if it is not set. |
| `LOG_LEVEL` | no | `INFO` if it is not set. |

## Run it on your computer

You need Python 3.11 or later; the server uses 3.12.

```bash
cd sim-worker
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt -e ../scsim
cp .env.example .env
```

Fill in the three values in `.env`, then start the worker:

```bash
python -m sim_worker
```

You should see `engine mode: scsim`, the version and the build.

**With the values of the live system, your worker takes part in the live system.** It takes
runs of real users from the queue and writes their results. Use a Redis and a Supabase
project of your own.

The tests need neither:

```bash
pip install pytest openpyxl
python -m pytest tests -q
```

## Deploy

A push to `main` that changes `sim-worker/` or `scsim/` deploys the worker, with
[`deploy-sim-worker.yml`](../.github/workflows/deploy-sim-worker.yml). The workflow needs two
entries in **GitHub › Settings › Secrets and variables › Actions**:

| Kind | Name | Value |
|---|---|---|
| Secret | `FLY_API_TOKEN` | the output of `fly tokens create deploy -a <name of the app>` |
| Variable | `FLY_APP_NAME` | the name of the Fly app, the same as `app` in `fly.toml` |

The three secrets of the worker itself are set once on the Fly app. The workflow only checks
that they exist, and stops if one is missing. To set them, copy `scripts/deploy.env.example`
to `scripts/deploy.env` and fill it in. `scripts/preflight_check.sh` tests the values, and
`scripts/setup_secrets.sh` saves them on the Fly app, on GitHub and for the server functions.

At the end the workflow looks for `engine mode: scsim` in the log and fails if it does not
appear. In the application, a finished run names its engine and build above the results.

To deploy by hand, start from the root of the repository, because the image needs both
folders:

```bash
flyctl deploy . --config sim-worker/fly.toml --dockerfile sim-worker/Dockerfile
```

## The worker stops when it is idle

An idle worker costs money twice: for the machine, and for asking the queue again and again.
Two loops ask every 30 seconds. That is about 173,000 requests a month with one project, and
86,000 more for each further project. So the worker ends itself after 15 minutes without a
run, and the next run starts it again. This needs two things:

- **The worker may stop.** `fly.toml` sets `IDLE_SHUTDOWN_SECONDS = "900"` and the restart
  policy `on-failure`. A run that is still being calculated never counts as idle.
- **The function can start it.** `sim-command` needs the secrets `FLY_API_TOKEN` and
  `FLY_APP_NAME`. `scripts/setup_secrets.sh` and the workflow `supabase-functions.yml` set
  them. Without them a stopped worker stays stopped, and runs stay `queued`.

The first run after a pause waits until the machine has started. To keep the worker running
all the time, set `IDLE_SHUTDOWN_SECONDS = "0"` and the restart policy `always`.

The memory of 1,024 MB in `fly.toml` is meant for larger projects. If it is too small, a run
is killed and fails.
