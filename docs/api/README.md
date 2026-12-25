# Public API (v1)

With the public API a program can read a project, save its data and policies as versions, create
scenarios, start runs and fetch the results.

This file is for people who work on SuReSuite. **To use the API, read the manual in the
application.** It is the only place that lists the addresses, fields, limits and error codes:

| Question | Page in the application |
|---|---|
| How do I get a key and start a run? | `/docs/getting-an-api-key` |
| How do I work in Python, or with a notebook? | `/docs/python-library` |
| Which addresses, fields and errors are there? | `/docs/endpoints-and-schemas` |
| How often may I call, and how do I repeat a request? | `/docs/rate-limits-and-idempotency` |
| How do I find out why a request failed? | `/docs/request-log` |

## Where things are

| Part | Place |
|---|---|
| The gateway: every request goes through it | `supabase/functions/api/index.ts` |
| Starting a run, shared with the application | `supabase/functions/_shared/dispatch.ts` |
| The check of the data before a run | `supabase/functions/_shared/validationGate.ts` |
| The screen for keys, samples and notebooks (`/developer`) | `src/pages/DeveloperApi.tsx` |
| The Python package | `python/suresuite/`, function reference in [`python-library.md`](python-library.md) |
| The notebooks | `notebooks/`, see [`notebooks/README.md`](../../notebooks/README.md) |
| The design and its reasons | `docs/design/public-api-and-access-control.md` |

## When you change the gateway

1. Run `npm run contract:generate`. It reads the gateway and writes its addresses, rights, request
   fields, limits and error codes to `src/components/docs/generated/policy.generated.ts`. It stops
   with an error if it meets a form it cannot read.
2. Give everything that is new a text in `src/components/docs/apiText.tsx`. The test
   `src/components/docs/__tests__/apiText.test.ts` fails until each address, field, code and right has
   one, and also when a text is left over.
3. Run the check below.

## Check it from a terminal

You need `curl`, `jq` and a test key with `read:data`, `read:policies`, `read:runs` and
`write:runs`. The project must have the scenario and the policy version of the tutorial in the manual
(`/docs/your-first-project`).

```bash
export SURESUITE_API_KEY="sk_test_…"
export SURESUITE_BASE_URL="https://<project-ref>.supabase.co/functions/v1/api/v1"
AUTH="Authorization: Bearer $SURESUITE_API_KEY"
api() { curl -s -H "$AUTH" "$SURESUITE_BASE_URL$1"; }

api /key | jq -c '{env, scopes}'
PROJECT=$(api /projects | jq -r '.data[] | select(.name == "Control-unit tutorial") | .id')
SCENARIO=$(api "/projects/$PROJECT/scenarios" | jq -r '.data[] | select(.name == "Board disruption") | .id')
POLICY=$(api "/projects/$PROJECT/policy-versions" | jq -r '.data[] | select(.label == "Validate ×3") | .id')
RUN=$(curl -s -X POST -H "$AUTH" -H "Content-Type: application/json" -H "Idempotency-Key: smoke-$(date +%s)" \
  -d "{\"scenario_id\": \"$SCENARIO\", \"policy_version_id\": \"$POLICY\", \"acknowledge_warnings\": true, \"force_rerun\": true}" \
  "$SURESUITE_BASE_URL/projects/$PROJECT/runs" | jq -r '.run_id')
until api "/runs/$RUN" | jq -e '.status | IN("done", "failed", "cancelled")' >/dev/null; do sleep 3; done
api "/runs/$RUN" | jq -c '{status, fill_rate: .aggregate_kpis.fill_rate, code_version}'
```

The last line shows `"status":"done"` and `"fill_rate":0.9596`.

## Known defects a caller meets

The manual tells the reader what to do about each one. The evidence and the owner are in
`docs/PLAN.md` §4.

| Defect | What a caller sees |
|---|---|
| D267 | `:add-reps` answers `202` and adds nothing. |
| D268 | `GET /runs/{id}` does not return the notes of the engine, so a skipped disruption stays unseen. |
| D269 | An `Idempotency-Key` returns the first run, also when the new request asks for something else. |
| D270 | The policy catalog names a setting differently from the stored policies. A value stored under the catalog's name is accepted and never read. |
| D271 | A scenario read or created here has no `warmup_mode`, `stopping_rule` or `demand_model`, and `warmup_days` is ignored. |
| D272 | `:cancel` answers `cancelled` also for a run that had finished. |

## Notebooks

Six notebooks are built from `notebooks/src/`. `/developer` › **Notebook** hands them out with the ids
of the chosen project filled in. **Open in Colab** downloads the same file and opens the start page of
Colab. It must not link Colab to this repository, because the repository is private.

`npm run notebooks:build` builds them. `npm run notebooks:check`, a part of `npm run lint`, fails when
a built notebook is out of date, when its CONFIG cell differs from the one `/developer` writes, and on
content that a customer must not receive.

**Live smoke test.** CI runs every notebook in demo mode, but it cannot hold a key. By hand: download
`suresuite_00_quickstart.ipynb` with a project chosen, open it in Colab with a `sk_test_` key, choose
*Run all*, and check that the run reaches `done` and the weekly chart appears. Then run `01` and check
that the project's policies are the same as before.

## The Python package

`scripts/build_python_package.sh` builds `python/` into the wheel that the application serves under
`/python/`. With `--check` it fails when the wheel is out of date. The notebooks contain a copy of
`client.py` and `local.py`, so rebuild them too after a change there.

## Security in short

- A key is shown once and stored as a hash. The caller's identity comes only from the key, never from
  the body of a request.
- The gateway checks at its edge that the key may use the project, and the database checks it again
  (`api_can_access_project`). A project of another organization answers `404`, as if it did not exist.
- Only the gateway holds a credential for the database. A caller never receives one.
- If the key, the access or the request limit cannot be checked, the request is refused with `503`. The
  check of the *data* before a run is different: if it cannot be done, the run starts, and its row says
  `gate_skipped`.
- Every request writes a row to `api_request_logs`, and every change of a key one to
  `admin_audit_logs`.
- Wrong keys are limited per internet address.

The design document (§10) has the full threat analysis.
