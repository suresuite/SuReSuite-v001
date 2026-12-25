#!/usr/bin/env bash
# Make the library again: ask every question of threads.json, run the missing simulations, and write the page, the
# documentation (PDF), and the slides (PowerPoint). No LLM. Needs deno, python3 with the packages of the worker, node
# with Playwright, and pdftotext; npm loads pptxgenjs the first time.
#   make_library.sh          finished simulations stay in $LIBRARY_TMP, so the second time is fast
#   make_library.sh stress   repeat the stress test first, after a change of the project data or of the engine
# The PDF and the PowerPoint go to $LIBRARY_OUT. They are not in the repository.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../../.." && pwd)
LIBRARY_TMP=${LIBRARY_TMP:-/tmp/suresuite-library}; export LIBRARY_TMP=${LIBRARY_TMP%/}/; OUT=${LIBRARY_OUT:-${LIBRARY_TMP}send}; IMAGES=${LIBRARY_TMP}images; NPM=${LIBRARY_TMP}npm
mkdir -p "$IMAGES" "$OUT"; cd "$ROOT"
ask() { (cd "$ROOT/supabase/functions/project-ai-chat/eval" && "${DENO:-deno}" run -R -W -E --config deno.json "$HERE/library.ts" "$@" 2>&1 | grep -vE "interpretation skipped|create_simulation_run missing|^wakeWorker"); }
run() { PYTHONPATH=scripts/control_tower_project:scsim:sim-worker:scsim/scripts python3 "$HERE/runs.py" "$LIBRARY_TMP" "$@"; }
if [ "${1:-}" = stress ]; then python3 "$HERE/stress.py"; fi
ask
# A follow-up can need a run that only exists after the first answer, so ask and run until nothing is missing.
for _ in 1 2 3 4; do R=$(run chat); echo "$R"; [[ $R == 0\ new* ]] && break; ask; done
run; ask write; python3 "$HERE/page.py"
python3 "$HERE/../video/make_images.py" "$IMAGES"
node "$HERE/documentation.cjs" "$IMAGES" "$OUT/suresuite-documentation.pdf"
[ -d "$NPM/node_modules/pptxgenjs" ] || npm install --silent --no-audit --no-fund --prefix "$NPM" pptxgenjs
NODE_PATH=$NPM/node_modules node "$HERE/slides.cjs" "$IMAGES" "$OUT/suresuite-results.pptx"
echo "done: $OUT"
