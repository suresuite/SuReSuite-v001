#!/usr/bin/env bash
# The whole demonstration video in one command. Run it from anywhere:
#   make_video.sh            film the three clips, then build script, PowerPoint and preview (about 4 minutes)
#   make_video.sh uc2        film only this clip again, then build the rest
# The published video has eight parts, all in 4K and with a voice. Film them in this order (each 3 to 8 minutes), then join:
#   make_video.sh platform   users, architecture (Fig. 1 of the paper) and agentic AI, from short-platform.md
#   make_video.sh intro      the demo supply chain and the three use cases, from short-intro.md
#   make_video.sh short      use case 1, from short-uc1.md; short2: use case 2; short3: use case 3, with a live run
#   make_video.sh chat       the LLM user interface, from short-chat.md
#   make_video.sh close      key takeaways, contact and acknowledgement, from short-close.md
#   make_video.sh welcome    the title page, introduction and content, with pictures cut from the parts above
#   make_video.sh join       put the parts into one video, in 4K and in 1080p. PARTS="welcome platform ..." joins only these, NAME sets the file name
#   make_video.sh pi         the clip of Project Intelligence (30 to 40 seconds) with a voice, from pi.md (about 1 minute)
#   make_video.sh deck       film nothing; build script, PowerPoint and preview from the clips you have
# Everything goes to $WORK (default /tmp/suresuite-video); send/ holds the files for the presenter.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../../.." && pwd); PORT=5199
WORK=${WORK:-/tmp/suresuite-video}; CLIPS=$WORK/clips; IMG=$WORK/images; SEND=$WORK/send
mkdir -p "$CLIPS" "$IMG" "$SEND"; cd "$ROOT"
case "${1:-all}" in join) UCS="";; all) UCS="uc1 uc2 uc3";; deck) UCS="";; short|short2|short3|intro|platform|welcome|chat|close|pi) UCS=$1;; uc1|uc2|uc3) UCS=$1;; *) sed -n 2,15p "$0"; exit 2;; esac
if [ "${1:-}" = join ]; then
  # every part starts while the one before fades out (0.8 s), so that the picture never stands still or jumps
  NAME=${NAME:-SuReSuite-video}; BT="-colorspace bt709 -color_primaries bt709 -color_trc bt709"; IN=(); F=""; T=0; k=0; V=0:v; A=0:a
  for n in ${PARTS:-welcome platform introduction use-case-1-short use-case-2-short use-case-3-short chat close}; do
    IN+=(-i "$SEND/$n.mp4"); D=$(ffprobe -v error -select_streams v -show_entries stream=duration -of csv=p=0 "$SEND/$n.mp4")
    if [ $k -gt 0 ]; then F+="[$V][$k:v]xfade=duration=0.8:offset=$(python3 -c "print(round($T-0.8,3))")[v$k];[$A][$k:a]acrossfade=d=0.8[a$k];"; V=v$k; A=a$k; T=$(python3 -c "print($T-0.8+$D)"); else T=$D; fi; k=$((k+1))
  done
  ffmpeg -y -loglevel error "${IN[@]}" -filter_complex "${F%;}" -map "[$V]" -map "[$A]" -c:v libx264 -crf 14 -preset veryfast -pix_fmt yuv420p $BT -c:a aac -b:a 192k -movflags +faststart "$SEND/$NAME.mp4"
  ffmpeg -y -loglevel error -i "$SEND/$NAME.mp4" -vf scale=1920:-2:flags=lanczos -c:v libx264 -crf 16 -preset veryfast $BT -c:a copy -movflags +faststart "$SEND/$NAME-1080p.mp4"
  echo "done: $SEND/$NAME.mp4 (4K) and $NAME-1080p.mp4"; exit 0
fi
for c in node python3 ffmpeg pdftoppm; do command -v $c >/dev/null || { echo "missing: $c"; exit 1; }; done
python3 -c "import pptx, PIL, lxml" 2>/dev/null || python3 -m pip install -q python-pptx pillow lxml

if [ -n "$UCS" ]; then
  # Playwright: the cloud machine has it outside the repository. It is never added to package.json.
  if ! node -e 'require.resolve("playwright")' 2>/dev/null; then
    [ -d node_modules ] || npm ci --include=dev
    if [ -d /opt/node-tools/node_modules/playwright ]; then ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright
    else echo "Playwright is missing. Run: npm install --no-save playwright && npx playwright install chromium"; exit 1; fi
  fi
  # The engine of the live run (use case 3). Where its CDN is blocked, take the official release from GitHub once.
  PV=$(node -p 'require("./public/engine/manifest.json").pyodide_version')
  if [[ $UCS == *uc3* || $UCS == short3 ]] && ! curl -sfI --max-time 10 "https://cdn.jsdelivr.net/pyodide/v$PV/full/pyodide.js" >/dev/null; then
    export PYODIDE_DIR=$WORK/pyodide-$PV
    if [ ! -f "$PYODIDE_DIR/.complete" ]; then
      echo "downloading Pyodide $PV (300 MB, once)"; mkdir -p "$PYODIDE_DIR"
      curl -sfL --retry 3 "https://github.com/pyodide/pyodide/releases/download/$PV/pyodide-$PV.tar.bz2" | tar xj -C "$PYODIDE_DIR" --strip-components=1 --wildcards \
        'pyodide/pyodide*' 'pyodide/python_stdlib.zip' 'pyodide/micropip*' 'pyodide/packaging*' 'pyodide/numpy*' 'pyodide/openblas*' 'pyodide/scipy*' 'pyodide/pydantic*' 'pyodide/annotated*' 'pyodide/typing*'
      touch "$PYODIDE_DIR/.complete"
    fi
  fi
  if ! curl -sf -o /dev/null "http://127.0.0.1:$PORT/"; then
    node node_modules/vite/bin/vite.js $([ "$UCS" = pi ] && echo "-c $HERE/pi/vite.config.ts") --port $PORT --strictPort --host 127.0.0.1 > "$WORK/vite.log" 2>&1 & SERVER=$!; trap 'kill $SERVER 2>/dev/null || true' EXIT
    for _ in $(seq 60); do curl -sf -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 1; done
  fi
  if [[ $UCS == short* || $UCS =~ ^(intro|platform|welcome|chat|close|pi)$ ]]; then
    N=${UCS#short}; N=${N:-1}; CLIP=uc$N; NAME=use-case-$N-short; if [ "$UCS" = intro ]; then CLIP=intro; NAME=introduction; elif [ "$UCS" = pi ]; then CLIP=pi; NAME=project-intelligence; export VOICE_SPEED=${VOICE_SPEED:-0.95}; elif [[ $UCS =~ ^(platform|welcome|chat|close)$ ]]; then CLIP=$UCS; NAME=$UCS; fi; D=$WORK/short-$CLIP; TEXT=short-$CLIP.md FILM="film-short.mjs"; if [ "$UCS" = pi ]; then TEXT=pi.md FILM="film-pi.mjs"; fi
    # The voice is Kokoro, an open model (Apache 2.0) that runs on this machine: 350 MB, downloaded once.
    M=$WORK/voice-model; mkdir -p "$M" "$D"; python3 -c "import kokoro_onnx, soundfile" 2>/dev/null || python3 -m pip install -q kokoro-onnx soundfile
    for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -f "$M/$f" ] || { curl -sfL --retry 3 -o "$M/$f.part" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f" && mv "$M/$f.part" "$M/$f"; }; done
    if [ "$CLIP" = platform ]; then # the architecture in the font of the slides; if the figure changes, change PARTS in film-short.mjs
      (cd "$HERE/.." && pdflatex -interaction=nonstopmode -output-directory "$D" video/architecture.tex >/dev/null); pdftoppm -r 1100 -singlefile -png "$D/architecture.pdf" "$D/architecture"
    fi
    if [ "$CLIP" = welcome ]; then python3 "$HERE/title-pictures.py" "$SEND"; mv "$SEND"/pic-*.jpg "$D/"; fi
    python3 "$HERE/voice.py" "$HERE/$TEXT" "$D" "$M"
    node "$HERE/$FILM" "$D" $CLIP
    ffmpeg -y -loglevel error -i "$D/$NAME.mp4" -vf "fps=1/2.5,scale=640:-1,tile=4x5" -frames:v 1 "$D/sheet.png"
    cp "$D/$NAME.mp4" "$SEND/"; cp "$D/voice.json" "$SEND/voice-$NAME.json"; echo "done. Look at $D/sheet.png, then send $SEND/$NAME.mp4"; exit 0
  fi
  echo "filming $UCS"; PIDS=""
  for u in $UCS; do SPEED=${SPEED:-18} node "$HERE/film.mjs" $u "$CLIPS" > "$CLIPS/$u.log" 2>&1 & PIDS="$PIDS $!"; done
  OK=1; for p in $PIDS; do wait $p || OK=0; done
  for u in $UCS; do cat "$CLIPS/$u.log"; done; [ $OK = 1 ] || { echo "a clip failed: read the message above"; exit 1; }
fi

for u in uc1 uc2 uc3; do
  [ -f "$CLIPS/$u.mp4" ] || { echo "no clip $u yet: run make_video.sh $u"; exit 1; }
  ffmpeg -y -loglevel error -ss 1 -i "$CLIPS/$u.mp4" -frames:v 1 "$CLIPS/$u.png"
  ffmpeg -y -loglevel error -i "$CLIPS/$u.mp4" -vf "fps=1/4,scale=640:-1,tile=4x4" -frames:v 1 "$CLIPS/$u-sheet.png"
  cp "$CLIPS/$u.mp4" "$SEND/use-case-${u#uc}.mp4"
done
# New words need no new filming: take them from the storyboard, keep the times of the clips.
node --input-type=module -e '
import { readFileSync, writeFileSync } from "node:fs";
const [here, clips] = process.argv.slice(1), { CASES } = await import(`file://${here}/storyboard.mjs`);
for (const [id, c] of Object.entries(CASES)) {
  const f = `${clips}/${id}.json`, m = JSON.parse(readFileSync(f, "utf8"));
  if (m.length !== c.beats.length) throw new Error(`${id} has other steps now: run make_video.sh ${id}`);
  m.forEach((b, i) => { b.voice = c.beats[i].voice; const s = b.to - b.from, w = b.voice.split(/\s+/).length; if (w / s > 2.9) console.log(`${id} step ${i + 1}: ${w} words in ${s.toFixed(0)} s is too fast to say`); });
  writeFileSync(f, JSON.stringify(m, null, 1));
}' "$HERE" "$CLIPS"
python3 "$HERE/make_script.py" "$CLIPS"; cp "$HERE/script.md" "$SEND/SuReSuite-video-script.md"
python3 "$HERE/make_images.py" "$IMG"
# Fig. 1 of the paper, cut from page 2 of the draft. If the page changes, change this rectangle (pixels at 600 dpi).
pdftoppm -r 600 -f 2 -l 2 -x 465 -y 2180 -W 1995 -H 1850 -singlefile -png "$HERE/../aamas2027-demo-draft.pdf" "$IMG/architecture"
[ -d "$WORK/npm/node_modules/pptxgenjs" ] || npm install --silent --no-audit --no-fund --prefix "$WORK/npm" pptxgenjs
DECK=$SEND/SuReSuite-video.pptx
NODE_PATH=$WORK/npm/node_modules node "$HERE/make_deck.cjs" "$CLIPS" "$IMG" "$DECK"
python3 "$HERE/add_clips.py" "$DECK" "$CLIPS"

if command -v soffice >/dev/null; then # the silent preview needs pictures of the slides
  P=$WORK/preview; mkdir -p "$P"; rm -f "$P"/s-*.png
  soffice -env:UserInstallation=file://"$P"/profile --headless --convert-to pdf --outdir "$P" "$DECK" >/dev/null 2>&1
  pdftoppm -r 144 -png "$P/SuReSuite-video.pdf" "$P/s"
  enc() { ffmpeg -y -loglevel error "$@"; }; X="-vf scale=1920:1080,format=yuv420p -r 30 -c:v libx264 -crf 17 -preset medium -video_track_timescale 15360"
  for x in 1:25 2:30 6:30 7:20; do enc -loop 1 -t ${x#*:} -i "$P/s-${x%:*}.png" $X "$P/p${x%:*}.mp4" & done # seconds as in make_script.py
  for n in 1 2 3; do ln -sf "$CLIPS/uc$n.mp4" "$P/p$((n + 2)).mp4"; done # same encoder settings as film.mjs, so no new encoding
  for j in $(jobs -p); do [ "$j" = "${SERVER:-}" ] || wait "$j"; done
  for n in 1 2 3 4 5 6 7; do echo "file p$n.mp4"; done > "$P/list.txt"
  enc -f concat -safe 0 -i "$P/list.txt" -c copy -movflags +faststart "$SEND/SuReSuite-video-preview-silent.mp4"
  ffmpeg -y -loglevel error -i "$P/s-%d.png" -vf "scale=640:-1,tile=3x3" -frames:v 1 "$WORK/slides-sheet.png"
fi
echo "done. Look at $CLIPS/uc?-sheet.png and $WORK/slides-sheet.png, then send $SEND:"; ls -1 "$SEND"
