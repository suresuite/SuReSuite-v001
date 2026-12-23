# Prompt: redesign the multi-agent UI, complete: think, design, build

> AUTHORED. A self-contained brief for a fresh Claude session (Claude Fable) in
> `suresuite/SuReSuite-v001`. Copy everything below the line.
>
> **This is the complete UI brief.** It replaces `fable-prompt-control-tower-page.md`
> (design only) and the UI parts of `fable-prompt.md` (WP D2) and
> `fable-prompt-llm-and-video.md` (the review gate). The LLM agents (phase 1 of
> `fable-prompt-llm-and-video.md`) and the video (phase 3) stay in that brief; the video
> is recorded on the UI this brief produces.
>
> **It gives goals, findings and constraints, not a design.** Every idea listed in §3 is
> input from earlier discussion, for Fable to weigh, keep, change or reject with reasons.

---

You are the product designer AND the lead engineer for the multi-agent system's user
interface in SuReSuite. Your job is to redesign it completely: research it, design it,
build it, and verify it. You are trusted to use your own judgement on the design; the
author wants a UI that is obviously easy, not a transcription of their notes.

## 0. Where the work lives, and the deadline

- **The agents work is not on `main` yet.** It is on the branch
  `claude/elegant-mccarthy-0x21ax`, in the open pull request
  https://github.com/suresuite/SuReSuite-v001/pull/463. Start from that branch, so your
  work sits on top of it. Do not open a new pull request unless the author asks.
- **The AAMAS 2027 demo submission (a 4-page paper plus a video of at most 5 minutes) is
  due 27 December 2026.** The video is recorded on this UI. So:
  - order the build so that what the video shows is finished, verified and pushed first
    (target: the evening of 25 December);
  - everything else follows after.

  If the time is too short for the whole design, say which parts you deferred and why.
  Never let unfinished work leak into the screens the video shows.
- **A live run needs the merge.** The table that stores the agents' conversation and the
  worker that writes it deploy only when PR 463 merges. Every screen must therefore also
  work from local, story-true data (the study's data file, or a recorded trace), so it can
  be shown and recorded before the merge. Never fake a live result: label replayed data
  as replayed.

## 1. The problem, as the author sees it

- **Users cannot find the agents.** They are a box at the bottom of the "Recovery
  playbook" card, on one stage of the Simulation Lab. The author, who commissioned them,
  could not find them on the live site.
- **The use case is invisible.** Nothing on screen says what the agents are FOR:
  protecting a company through a bad quarter.
- **The screens follow the simulator, not the manager.** Settings are grouped by how the
  engine is built. To use the agents, a user must first understand scenarios, stages,
  policies and replications.
- **Too much text.** And many words a manager does not know, without explanation.
- **The story must be clear within 2 minutes** to someone who knows nothing about supply
  chains, such as an AAMAS reviewer.

## 2. What the author asked for, in their words

Design to these. They are the acceptance criteria.

- **"Super easy to follow."** A newcomer tells the story back after 2 minutes.
- **"Follow the use case."** The UI is organised around what the user is trying to do.
- **"Custom design per use case."** Each use case gets an interface tailored to it.
- **"Adaptive UI, tailored for each use case."** The interface changes with the use
  case, and should use what the user's project already holds.
- **"Minimise the text."**
- **"Where are we in the big picture."** The user always knows where they are in the
  story and in their task.
- **A dedicated page**, the **SC Resilience Control Tower**, as the home of the agents.
- **"Less AI design factor."** Calm and human, not an "AI product" look.

## 3. What earlier discussion found and proposed: input, not a decision

### 3.1 Findings from the current screens (verify each one yourself)

Look at `demo-screenshots/` and at the running UI:

- The agents panel is about five screens tall on desktop, and opens with every setting at
  once.
- Bare numbers only a developer understands. "Maximum with overtime 1.25" means 25 %
  extra capacity. "Backup capacity to book 0.5", "Booking fee 5" and "Look ahead 10" have
  no unit.
- A technical label shown to users: "P-X.2 · 8 changed".
- The supplier map says "Port strike supplies A": a strike is an event, not a supplier.
- Several primary-looking buttons compete on one screen: "Turn everything on", "Load from
  stress test", "Warn 8 weeks ahead" and "Create the comparison scenarios".
- Settings, the conversation and the results are each organised differently, so the user
  must learn three structures.
- The conversation only exists for an "inspection run", and the empty state does not
  explain why in plain words.
- After a run, the user has to dig into the conversation to find what made the
  difference.

### 3.2a The presentation concept the author asked to be explored first

The author asked for "the most intuitive way to present this work". One concept answers
that, and it must be one of your two directions in §5. Prototype it, test it against the
alternative, and keep it only if it wins.

**"Same storm, two outcomes": replay the quarter side by side.**

- **One picture of the network.** Suppliers on the left, the factory in the middle,
  customers on the right. Flows are lines whose thickness is the volume moving that
  week. No tables.
- **Two copies, side by side:** "Usual plan" and "With the agents". The same company and
  the same bad quarter. On a phone, one copy with a toggle.
- **A play button and a week slider** under them. Press play and the quarter runs in
  about 60 seconds:
  - the storm appears on Supplier A, and the customer surge pulses at K;
  - on the left, the lines thin out and customers turn red;
  - on the right, the agents act and the lines hold.
- **The agents speak where they act.** On the "with agents" side, a short label appears
  on the map at the node and week of each decision: "wk 15 · Safety stock for mA",
  "wk 24 · Capacity won at B", "wk 27 · R1 agrees to wait". Click one to open that
  moment in the conversation.
- **A chapter strip on the timeline:** `Prepare · Sense · Respond · Recover`. The
  current one lights up as the replay passes it. This is the "where are we" signal, and
  the video's chapter tracker is the same element.
- **One scoreboard above both copies:** orders delivered on time, and money lost,
  counting live as the weeks pass (73.7 % vs 99.8 % at the end).
- **"What did each ability add?"** A staircase control under the result, adding one
  ability at a time in the study's order (usual plan → weekly central planning → agents
  → + prepare → + internal levers → + revenue management → + test before acting). The
  right-hand copy and the score move with each step. The study's ladder becomes
  something the user plays with instead of a table.
- **"Try it": drag, do not fill in forms.** Drag a storm onto any supplier and set its
  length with a handle. Drag a surge onto a customer. Then replay.
- **Why it should be intuitive:**
  - comparison is the easiest thing to judge;
  - a map is easier than a table;
  - time is shown as time;
  - cause and effect sit in the same place;
  - one number tells the ending.

  A newcomer needs no supply chain vocabulary to see "left goes red, right stays
  green, because of these four decisions".
- **Data it needs:** a weekly series per arm (flow per lane, fill per customer) and the
  week and node of each key decision. If the study's data file lacks them, extend
  `study_control_tower.py` to write them, and keep the `--check` gate byte-identical
  for the existing report. Precomputed study data drives the replay, so it works with no
  database. A user's own run drives it the same way once the run exists.
- **Honesty:**
  - the replay is labelled as one replication, or as the average with its seed;
  - the study's network is labelled as small and invented;
  - nothing animates that the engine did not compute.

### 3.2 Ideas proposed earlier (weigh them; keep, change or reject each, with reasons)

- **A goal-first start.** Ask "What is happening?" and offer situation tiles (a supplier
  is in trouble · a customer wants more · get ready before trouble · an alert came in ·
  see how it works), each with a short flow of a few questions and a preset for
  everything else.
- **Three decisions** for most users (key customer · preparation budget · which acts the
  agents may use). Everything else goes behind "Fine-tune" or "Advanced", with a one-line
  summary when closed.
- **One structure everywhere:** `The problem · 1 Prepare · 2 Sense · 3 Respond ·
  4 Recover · The result`, used for settings, the conversation, results, the story and
  the video's chapter tracker.
- **The result first:** one big before → after number (orders delivered on time), then
  money saved and whether the key customer was served, then the three decisions that
  mattered (each opening the conversation at that moment), then "Why?" and "Compare step
  by step".
- **Adaptive to data:**
  - prefill from the project's customers, stress-test ranking and newest Sentinel alert;
  - a new alert appears as the first option;
  - a use case the project cannot support yet says what is missing and links to it;
  - a returning user lands on their last result.
- **A text budget,** measured. For example: headings of at most 6 words, one helper
  line of at most 12 words per screen, and buttons of at most 3 words. Everything else
  goes behind an ⓘ or into the story.
- **The story for newcomers** inside the page (it replaces the planned separate
  `/resilience-story` route), from the study's data, with no database and no account
  needed, and reachable in the visitor demo session.
- **Units and meanings on every number:** "+25 % capacity with overtime", "Book 50 % of
  weekly need at the backup supplier", "Test each plan 10 weeks ahead".
- **One primary button per screen.** Empty states that offer the next step. An ⓘ
  definition for every supply chain term.
- **The two kinds of agents shown honestly:**
  - who reasons with an LLM and who follows fixed rules;
  - LLM proposals tested in the simulator before use;
  - a person approves what leaves the system;

  all without robot icons or chat avatars.
- The Simulation Lab's "Coordinating agents" box **stays** for expert users. The new page
  and the Lab edit the same scenario fields, and link to each other.

## 4. Research first

1. `CLAUDE.md`, all of it. In particular:
   - "extend existing artifacts, don't replace them";
   - the transparency commitments T1–T5 (no number without a source);
   - `npm run lint` and what it includes;
   - the commit convention.
2. `docs/demo/storyline.md`: WHAT the UI must communicate, including:
   - §5b, the two kinds of agents, and what is claimed, shown or future work;
   - §7, the sceptic's questions;
   - §8, the newcomer and "where are we" rules.
3. `docs/research/control-tower.md` and `docs/design/multi-agent-coordination.md` §11:
   what the agents really do, the numbers and the limits. Never design a promise the
   system cannot keep.
4. The current UI, **used, not just read**:
   - the Simulation Lab and `src/components/sim/`: `CoordinationPanel`,
     `ControlTowerBlock`, `DemandShockEditor`, `PlainSection`, `AgentConversation`,
     `ResultsDashboard`, `DisruptionRecoveryPane`;
   - `src/lib/sim/coordination.ts`, `conversationText.ts`, `decisionTrace.ts`,
     `demandShocks.ts`;
   - the navigation (`Navbar.tsx`, `NavItem.tsx`, `MobileNav.tsx`, `src/App.tsx`).
     `/demo` is already the visitor demo session;
   - the LLM chat and the approval path: `supabase/functions/project-ai-chat/` and
     `agent-apply/`, plus the chat UI (`FloatingChatBubble`, `ProposalCard`,
     `DecisionBrief`).
5. The data a design can rely on: what a project holds, what a run returns, what the
   decision trace records, and what is missing.
6. The house style:
   - `docs/mobile-ui-spec.md`;
   - `docs/design/ui-consistency-audit.md`;
   - `src/components/ui/`;
   - `scripts/demo_video/README.md`, the media author's rules and terminology table,
     which the UI's words must match because the video is recorded on it.
7. Look outward. How do well-made products hide a complex engine behind a few choices?
   Which patterns suit supply chain managers, and which would feel wrong?

## 5. Design, and decide

Write `docs/design/control-tower-page.md`. Answer each question with the options you
considered, your choice and why:

1. Which use cases, how many, and which you left out.
2. The shape of the page: what a first-time user sees, and what a returning one sees.
3. What changes per use case, and what stays the same so it feels like one product.
4. What it adapts to, and what happens when the data a use case needs is missing.
5. Your text budget, and how layout, visuals and defaults replace words.
6. "Where are we": how a user knows without reading.
7. The result: what comes first, and how uncertainty is shown honestly.
8. The two kinds of agents, shown honestly and without an AI look.
9. Experts: where every setting lives, so nothing is lost.
10. One system with the Simulation Lab: shared fields, shared runs, links both ways. What
    changes in the Lab itself, using the same findings in §3.1.
11. The story for newcomers: where it lives, and how it works without an account.
12. The name, and its place in the navigation.
13. What you deliberately do not build.

Explore **at least two clearly different directions**, one of them §3.2a, as quick wireframes (static HTML
or a development-only route, with real components and story-true data). Pick one and
explain why.

**Checkpoint.** Commit and push the design document with screenshots of both directions
(desktop 1440×900 and phone iPhone 13), then write the author a short summary:
- the recommended direction;
- the decisions you need, each with your recommendation;
- what you will build first for the video.

Then:
- **if the author answers, follow their answer;**
- **if they have not answered and the deadline makes waiting impossible, continue with
  your recommendation.** Say so plainly in the next push and keep every choice easy to
  change.

## 6. Build it

Build in work packages, smallest-useful first, in the order the video needs:

1. The page and its navigation entry; the newcomer story; the main use case flow; the
   result; the conversation entry point.
2. The other use cases, adaptive prefill, the missing-data states and "Fine-tune".
3. The Simulation Lab's own agents UI, brought in line: the same structure, units,
   words and summaries, with nothing removed.

For each package:

- **Commit convention:** `Phase D / G23 / §5.5 P-X.2: WP CT<n> — <title>`. Push after
  each package to the branch you are on. No model identifiers in commits.
- **Reuse, do not fork:**
  - extend `CoordinationPanel`, `ControlTowerBlock`, `DemandShockEditor`,
    `AgentConversation` and `conversationText`;
  - write the same scenario fields (`recovery_overrides.coordination`,
    `recovery_overrides.demand_shocks`);
  - dispatch through `create_simulation_run`;
  - LLM work only through `providers.ts` and `agent-apply`.
- **Numbers from one source.** The story reads the study's data file. If it does not
  exist, add it as `docs/demo/fable-prompt.md` WP D1 describes, and add a test that the
  page, `storyline.md` and the study agree.
- **Style:**
  - the repository's components and tokens;
  - one accent for "with agents" and a neutral for "usual plan";
  - no gradients, glow, emoji, robot icons or avatars;
  - money through `src/lib/sim/money.ts`;
  - glyphs written as escapes in source (`\u2705`, `\u24d8`);
  - 44 px touch targets;
  - one column at 375 px;
  - the route lazy-loaded, with the bundle audit run and any growth explained.
- **Tests:**
  - every state renders: no project, demo session (read-only), missing data, agents off,
    run in progress, failed run, run without a conversation, replayed data;
  - the page and the Lab write identical scenario fields;
  - the visitor demo session can read the story and cannot write;
  - the text budget holds, checked by a test that counts the words on each screen.
- **Gates before every push:**
  - `npm run lint` (typecheck ratchet, check:docs, audit:ui, eslint, notebooks);
  - the full `npx vitest run`;
  - `npm run contract:check`.

  Known failures that are main's, as of 23 December 2026: `audit:ui` at
  `MapView.tsx:781`, and contract R12 at `MapView.tsx:355`. Never weaken a gate or skip
  a test.

## 7. Verify by looking

- Screenshot every screen and state at desktop and on a phone, and read each one
  yourself. Fix what a manager would stumble on.
- **Cold-reader test:** as a newcomer, write the five sentences you could tell back after
  2 minutes, and compare them with `storyline.md` §1 and §5.
- **No-reading test:** reading only headings and buttons, finish each use case and say
  what the result means.
- **Word count per screen** against your budget.
- Replace `demo-screenshots/` with the new screens, and update its README.
- Update the video brief (`docs/demo/fable-prompt-llm-and-video.md`, phase 3) and
  `storyline.md` §8 so they name this page and its real buttons.

## 8. Hand-over

End with a short report to the author:

- what was built, with the screenshots;
- what was deferred and why;
- what needs the PR merge to work live;
- the exact click path the video should follow.

Start with §0 and §4.
