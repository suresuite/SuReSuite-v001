# SuReSuite

SuReSuite simulates a supply chain. You describe your materials, suppliers, products and
customers in CSV files, choose your rules for stock and orders, and see what happens to
deliveries and sales when a supplier or the plant fails.

It is a research prototype and part of a PhD thesis; see
[Copyright and licensing](#copyright-and-licensing).

## Where to read

| You want to | Read |
| --- | --- |
| use the application | the manual inside the application, at `/docs`. Start with *Your first project*. |
| look around without an account | the demo of the application, at `/demo` |
| use the API or the Python library | the section *Developer API* of the manual |
| know how the engine calculates | [`scsim/docs/`](scsim/docs/index.md) |
| change the code | this page, then [`CLAUDE.md`](CLAUDE.md) and [`docs/PLAN.md`](docs/PLAN.md) |
| know where the platform is going | [`docs/design/next-gen-platform-design.md`](docs/design/next-gen-platform-design.md) |

## The parts

| Folder | What it is | Where it runs |
| --- | --- | --- |
| `src/` | The web application (React, TypeScript, Vite) | Vercel |
| `supabase/` | The database (Postgres) and the server functions, among them the public API in `supabase/functions/api` ([notes for maintainers](docs/api/README.md)) | Supabase |
| `sim-worker/` | The program that calculates runs ([README](sim-worker/README.md)) | Fly.io |
| `scsim/` | The simulation engine ([README](scsim/README.md)) | inside the worker, in the browser, and on your computer |
| `python/` | The Python library `suresuite` ([README](python/README.md)) | on the user's computer |

## Run the application on your computer

You need npm and Node.js 20 or 22, the versions the automatic checks use.

```sh
git clone <repository-url> suresuite
cd suresuite
npm ci
npm run dev
```

Open <http://localhost:8080>.

**This copy works on the live data.** `npm run dev` starts only the web application. It
connects to the hosted database, whose address stands in
`src/integrations/supabase/client.ts`. So you need an account there, and whatever you
change in your copy is changed for everybody. Use a project of your own for tests.

A `.env` file does not change the database. To use another Supabase project, change the
two constants in `client.ts`, and do not commit that change.

Some parts are switched on only in the built version, by the settings in
`.env.production`: the demo, the choice between Ask and Review in the assistant, its
suggestions, and its list of report files. To see them, run `npm run build` and then
`npm run preview`.

## Check a change

| Command | What it checks |
| --- | --- |
| `npm test` | All tests of the application and the manual |
| `npm run typecheck` | The types. Known errors are on a list; a new one fails. |
| `npm run contract:check` | The description of the database and everything generated from it |
| `npm run check:docs` | That facts about the data stand in one document only |
| `npm run audit:ui` | The rules for the user interface |
| `npm run build` | That the application can be built |
| `npm run lint` | The style rules, plus the types, documents, interface and notebooks |

`npm run lint` ends with an error even without your change, because of old findings in
the style rules. Compare its output with the main branch.

If your change adds a migration, also run `npm run contract:rehearse`. It needs a local
PostgreSQL 16. [`CLAUDE.md`](CLAUDE.md) explains when each command is needed.

## Change the manual

- The pages are in `src/components/docs/bodies/`, their list and order in
  `src/components/docs/registry.ts`.
- Files under `src/components/docs/generated/` and `docs/data/tables/` are generated. Change
  their source, for example a file in `supabase/contract/`, and run
  `npm run contract:generate`.
- After a change of text, run `npm run docs:index` and `npm run knowledge:generate`. The
  second one updates what the assistant knows about the application.
- The numbers of the tutorial can be recalculated without a database. Install the engine
  (below), then run `python scripts/verify-manual-example.py`. It writes
  `public/examples/control-unit/verification.json`; `git diff` shows whether a result has
  changed.

## Work on the engine

You need Python 3.11 or later.

```sh
pip install -e "./scsim[dev]" -r sim-worker/requirements.txt
cd scsim
python -m pytest tests -q
```

The engine has 24 policies; 13 are implemented and 11 are planned. The pages in
`scsim/docs/reference/` are generated from the code: run `python scripts/gen_docs.py` in the
folder `scsim`. Every change of the engine also needs an entry in `scsim/CHANGELOG.yaml`;
[Extending the engine](scsim/docs/extending.md) has the steps.

## Deployment

A push to `main` deploys the parts that changed.

| Part | Host | Deployed by |
| --- | --- | --- |
| Web application | Vercel | Vercel itself |
| Server functions | Supabase | `.github/workflows/supabase-functions.yml` |
| Database changes | Supabase | `.github/workflows/supabase-migrations.yml` |
| Simulation worker | Fly.io | `.github/workflows/deploy-sim-worker.yml` |
| Archive of engine builds | Supabase storage | `.github/workflows/engine-distribution.yml` |

The settings in `.env.production` are part of every build. A variable of the same name in
the Vercel dashboard overrides them.

## Copyright and licensing

Copyright © 2023–2026 Phu Nguyen. SuReSuite is a research prototype and part of the
PhD thesis of Phu Nguyen (cooperative doctorate, HWR Berlin & TU Berlin); all rights
are reserved. Its core algorithms — supply chain network analysis, the simulation
library and stress-test framework in [`scsim/`](scsim/NOTICE.md), and surrogate models
for stress testing — were developed in part within the Horizon Europe project ACCURATE
(GA 101138269) and will be published as open access: source code under an OSI-approved
open-source licence, publications and documentation under CC BY 4.0. See
[`COPYRIGHT.md`](COPYRIGHT.md) and the
[release plan](docs/design/open-access-release-plan.md).
