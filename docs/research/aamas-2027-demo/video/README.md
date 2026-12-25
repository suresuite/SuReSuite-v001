# How to make the demonstration video

```bash
docs/research/aamas-2027-demo/video/make_video.sh
```

One command films the three use cases on the real Control Tower page and builds everything
the presenter needs, in about 4 minutes. The files are in `/tmp/suresuite-video/send`: the
PowerPoint (clips inside, script in the speaker notes), the script, the three clips, and a silent
preview of the whole video. They are not in the repository.

## What do you want to change?

| Change | Edit | Then run |
|---|---|---|
| The video with a voice: opening with the architecture, introduction, use cases 1 to 3 | `short-platform.md`, `short-intro.md`, `short-uc1.md` to `short-uc3.md` | `make_video.sh platform`, `intro`, `short`, `short2`, `short3`, then `join` |
| Words in the introduction, technology, Project Intelligence, closing | `slides.json` | `make_video.sh deck` |
| Words the presenter says in a use case | `voice` in `storyboard.mjs` | `make_video.sh deck` (no new filming) |
| Caption, highlight, or order on screen | `cap`, `run` in `storyboard.mjs` | `make_video.sh uc1` (or `uc2`, `uc3`) |
| Length of a step | `seconds` in `storyboard.mjs` | the same |
| The 50-second clip with a voice: text, title, subtitle | `short-uc1.md` | `make_video.sh short` |
| Its screens: which part of the real UI, where the camera looks, what is clicked | `film-short.mjs` | `make_video.sh short` |
| Its voice | `VOICE=af_heart VOICE_SPEED=1.18 make_video.sh short` (standard: `am_michael`, 1.25) | – |
| The Project Intelligence clip (30 to 40 seconds): the spoken text | `pi.md` | `make_video.sh pi` |
| Its screens | `film-pi.mjs` | `make_video.sh pi` |
| The four questions in one thread | [see below](#four-questions-in-one-thread) | – |
| The LLM clip of the video (four questions, 47 seconds): the spoken text | `short-chat.md` | `make_video.sh chat` |
| Its answers | `pi/film/run.py` and `pi/film/thread.ts` (the commands are at the top of each) | then `make_video.sh chat` |
| Look of a slide | `make_deck.cjs` | `make_video.sh deck` |
| Speed of the waiting time in the live run | `SPEED=25 make_video.sh uc3` | – |

`script.md` is generated. Do not edit it. The other files: `film.mjs` is the recorder,
`make_images.py` makes the photo and logos, `add_clips.py` puts the clips into the PowerPoint.

## The storyline

Introduction (25 s), technology (30 s), three use cases (about 60 s each), Project Intelligence
(30 s), closing (20 s). The total must stay below 5:00; `make_video.sh` prints it.
One use case is one story: scenario, what the agents do, result. The result comes last.
Plan about 2.4 spoken words a second.

## Rules

- **Real page, real numbers.** The recorder moves, highlights, and hides parts of the page until
  their turn. It never changes a number or a message.
- **Say what it is.** Use cases 1 and 2 are a "Replay of a recorded run". Use case 3 is a "Live run",
  and its waiting time is sped up; the screen says both.
- **The live run differs from the paper.** It covers a shorter period: 90.6% for traditional
  planning, not 92.3%. The caption says so.
- **Style** comes from `style.md`, taken from the author's own slides. The short clip follows it; the three older clips do not yet.
- **Real names.** The short clip shows the names and numbers of the demo project as they are in the UI (Kestrel, Orrin, Microcontroller). Nothing is renamed.
- **Rules or AI?** In the study, rule-based agents reach 100%, and the simulation accepts the LLM proposal in 1 of 12 runs, without
  further gain. Say that a proposal is used only if it is better. Do not say that AI beats the rule-based agents.
- **Words** come from `../vocabulary.md`: "disrupted", "business as usual", "alternative supplier".
- **Project Intelligence.** The presenter can record it on the live project with Replay. `make_video.sh pi` needs no sign-in: it films the
  platform's own chat over `pi/thread.json`, one question and its answer at a time. The chat's own server code wrote these answers on 25 December 2026 (no AI model was called), from
  runs of the real engine (0.8.3) on a local copy of the demo project. That copy has no Validated Model, so the screen says "Exploratory".
  Never edit an answer in this file.
  `pi/card.json` is the card's row; the film shows it as proposed, and as applied once Approve is pressed. "What did the agents do?" and
  "Why did they refuse more?" are answered from one separate single run, because only that keeps the agents' messages.

## Four questions in one thread

`pi/four/thread.json` is one conversation: describe the network, what if Kestrel is disrupted, why did
procurement order from Orrin, where to invest. Never edit an answer in it. Start the page and use the arrow keys:

```bash
node node_modules/vite/bin/vite.js -c docs/research/aamas-2027-demo/video/pi/vite.config.ts --port 5199
```

Open `http://localhost:5199/docs/research/aamas-2027-demo/video/pi/four/index.html`. The clip above uses its own page and its own thread.

To make it again (about 20 seconds):

```bash
python3 docs/research/aamas-2027-demo/video/pi/four/runs.py && (cd supabase/functions/project-ai-chat/eval && deno run -A harness/demo_thread.ts)
```

**What is real and what is not.** The engine (0.8.3) made every number on a local copy of the demo project, and the chat's own
skills wrote every answer. The Validated Model "Demo project, local copy" is a row of that copy: its baseline run is real, but
nobody signed it off on the platform. The run and model ids are also local. In a film, call it a replay of a local copy, or record the live project.

### What the live project needs before a recording

Do these once, before the camera runs. Each run uses the server.

| For | Needed | How a user makes it |
|---|---|---|
| Question 2 | A Validated Model on the present data and policies | Policies, *Run & validate*: run the baseline (no disruption) with replications, open *Validation*, give the reason and a name, *Save Validated Model* |
| Question 2 | The finished study | Ask question 2 once and press *Approve* on the card. When the runs are finished, the same question gets the answer at once. Without a Validated Model, add "as exploratory" to the question |
| Question 3 | One inspection run with the planning agents, one replication, Kestrel disrupted for 16 weeks from week 30 | Simulation Lab: press *Duplicate scenario* on a "One bad quarter" scenario with the agents on, set 1 replication in *Setup*, run it, then in the results press *Run one replication with the full trace* |
| Question 4 | A stored stress test on the Validated Model | **There is no button.** An administrator starts the GitHub workflow *Nexus stress battery* with the project's name. It needs the Validated Model first |

Do not change data or policies after this: the model and the stress test are then out of date, and the answers say so.
The messages of a run are removed when its stored series expire, so make the inspection run shortly before the recording.

## Check before you send

1. Look at `clips/uc1-sheet.png`, `uc2-sheet.png`, `uc3-sheet.png` (one picture every 4 seconds) and
   `slides-sheet.png`. This is faster than watching the clips.
2. Captions, numbers and highlights agree, and nothing is cut off.
3. The total is below 5:00.

## The presenter's part

1. Record Project Intelligence (about 25 seconds) and replace the box on slide 6.
2. PowerPoint: *Slide Show > Record*, camera and microphone on. The script is in the notes.
   Test slide 3 first: if a clip does not start, click it.
3. *File > Export > Create a Video*, Full HD.
4. YouTube cannot replace a file. Use the link of a playlist, then the video in it can change.

## If something fails

| Message | Reason and solution |
|---|---|
| `the page no longer shows 75.8 …` | The study has new numbers. Update `expect`, `voice` and `cap` in `storyboard.mjs`, and check the paper |
| `not on the page: …` | The page changed. Find the new `data-testid` in `src/components/tower/` |
| `the live run failed`, or a timeout after 170 s | The machine is busy. Film it alone: `make_video.sh uc3` |
| `… words in … s is too fast to say` | Shorten `voice`, or give the step more `seconds` and film it again |
| Playwright is missing | Own computer: run the command it prints |
| Figure 1 is cut off on slide 2 | The paper changed. Change the rectangle in `make_video.sh` |
| `no clip uc1 yet` | The cloud machine is new. Run `make_video.sh` without a word behind it |

The first run on a cloud machine also downloads the engine for the live run (300 MB, once).
