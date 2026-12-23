# The control-tower demo

What is here, and how each piece is made again.

| File | What it is | Made by |
|---|---|---|
| `storyline.md` | the story, in business words; the authority for what the demo says | hand |
| `plan.md` | the working plan of the demo's build, with what was verified and what is open | hand |
| `../../scripts/demo_video/control_tower/` | the four-minute video: `script.md` (22 shots, the voice-over in full) and `shots.mjs` | hand |
| `news-article.md` | the fictional reports the LLM agents read | hand |
| `review-pack.md` | what the author reviewed before the video was built, and the 12 decisions taken | hand |
| `claims.md` | every number the video and the paper state, with where it comes from | hand, checked by `demoClaims.test.ts` |
| `figures/*.svg` | the paper's figures | `node scripts/demo/paper-figures.mjs` |

The screen itself is `/resilience-story` (`src/pages/ResilienceStory.tsx`). Every number on it,
in the video and in the figures comes from `docs/research/control-tower.json` and
`control-tower-trace.json`, which `scsim/scripts/study_control_tower.py` writes.

## Record the video

The video is one of the videos of `scripts/demo_video/` (read its `README.md` first: the
rules for every video, and for a video told in chapters). Its folder is
`scripts/demo_video/control_tower/`: `script.md` holds every word, length, chapter and
score; `shots.mjs` holds what happens on screen.

```bash
npm run build && npx vite preview --port 4181 &          # or any running copy of the app
export DEMO_URL=http://127.0.0.1:4181
node scripts/demo_video/build.mjs control_tower list      # the shots, their voice and planned length
node scripts/demo_video/build.mjs control_tower record all
node scripts/demo_video/build.mjs control_tower assemble  # the video, timing.csv, voice_script.txt, the captions
node scripts/demo_video/build.mjs control_tower srt       # the captions alone (control_tower.srt)
```

Everything is written to `scripts/demo_video/out/control_tower/`, which is not in git.

**18 of the 22 shots need no account and no database**: the 4 cards and every shot of the
story screen, which shows only the committed study files. **4 shots are filmed in the
product** (A1, S2, R4, V2: `Needs: signin` in `script.md`) and need the live application,
the database, a super user in the GUEST organization (`DEMO_USER` and `DEMO_PASS` as
environment variables, never in a file) and, for S2 and V2, a language model. Those 4
are marked UNTESTED in `script.md`, which also lists what to set up before recording them.

**The voice** is written in full in `script.md` and nobody has recorded it; no machine
voice is used. `voice_script.txt` is the text to read and `timing.csv` gives each shot's
start and length.

**To change the video:** a word, a length or a number, in `script.md` (a number also in
`claims.md`); what happens on screen, in `shots.mjs`. Then record that shot again.

## Replay the quarter on the platform

Sign in, open `/resilience-story`, open "How it works, and how to run it yourself" and
press "Replay this quarter". See `scripts/control_tower_project/README.md` for what it
loads and why a replay's numbers are not the study's.
