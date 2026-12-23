# Control-tower demo project

The network of the control-tower study (`docs/research/control-tower.md`) as a platform
project. Since WP CT29 that network IS the demo project (`scripts/demo_project/dataset.json`:
one control unit, 11 suppliers, 10 parts, 2 customers; an invented company), so the study,
the Lab's demo runs and a replay all read the same rows. The "Replay this
quarter" button on `/resilience-story` creates it in the signed-in person's account,
loads it through the normal upload (`ingest-file`: land, then promote) and runs the
lab's seven ladder arms through the normal dispatch.

Nothing here is authored twice: the rows are the demo project's, and the events, the
customers' priority and the agents' settings are read from
`scsim/scripts/study_control_tower.py`. The study in turn reads its policies from
`platform.json`, so it runs under the policy values a project run uses.

| File | What it is | Written by |
|---|---|---|
| `build_dataset.py` | reads the study script, writes the four below | hand |
| `dataset.json` | item masters and lanes, as a run's snapshot holds them | `build_dataset.py` |
| `csv/*.csv` | the same rows in the upload formats (what Replay lands) | `build_dataset.py` |
| `policy_edits.json` | what the project's policies differ in from the policy page's defaults | `build_dataset.py` |
| `scenario.json` | the scenario row, and the list of ways a replay differs from the study | `build_dataset.py` |
| `platform.json` | what the platform makes of it: the policy snapshot and the seven arms from `ladderArms` | `controlTowerProject.test.ts` |
| `replay.py` | runs the seven arms through the platform's mapper; writes `docs/research/control-tower-replay.json` | hand |

```sh
python3 scripts/control_tower_project/build_dataset.py            # 1. the project files
WRITE_CONTROL_TOWER_PLATFORM=1 npx vitest run src/lib/sim/__tests__/controlTowerProject.test.ts   # 2. platform.json
python3 scripts/control_tower_project/replay.py                   # 3. the published replay numbers
```

Each has a check: `build_dataset.py --check`, the vitest file without the variable, and
`replay.py --check`. `sim-worker/tests/test_control_tower_project.py` runs the first and
the third and proves, replication by replication, that each arm is the study's scenario
with the declared differences and nothing else. The Python scripts need
`pip install -e scsim -e sim-worker`.

## A replay is not the study

A project cannot hold a rival buyer, the platform measures 52 weeks and notices a
disruption the week it starts, and a 100 % scenario event is read as a delay. Those four
are listed in `scenario.json` (`differences_from_study`), shown on the screen, and are the
only differences: the test above fails on a fifth.
