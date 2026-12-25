#!/usr/bin/env bash
# Ask every question of threads.json again and rebuild the library. Needs deno and python3; no network, no LLM.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../../.." && pwd); export LIBRARY_TMP=${LIBRARY_TMP:-/tmp/suresuite-library/}
ask() { (cd "$ROOT/supabase/functions/project-ai-chat/eval" && "${DENO:-deno}" run -R -W -E --config deno.json "$HERE/library.ts" "$@" 2>&1 | grep -vE "interpretation skipped|create_simulation_run missing|^wakeWorker"); }
cd "$ROOT"; ask
# A follow-up can need a run that only exists after the first answer, so ask and run until nothing is missing.
for _ in 1 2 3 4; do
  R=$(PYTHONPATH=scripts/control_tower_project:scsim:sim-worker:scsim/scripts python3 "$HERE/runs.py" "$LIBRARY_TMP"); echo "$R"; [[ $R == 0\ new* ]] && break; ask
done
ask write
python3 "$HERE/page.py"
