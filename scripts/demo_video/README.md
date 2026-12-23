# Demo videos

One folder per video (`product_level/`, `process_level/`, `firm_level/`, `policies/`, `simulation_lab/` and `control_tower/`), each with

- `script.md` - the words: title cards, text boxes and the voice-over, shot by shot. **Edit this.**
- `shots.mjs` - what happens on screen in each shot (the actions). Edit it only to change what is done.
  A video about another page sets `export const startPage = "Process-Level"` (the sidebar entry it starts from). A video that
  starts on a page of its own, reached by its address, sets `export const startPage = { url: "/resilience-story", ready: "#threat-title" }`;
  one filmed in another project sets `export const project = "..."` (`DEMO_PROJECT` still overrides it).

What is committed (see `.gitignore`): this README, the helpers (`build.mjs`, `lib.mjs`, `common.mjs`, `scriptfile.mjs`) and, per video, its
`script.md` and `shots.mjs`. That is everything needed to make the videos again. What is NOT committed: `out/` (every recording and
generated file, 1+ GB, including `auth.json`, a saved login session) and any `.mp4` / `.webm` anywhere in this folder.

**Read [Rules for every video](#rules-for-every-video) before making or changing any video.** Each video's own `script.md` is its single source.

## Make a video

```sh
npm run dev                                    # the app, on 8080
npm i --no-save playwright                     # REQUIRED to record; not a project dependency (npm may remove it on the next install - run it again)
npx playwright install chromium                # once
sudo npx playwright install-deps chromium      # once; system libraries (WSL/Linux: libasound etc.)
export DEMO_URL=http://127.0.0.1:8080
export FFMPEG=ffmpeg                           # a full ffmpeg with libx264

node scripts/demo_video/build.mjs product_level list             # the shots, with voice length and what is recorded
node scripts/demo_video/build.mjs product_level record all       # record every shot
node scripts/demo_video/build.mjs product_level record all --except P13   # all but the shot that creates a scenario
node scripts/demo_video/build.mjs product_level assemble         # join them: out/product_level/product_level.mp4
node scripts/demo_video/build.mjs product_level assemble --no-script   # only the clean video; the script one is not touched
node scripts/demo_video/build.mjs product_level voice            # the voice script, as [Voice 01] ...
node scripts/demo_video/build.mjs product_level table            # the script as a table (Screen | Box | Voice), to read
node scripts/demo_video/build.mjs product_level thumbnail        # the cover card as a picture: out/product_level/thumbnail.png
node scripts/demo_video/build.mjs control_tower srt              # the captions: out/control_tower/control_tower.srt
```

`srt` cuts each shot's voice into captions of at most two lines and times them from the recorded clips (`assemble` runs it too, once
every shot is recorded). Before a recording it times them from the planned lengths in `script.md` and says so; run it again afterwards.

Record as the super user so every shot is captured (the demo account cannot read the Nexus results, so
shots marked `Needs: signin` are skipped without it). Never put the password in a file:

```sh
export DEMO_USER=...  DEMO_PASS=...      # your super user; used once, never written anywhere
```

The session is kept in `out/<video>/auth.json` (never committed: it is a login) so each shot does not log in again. Delete it to sign in afresh.
The project is picked by name (`DEMO_PROJECT`, default `Control Unit Supply Network`).

## Change something small - without starting again

Every shot is its own clip. To change a word, a box or a timing:

1. Edit the text in `product_level/script.md`.
2. `node scripts/demo_video/build.mjs product_level record P05` (one or several ids).
3. `node scripts/demo_video/build.mjs product_level assemble`.

Only the shots you name are recorded again; the rest are reused. `assemble` also rewrites `timing.csv`
(where each shot starts, its length, and how long its voice-over runs) and `voice_script.txt`, so a
changed sentence is picked up for the voice recording too.

## How it works

`lib.mjs` draws the pointer, the title cards and the red highlight with its text box *inside the page*
(a headless recording shows none of them). The pointer follows a curved path in 0.3-0.6 s with a little
wobble and a short overshoot, and pauses vary a little, so it does not move like a robot. A shot runs
`setup` first (cut from the clip), then `run`.

## Output

`product_level.mp4` is the clean video (put the voice on this one). `product_level_script.mp4` is the same video
with each voice line on screen as `[Voice 05] ...`, for the whole shot it belongs to, so you can see where
each part of the voice goes. It is rendered by `assemble` from `script.md`, so a changed word needs no
re-recording. (Encoding it takes a few minutes.)


`out/<video>/clips/<ID>.mp4` (one per shot) and `out/<video>/<video>.mp4` (assembled). `out/` is not
committed.

## A video told in chapters (`control_tower/`)

A video that tells a story shows the viewer where they are, all the time. These are rules, in addition to the rules below.

- **The story band** is drawn by the recorder at the top of the screen, on every shot that names a `**Chapter:**`: the chapter
  tracker on the right (the current chapter filled, the others outlined) with the week under it, and the score on the left (the
  current value large, with its label). The header of `script.md` names them once: `**Tracker:**` (the chapters, separated by `·`),
  `**Score label:**` and `**Week label:**` (`{n}` is the week). A shot with no chapter (the opening cards, the closing slide) draws
  no band.
- **Per shot:** `**Chapter:**` (one of the tracker's), `**Week:**` (`22`, or `22 -> 28` when the shot moves the week), `**Score:**`
  (`93.0 % -> 97.3 %`: the band starts at the first value and the shot sets the second with `d.scoreTo(t.score[1])` AT THE MOMENT
  the result is on screen; `-` means no score yet), `**Goal:**` (the chapter's purpose in one sentence, on the chapter's FIRST shot
  only; it shows for 3 seconds under the tracker) and `**Length:**` (the planned length in seconds; `list` adds them up and flags a
  shot planned shorter than its voice).
- **Every value in the band is a number of the study.** The score and the week are checked like the voice and the boxes are
  (`docs/demo/claims.md`, `demoClaims.test.ts`): the test fails on a number with no source, on a score that falls or skips a step,
  and on a tracker that differs from the product's own.
- **Where the band goes: it takes the place of the page's top bar, and never covers content.** The band is 57 px high. The story
  screen has a top bar of exactly that height that shows the same tracker, so there the band sits on it and the page keeps its
  layout. On every other page the recorder moves the page down by 57 px (`html.__reserve` in `lib.mjs`: the body and the bars
  pinned to the top), so the page's own header stays visible under the band. A box is never placed under the band (`callout`
  keeps clear of it). The move-down is UNTESTED on the product's pages (it needs a signed-in recording): check the first frame
  of shots A1, S2, R4 and V2.
- **An agent is introduced by a badge beside its message, never by an icon:** `**Badge:** Finance | follows fixed rules`, shown with
  `d.badge(target, t.badges[0], { side })`. The kind is in the product's own words (`KIND_WORDS` in `src/lib/sim/agentKinds.ts`).
  Put the badge where it covers nothing that is explained: the page margin first.
- **Two more cards**, drawn by the recorder (`**Layout:**`): `network` (the supply chain picture; `**Label:**` rows name the
  suppliers, the factory and the customers; the first supplier is the one that stops and the first customer is the key customer,
  and `d.cardState("broken")` shows the disruption) and `rows` (a title and `**Row:** Name | text` rows: a use case, a quoted report).
  A `rows` card leaves the band in view. Consecutive cards are shown with `{ keep: true }` and `{ instant: true }`, so the page
  never flashes between them.
- **A box that explains two rows goes BESIDE them, not under them** (its arrows would cross the second outline), and a table whose
  rows are not neighbours is outlined once, as a whole.
- **A chart under the resting pointer shows its hover tooltip.** Hide it for the recording (`ready` in `control_tower/shots.mjs`).
- **Numbers shown in the product and numbers of the study are never in one shot.** The story screen shows the study; the product
  shows the project's own runs.
- **A text that an LLM did not produce is never shown as an LLM's answer.** While the answers are examples, the screen's own
  "Example" label is in the frame and the box says it again.
- **A shot that could not be tried is marked UNTESTED** in its `TO CHECK`, with what has to be true for it to work.

## Rules for every video

These come from the author's feedback on the Product-Level video. Each one was a mistake once; do not repeat it
in the next video. The code in `lib.mjs` and `build.mjs` already does the mechanical ones - the rest are yours.

### Highlights and text boxes (`callout`)

- **One rectangle per thing, never one across a gap.** Several targets (two risk figures, five table columns) each
  get their OWN rectangle, joined by a line to ONE shared text box. A single rectangle spanning the space between
  two charts, or covering a chart, is wrong. `callout([a, b, c], ...)` does this; do not pass a pre-merged rectangle.
- **Targets in the same area get ONE rectangle around the whole area** (a row of toolbar buttons, a grid of summary
  tiles, a set of chips, a field with its list) and ONE arrow. Only targets that are apart (two cards, two charts)
  get a rectangle each. `callout` does this when the targets are within 24px of each other.
- **Rectangles never overlap each other.**
- **Arrows never overlap or cross.** Where several reach the same side of the box they are spread along it. If
  the targets are stacked far apart (two parts of one card), put the box beside them (`side: "left"`), not above.
- **The pointer is never on what is highlighted.** `callout` moves it to the nearest clear spot.
- **The text box has no border, no coloured bar, a pale yellow fill (`#FFF7D6`) and only a faint shadow.** The red
  is for the rectangles and the lines, not the box.
- **Names of KPIs and buttons are bold in the box** (`**Single Source Risk**` in `script.md`), and the box title is
  larger (19px) than its text (16px) so it stands out.
- **One definition per line in a box.** Write a literal `\n` in `script.md` for a line break.
- **Do not cover what the box explains.** Use `side: "above"` when the numbers are below. The caption area at
  the bottom of the screen is kept free.
- **Explain the meaning of every number, not just the table.** For a table, one box per group of columns (what
  each measures), then one for the combined score and its thresholds.
- **Order: explanation, then its demo, immediately.** The Analytics button's box is followed straight away by the
  charts and tables it opens; only then the Map view button, and then the map. Never explain two features and
  demonstrate them later.
- **Every video opens with a cover and closes with a thank-you slide** (`**Card:**`, `**Layout:**`, `**People:**`,
  `**Contact:**`, `**Lab:**`, `**Corner:**` in `script.md`). The cover (`Layout: cover`): the red background with the
  white logo bar (SuReSuite, HWR Berlin, ACCURATE, EU), the topic name ("Product-Level Network") in smaller type
  and under it the question that is the idea of the video, in the largest type ("Which are the weakest nodes of
  our supply chain?"). Developer, supervisor, media support (Ngan Ho only) and the lab are in the LOWER RIGHT, small,
  at most a quarter of the slide's height. No contact and no acknowledgements on the cover (the contact is on the
  closing slide). The closing slide (`Layout: slide`) copies the author's own slide: logos (HWR,
  ACCURATE) top right, pale pink band with the red title, contact and lab below.
- **A toolbar is an overview first, then one shot per button**: the overview names all of them in one short box
  (nothing clicked); then for each button the explanation comes FIRST and the demo right after it (box, then
  click). Never one box across the toolbar.
- Box text: a title and one to three sentences, in the screen's own labels. The narrator does not read it. A
  hyphen `-`, never an em dash (`scriptfile.mjs` warns).

### The pointer

- **A shot starts where the previous shot's pointer ended.** `build.mjs` stores both in `cursor.json` and sets the
  start after the shot's set-up. Change how a shot ends and it tells you to record the next one again.
- It moves on a curved path with a little wobble and overshoot, and never jumps. Click what you highlight.

### The voice script (`script.md`)

- **Each video stands alone.** It must make sense to someone who has seen no other video: no "diving deeper", no
  "as we saw", no "in the next video".
- **The recording may be longer than the voice, never shorter.** The author speeds a video up later if needed.
- **The on-screen script** (`<video>_script.mp4`, made by `assemble`): no `[Voice NN]` label, ONE short line at a
  time with breaks where a speaker would pause, black and bold, no background box. It is rendered from
  `script.md`, so clips stay clean and a changed word needs no re-recording.
- **Show the result of a sum:** "3 + 6 + 4 = 13", never "3 + 6 + 4" alone.
- **Clicking an editor on a saved scenario or policy EDITS it for good.** The Lab saves every click at once (and so does the
  policies grid once signed in). When a video must click through the options (the 2 effects, the 5 recovery strategies), the
  shot puts everything back in a `finally`, so the object ends as it began, and its script entry says so under TO CHECK.
  Otherwise explain with boxes and outlines only, or click on a NEW scratch object the video itself creates (a scenario made
  from a stress test).
- **Every change of scenario or stage is a VISIBLE click.** Never do it in a shot's `setup` (that part is cut from the clip, so
  the new screen simply appears). In `run`: the pointer glides to the stage card or the scenario row, the card is outlined, it
  is clicked, and the new window is given 2 seconds before anything is explained (`goStage`, `pick` in the Lab shots).
- **A highlight never covers a control that is not being explained.** If the union of several fields would cover a neighbour
  (the Effect switch next to the node and duration fields), outline each field alone (`merge: false`). A row of a table is
  outlined with `pad: 0` or less, so the rectangle does not cover the header above it; keep the box off a line that matters
  (`side`, `gap`).
- **Explain every parameter a control asks for, and what it is for.** For each option say what it aims at and which fields
  it adds (Capacity reduction adds "Capacity lost"; each recovery strategy lists its own parameters and defaults).
- **A results page is explained section by section, and the pattern is shown on the weeks where it happens** (an outlined
  band over the chart, with `weekBand`): what the line is, what the band is, and what happened in the disruption.
- **A row or card that is far down is brought to the middle of the screen first** (`centre`), or its outline lands behind
  the footer bar.
- **Highlight the right thing.** A name can appear twice on a page (a graph node and a ranking row): pick the one
  inside the card you are explaining, never the first match, or the rectangle stretches across the page.
- **Write numbers as digits** in the voice and in boxes: `0.4`, `90 percent`, `24 nodes`, never "zero point four"
  or "twenty-four". (Idioms such as "one at a time" and the pronoun "one" stay as words.)
- Use the author's own words (terminology below). Do not invent new terms.
- The text lives in `script.md` only. Change a word there, `record` that shot, `assemble`.

### Recording

- **Record as the super user, in the GUEST organization**, so every screen is complete (the demo account cannot
  read the Nexus results). The credentials are environment variables for one command and are written to no file,
  chat or commit. `ensureAuth` switches to GUEST and picks the "Control Unit Supply Network" project (not the
  Large Network one).
- **Fix the page before filming it.** If a layout flaw makes the video awkward (a gap, a section pushed below the
  fold), change the page first. The analytics section now sits under the graph for that reason.
- **The Map view is a flat world map** (the author asked for it: every pin is in view and easy to locate; a globe
  hides the far side and crowds the rim). `MapView` sets `projection: 'mercator'`.
- The demo project is fictional: never record on a duplicate project.
- A shot that saves something (P13 creates a scenario) saves it for real. Say so before re-recording it.
- A shot is independent: fresh page, its own `setup` (cut from the clip), then `run`. Keep it that way.

### Resolution

The default is 1920x1080. For 2K, set `DEMO_SCALE` (1.3333333 gives 2560x1440, 2 gives 4K) before `record`:
`export DEMO_SCALE=1.3333333`. The browser window grows and the page is zoomed by the same factor, so the layout, the
highlights, the boxes and the cards look exactly as they do at 1080p, only sharper. (Chromium's video recorder ignores
display density, so asking for a denser 1080p window only pads the frame.) Record EVERY clip of a video at the same
scale: `assemble` joins clips of one size. A 2K take is slower to record, and the files are about 1.4 times bigger.

Dropdown lists, menus and popovers (Radix) are corrected in `lib.mjs`: the app places them in window pixels, which the zoom would multiply.

The Firm map shots (`P13B`, the lite map) click the biggest cluster through a development-only hook (`window.__suresuiteMap`, set by `MapView` only on the dev server), so they need `DEMO_URL` to be the dev server, not a build.

**Maps are the exception.** Mapbox does not survive the page zoom (its pins and popups come out small and misplaced, and
the right of the map is cut off), so a shot that draws a map says `scale: 1` in `shots.mjs`: it is recorded at 1080p and
scaled up to the video's size when it is encoded (those few seconds are a little softer). Do the same for any new
shot with a Mapbox map. Tested at 2K: search lists, dropdowns, the disruption dialog, the sidebar, the Lab charts.

### Files and what a rebuild needs

Committed: this folder's scripts (see the top). Not committed: `out/` and the recordings. To make a video again from a clean checkout:

1. **Tools.** Node 22, `npm i --no-save playwright` (tested with 1.65.1, Chromium build 1255), `npx playwright install chromium`,
   `sudo npx playwright install-deps chromium` (Linux/WSL), and a full `ffmpeg` with libx264 (tested with 6.1). None is a project
   dependency, on purpose.
2. **The app**, running (`npm run dev`), and `DEMO_URL` pointing at it. The Firm map shot clicks a cluster through a development-only
   hook, so it needs the dev server.
3. **The data** the shots read, all in the repository:
   - the demo project, loaded by `scripts/seed_demo_project.mjs` from `scripts/demo_project/dataset.json` (see its README);
   - the two observed-data files the Policies validation uploads: `scripts/demo_project/empirical/fill_rate_pct.csv` and
     `max_backlog_units.csv` (the shots read them by that path, relative to the repository root);
   - the logos the cover and closing slides print, from `public/`: `logo-lockup.png`, `logo.png` and `funding/` (HWR Berlin, ACCURATE, EU).
4. **App code the videos depend on**, which a shot cannot work without: `src/lib/graph/ringLayout.ts` (the Firm graph layout),
   `src/lib/network/firmMap.ts` (tiers and the lite map) and the Disruption dialog's firm lookup. If a video's screen looks different
   from its script, a change in the app is the usual cause: re-record that shot.
5. **A super user** for the signed-in shots (`DEMO_USER`, `DEMO_PASS` as environment variables: never in a file).
6. **For `control_tower/` only:** the story screen shots need nothing but the app (a production build served by `vite preview` is
   enough, no database). Its 4 product shots need the project that "Replay this quarter" creates, and a deployment with the
   Disruption Sentinel, the Network Cartographer and the Report Builder switched on and `DEMO_SOURCES_ENABLED=true`; the head of its
   `script.md` lists the steps.

Then `node scripts/demo_video/build.mjs <video> record all` and `assemble`.

## Terminology

Taken from the author's own example script. **Use these words; do not invent new ones.** Where the screen says
something different, the screen's label goes in the text box (so box and screen agree) and the author's word goes
in the voice-over.

| Use | Not | Where it comes from |
|---|---|---|
| **edges** (and **nodes**) | lanes, lines, arcs, links | the app's own Edges tile |
| **flow volume**, inbound and outbound flow volumes, node volumes | "flows", "throughput" | example script |
| **high volume** | naming the goods ("fasteners") when the point is volume | author's note |
| **Network Layer** / **Simulation Layer** | | example script |
| **Firm-Level Network**, **Product-Level Network**, **Process-Level Network** | "lens", "view" as a name | example script |
| **network graph** | "map" for the graph (the map is the **Map view**) | example script |
| the four key stages: **Suppliers, Materials, Products, and Customers** | "echelons" in the voice (the screen tile says *Echelons*) | example script |
| **Tier 1**, **Tier 2**, **Tier 3**; **direct partners**, **deep-tier suppliers** | | example script |
| **bill-of-materials** / **Bill of Materials** | "BOM" spoken | example script |
| **nexus materials** | | example script |
| **network centrality metrics** | "scores", "prominence" alone | example script |
| **structural dependencies**, **single-source nodes** | | example script |
| **vulnerable components and direct suppliers**, **vulnerabilities**, **critical nodes** | "weak link", "weak point" | example script |
| **disruption scenarios**, **what-if scenarios**, **disruption simulator** | | example script |
| **capacity reductions** or **operational delays** | | example script |
| **KPIs**: fill rates, revenue loss, time-to-recover | | example script |
| **geographic risk data** | | example script |
| **focal firm**, **final plant production** | | example script |
| **Simulation Center** / **Simulation Lab** | | interchangeable; the screen says *Simulation Lab* |

Where the screen differs: *operational delays* is **Lead-time delay** on screen, *capacity reductions* is
**Capacity reduction**, and the tables are **Network Science Metrics - Nexus Materials / Nexus Suppliers** with a
**Prominence** column. Keep the screen's label in the box, the author's word in the voice.

**What can be disrupted.** Only the plant or a supplier. A material cannot be disrupted: the supplier that provides
it is. Never say "disrupt a material" in a box or voice. The Nexus node prediction card's own wording ("each
supplier and supplied material disrupted alone") is kept as the card says it; the dialog is where it is stated.
