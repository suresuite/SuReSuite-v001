# The control-tower demo

What is here, and how each piece is made again.

| File | What it is | Made by |
|---|---|---|
| `storyline.md` | the story, in business words; the authority for what the demo says | hand |
| `plan.md` | the working plan of the demo's build, with what was verified and what is open | hand |
| `video-script.md` | the four-minute video: ten beats, timecodes, what is on screen, the voice-over in full | hand |
| `video-captions.srt` | the captions | `npm run demo:captions` (from `video-script.md`) |
| `stills/beat-NN.png` | one still per beat, 3840×2160 | `npm run demo:record` |
| `claims.md` | every number the video and the paper state, with where it comes from | hand, checked by `demoClaims.test.ts` |
| `figures/*.svg` | the paper's figures | `node scripts/demo/paper-figures.mjs` |

The screen itself is `/resilience-story` (`src/pages/ResilienceStory.tsx`). Every number on it,
in the video and in the figures comes from `docs/research/control-tower.json` and
`control-tower-trace.json`, which `scsim/scripts/study_control_tower.py` writes.

## Record the video

```bash
npm run demo:record
```

That builds the app, serves the build locally, drives the story screen through the ten
beats at the script's timecodes (1920×1080), and writes:

- `demo-video/control-tower.mp4`: the video, four minutes, silent;
- `demo-video/control-tower.srt`: the captions beside it;
- `demo-video/timing.json`: when each beat really started, against the script;
- `docs/demo/stills/beat-01.png` … `beat-10.png`.

**`demo-video/` is not in git** (`.gitignore`): a recording is several megabytes and is made again
by the one command above. The script, the recorder, the captions and the stills are.

The recording needs no account and no network. The page shows only the committed study
files, and the recorder refuses every request that does not go to the local server. It
fails if a beat starts more than 0.75 s off its timecode or if the video's length is not
the script's. `ffmpeg` trims the page load off the front and writes the `.mp4`; without
it the raw `.webm` is kept and the recorder says so. Playwright and Chromium must
already be installed.

```bash
node scripts/demo/record-demo.mjs --stills-only   # the ten stills in under a minute, no video
node scripts/demo/script.mjs --list               # the beats, their words and speaking rate
```

**The voice.** The voice-over is written in full in `video-script.md` and nobody has
recorded it. To add one, record it against the captions' timecodes and mux it over the
`.mp4`; burn the captions in with `ffmpeg -i control-tower.mp4 -vf subtitles=control-tower.srt out.mp4`
if a venue needs that.

**To change the video:** a word, in `video-script.md`, then `npm run demo:captions`; what
happens on screen in a beat, in `ACTIONS` in `scripts/demo/record-demo.mjs`. Then record
again. `scripts/demo_video/` is a different tool, for the signed-in product tours.

## Replay the quarter on the platform

Sign in, open `/resilience-story`, open "How it works, and how to run it yourself" and
press "Replay this quarter". See `scripts/control_tower_project/README.md` for what it
loads and why a replay's numbers are not the study's.
