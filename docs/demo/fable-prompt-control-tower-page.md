# Prompt: design the SC Resilience Control Tower page

> AUTHORED. A self-contained brief for a fresh Claude session (Claude Fable) in
> `suresuite/SuReSuite-v001`. Copy everything below the line. **This is a design task
> first:** think, research the code, design, show the author, and build only after the
> author approves. Where it overlaps `docs/demo/fable-prompt.md` (WP D2, the story screen)
> or `docs/demo/fable-prompt-llm-and-video.md`, this page replaces the separate
> `/resilience-story` route: the story becomes one tab of this page.

---

You are designing a new page in SuReSuite: the **SC Resilience Control Tower**, the home
of the multi-agent system. Today the agents are a box at the bottom of the "Recovery
playbook" card in the Simulation Lab. A user who does not already know it is there never
finds it, and nothing on screen says what the agents are FOR. This page fixes both. It is
also where the AAMAS 2027 demonstration happens: the 4-minute video is recorded on it,
and the live demo is given from it.

Think like the product designer and the lead engineer of this feature at once. Your first
deliverable is a **design**, not code. Take the time to get it right: the author will
review it before anything is built.

## 0. Understand before you design

Read, in this order:

1. `CLAUDE.md`, all of it. In particular:
   - "extend existing artifacts, don't replace them";
   - the transparency commitments T1–T5: no number without a source, substitution
     visible, publish blind spots, reproducible or not published;
   - how `npm run lint` works, including `audit:ui`;
   - the commit convention.
2. `docs/demo/storyline.md`: the story and the business use case. **It is the authority
   for what the page says.** Pay special attention to:
   - §2, the business problem;
   - §5, the four acts;
   - §5b, the two kinds of agents and what is claimed, shown or future work;
   - §7, the sceptic's questions;
   - §8, what the UI must show, the opening for newcomers, and "where are we".
3. `docs/research/control-tower.md`: the study and every number.
4. `docs/design/multi-agent-coordination.md` §11: roster v2, levers, the rehearsal
   harness, and the known limits.
5. `docs/design/next-gen-platform-design.md`: §2.2 (preserved assets, which must not
   break), §13 (roadmap) and the P-X.2 catalog row.
6. **The UI that exists today.** Run the app or a preview and look at each screen, as
   well as reading the code:
   - `src/pages/SimulationLab.tsx`: the stages, scenarios, run dispatch, `ladderArms` and
     `buildLadder`.
   - `src/components/sim/DisruptionRecoveryPane.tsx`: where the agents panel and the
     demand-change editor are mounted.
   - `CoordinationPanel.tsx`, `ControlTowerBlock.tsx`, `DemandShockEditor.tsx`,
     `PlainSection.tsx`, `AgentConversation.tsx`, `ResultsDashboard.tsx`.
   - `src/lib/sim/coordination.ts`, `conversationText.ts`, `decisionTrace.ts`,
     `demandShocks.ts`.
   - The navigation: `src/components/Navbar.tsx`, `NavItem.tsx`, `MobileNav.tsx`,
     `src/App.tsx`. `/demo` is the visitor demo session (`src/pages/DemoEntry.tsx`,
     `src/lib/demo/demoSession.ts`), so do not take that route.
   - The LLM agents: `supabase/functions/project-ai-chat/` (`agentTurn.ts`,
     `sentinelTools.ts`, `cartographerTools.ts`, `providers.ts`) and the human-approval
     path `supabase/functions/agent-apply/`.
   - `demo-screenshots/`: what the current UI looks like, and the first set of rough
     edges that were fixed.
7. **The design rules:**
   - `docs/mobile-ui-spec.md`;
   - `docs/design/ui-consistency-audit.md`;
   - `src/components/ui/`, the components to use;
   - `scripts/demo_video/README.md`: the media author's rules and terminology, which the
     page must match because the video is recorded on it.

## 1. Who the page is for

Design for these people, in this order of importance. Write a short journey for each:
what they arrive wanting, what they do, and what they leave with.

| Person | Arrives with | Must leave with |
|---|---|---|
| **A supply chain manager** with no time | "Can this protect us in a bad quarter?" | The answer for their own company, in numbers, with the reasons |
| **A first-time visitor** (an AAMAS reviewer, a manager from another field) who knows nothing about supply chains | Curiosity, 2 minutes | The story told back in five sentences: the problem, the four acts, the result |
| **A planner or analyst** | A specific what-if to test | A comparison of scenarios they trust, and every setting within reach |
| **A risk manager** | A real alert from the Disruption Sentinel | "What would the agents do?", before it happens |

The **2-minute test** applies to the page: someone with no supply chain background, who
spends 2 minutes on it, can tell the story back.

## 2a. The author's design direction: binding

**Easy beats complete.** The page is built around use cases, not around the simulator.
Each use case gets its own short, custom flow. The interface adapts to the use case and to
the project's data. Text is kept to a minimum. Treat each of the following as a
requirement.

**1. Start from the situation, in tiles.** The first screen asks one question,
*"What is happening?"*, and offers a few large tiles, one per use case. For example:

| Tile | Use case | The flow asks only |
|---|---|---|
| **A supplier is in trouble** | Supply disruption | Which supplier? For how long? |
| **A customer wants more** | Demand surge | Which customer, which product? How much more, from when? |
| **Get ready before trouble** | Preparedness | How much may we spend? Who is our key customer? |
| **An alert came in** | A Disruption Sentinel alert | Nothing: it is prefilled from the alert. Confirm and run |
| **See how it works** | The story, for newcomers | Nothing: play it |

Choose the final set yourself, at most five tiles, and justify it against the journeys in
§1.

**2. One question per screen, three screens at most before the result.** Each screen
has:
- one question as its heading;
- the one or two inputs it needs, as visual controls (a supplier picked on the network
  picture or from a short list, a weeks slider, a % slider, a € field);
- one primary button;
- step dots.

Everything else is decided for the user by a sensible preset for that use case: the
agents on, the right levers, the warnings and the key customer. The user can always change
it, but never has to.

**3. Adaptive to the use case.** Each flow shows only the inputs, agents and results that
matter to its case:
- The supplier case highlights the supplier on the network and shows Respond and Recover.
- The demand case shows the customer and the demand line, and leads with Sense and
  Recover.
- The preparedness case shows "what to protect first" and the budget, and compares a calm
  quarter with a bad one.

The same component library underneath, a different arrangement on top.

**4. Adaptive to the project's data.**
- Prefill from what the project already has: its customers, its stress-test ranking, the
  newest Sentinel alert. A new alert appears as the first tile ("Strike near Supplier A:
  test it").
- A tile the project cannot support yet (no customers, no stress test) says in a few words
  what is missing and links to where to add it. It is never a dead end.
- A returning user lands on their last result, with "Test something else".

**5. One result template for every use case.** In this order:
1. One big before → after number: orders delivered on time.
2. Money saved, and whether the key customer was served.
3. The 3 decisions that mattered, as short cards (week, agent, one line). Each opens the
   conversation at that moment.
4. Two buttons, nothing else: **Why?** (the conversation, or the LLM "why?" answer) and
   **Compare step by step**.

Show results as visuals first (bars, a before/after line), numbers second, sentences
last.

**6. A text budget.** Count it.
- A heading is at most 6 words.
- A helper line is at most 12 words, and there is at most one per screen.
- Buttons are verbs, at most 3 words.
- Every explanation beyond that sits behind an ⓘ (written `\u24d8` in source) or in the
  "See how it works" story.
- No paragraphs anywhere except the story tile.

If a screen needs more words to be understood, the screen is wrong, not the budget.

**7. Experts get one door.** A single "Fine-tune" link on the result opens the full
settings, the existing `CoordinationPanel` with risk warnings and the supplier map, in a
drawer or side panel. It never appears in the main flow.

**8. "Where are we", without words.** The step dots during a flow. On the result and in
the story, the chapter tracker (`Prepare · Sense · Respond · Recover`) with the acts that
mattered for this use case filled in.

**9. Design quality.** It must feel calm and obvious, like a well-made consumer app, and
not like an admin panel or an "AI product":
- generous space and large touch targets;
- one accent colour;
- the repository's components and tokens;
- no gradients, glow, emoji, robot icons or chat avatars.

Each screen must work on a phone at 375 px first, then scale up.

## 2. What the page must do

These are requirements. HOW to meet them is your design.

1. **Explain the use case first.** Who it is for, the problem (warnings arrive late,
   protection money goes to the wrong parts, departments act alone, plans are not
   tested), and what the agents do, in plain words. Every supply chain term is explained
   the first time it appears.
2. **Tell the story** (`storyline.md` §3–§7): the quarter, what is lost without help, the
   four acts with the agents' key messages, the result, and the sceptic's answers. It
   reads from the study's data, so it works **without the database and without an
   account**. It must be reachable in the visitor demo session.
3. **Let a user try it on their own project, goal first.** Start with "what do you want
   to test?" (a supplier stops, a customer orders more, or both), not with settings.
   Then:
   - the few decisions that matter (key customer, preparation budget, which acts the
     agents may use);
   - run;
   - a result card that leads with the outcome (orders delivered before and after, money
     saved, the decisions that mattered);
   - then the conversation behind it, and the step-by-step comparison.
4. **Keep every setting within reach for experts,** without showing them to everyone:
   - the full agents settings;
   - the risk warnings and the supplier map, with "Load from Disruption Sentinel" and
     "Load from Network Cartographer";
   - the LLM agents' recorded reasoning, once it exists.
5. **Show the two kinds of agents honestly** (`storyline.md` §5b): which agents reason
   with an LLM and which follow fixed rules, that every LLM proposal is tested in the
   simulator before use, and that a person approves what leaves the system. Never
   present a rule-based number as an LLM's.
6. **Always say where the user is in the big picture.** Use the same structure
   everywhere on the page: `The problem · 1 Prepare · 2 Sense · 3 Respond · 4 Recover ·
   The result`, the same chapter tracker the video uses (`storyline.md` §8). Settings,
   conversation and results are all organised by these acts.
7. **Be one system with the Simulation Lab, not a copy.** The page edits the SAME
   scenario fields (`recovery_overrides.coordination`, `recovery_overrides.demand_shocks`)
   through the same components, and runs go through the SAME dispatch
   (`create_simulation_run`). The Lab's "Coordinating agents" box stays. Decide how the
   two link to each other, in both directions.
8. **Every number has a source** (T1–T4): the study's version, seed and replications on
   the story tab; the run, engine and dataset on a result; "a small invented network"
   wherever the study's numbers appear.

## 3. Design questions to answer, with your reasoning

Do not skip any. For each, give the options you considered, your choice and why.

1. **Name and place.** "SC Resilience Control Tower" is the working name.
   - Is that the right label for the menu, the page title and the URL (`/control-tower`
     is the proposal)?
   - Where in the left menu does it go? Next to Simulation Lab, or in a group of its own?
   - How does a business user find it from Getting Started?
2. **Structure.** §2a decides the shape: tiles, then short flows per use case, then one
   result template. Answer how the tiles, flows, result, story and "Fine-tune" fit
   together and link to each other. Earlier ideas proposed three parts
   are proposed (the story · try it · settings). Is that right? What does a returning
   user land on, compared with a first-time one?
3. **The first screen.** What exactly does a person see in the first 5 seconds, with no
   scroll, on desktop and on a phone?
4. **The goal-first flow.**
   - What are the starting choices?
   - What does each one fill in: events, warnings, agents on, key customer?
   - How many steps, and what if the project has no customers marked, no stress test,
     or no Sentinel alert?
5. **The result card.** Which numbers, in which order, against which baseline? How do
   the "three decisions that mattered" get chosen from the trace? How does it say when
   a result is uncertain (overlapping intervals)?
6. **The conversation.** Reuse `AgentConversation` filtered by act, or something new
   built on it? How do the LLM agents' messages differ visually, without a robot icon or
   an "AI look"?
7. **The comparison.** Where does "compare step by step" live? How are the seven
   scenarios shown when they finish? How does a user tell which scenarios the comparison
   created?
8. **The LLM agents.** Where do the Sentinel alert, the "why?" chat, the escalation and
   the run brief appear? Reuse the existing chat panel (`FloatingChatBubble`,
   `ProposalCard`, `DecisionBrief`) rather than building a second chat.
9. **States.** Design every state:
   - no project, or the visitor demo session (read-only);
   - a project without the data the agents need;
   - agents off;
   - a run in progress;
   - a run that failed;
   - a run without a conversation (not an inspection run);
   - the study tab when its JSON is missing.
10. **Mobile.** One column at 375 px, 44 px hit targets, and where the chapter tracker
    goes on a phone.
11. **Access.** Who may see, edit and run (the project roles in CLAUDE.md
    `subtractive-delegation`)? What does the visitor demo session allow?
12. **What NOT to build.** What would make the page heavier without helping the four
    people in §1? Name it and leave it out.

## 4. What to deliver (design phase)

1. **`docs/design/control-tower-page.md`**, the design document:
   - the purpose and the four journeys;
   - the information architecture (a simple diagram);
   - every screen and state, in words;
   - your answers to §3;
   - the data each element reads, and from where (study JSON, scenario fields, run
     results, decision trace, LLM recordings);
   - the reuse map: which existing components and functions it uses, and what is new;
   - the accessibility and mobile notes;
   - the risks;
   - the build plan as work packages with estimates.

   Add a row to the work-package table in `docs/design/multi-agent-coordination.md` §11,
   and add a link from `storyline.md` §8.
2. **Wireframes you can show**, made the cheap way. A throwaway prototype route behind a
   development-only flag, or static HTML in `docs/design/control-tower-wireframes/`,
   using the app's real components and tokens and fake but story-true data (the study's
   numbers). Take screenshots at desktop (1440×900) and phone (iPhone 13) of every main
   screen and state, and put them in the design doc. Low fidelity is fine; the reading
   order, the words and the hierarchy must be final-quality.
3. **The words**, within §2a's text budget, with a word count per screen. Every
   heading, button, empty state and explanation, written out, in
   plain language, using the terminology table in `scripts/demo_video/README.md`. Words
   decide whether a page is easy; they are not a later polish step.
4. **The "no reading" test.** For each use case, show the flow's screens to yourself as
   someone in a hurry who reads only headings and buttons. Can they finish it, and say
   what the result means? If not, simplify the screen rather than adding words.
5. **The cold-reader check.** Read your wireframes as the first-time visitor in §1, and
   write down the five sentences you could tell back after 2 minutes. If they do not
   match `storyline.md` §1 and §5, fix the design.

Then **stop**, commit and push the design, and ask the author to review it. List the
decisions you need from them, each with your recommendation. Build nothing beyond the
wireframes until they reply.

## 5. After approval: build it

When the author approves (with their changes applied):

- Build the page as the design says, in the work packages it defines.
- Commit convention: `Phase D / G23 / §5.5 P-X.2: WP CT<n> — <title>`. Push after each
  package. No pull request unless asked. No model identifiers in commits.
- **Reuse, do not fork:**
  - `CoordinationPanel`, `ControlTowerBlock`, `DemandShockEditor`, `AgentConversation`
    and `conversationText` are extended, not copied;
  - scenarios are created and runs dispatched through the existing paths;
  - LLM work goes through `providers.ts` and `agent-apply` only.
- **Numbers from one source.** The story tab reads the study's data file. If that file
  does not exist yet, build it as `docs/demo/fable-prompt.md` WP D1 describes, and add
  the test that the page, `storyline.md` and the study agree.
- **Design rules:**
  - plain words;
  - the repository's own components and tokens;
  - no gradients, glow, emoji, robot icons or chat avatars;
  - one accent for "with agents" and a neutral for "usual plan";
  - money through `src/lib/sim/money.ts`;
  - glyphs written as escapes in source (`\u2705`);
  - 44 px hit targets on mobile;
  - the route lazy-loaded, with the bundle audit run and any growth explained.
- **Gates before every push:**
  - `npm run lint` (typecheck ratchet, check:docs, audit:ui, eslint, notebooks);
  - `npx vitest run` (full);
  - `npm run contract:check`.

  Known failures that are main's, as of 2026-12-22: `audit:ui` at `MapView.tsx:781`
  and contract R12 at `MapView.tsx:355`. Never weaken a gate or skip a test.
- **Tests:**
  - every state in §3.9 renders;
  - the page and the Lab write the same scenario fields;
  - the story tab's numbers equal the study's;
  - the visitor demo session can open the story read-only and cannot write.
- **Verify by looking.** Screenshots of every screen and state at desktop and phone,
  read by you. Repeat the cold-reader check on the built page. Fix what a manager would
  stumble on.
- When it is built, the video brief (`docs/demo/fable-prompt-llm-and-video.md`, phase 3)
  records on this page. Update that brief and `docs/demo/fable-prompt.md` so neither
  still names a separate `/resilience-story` route.

Start with §0.
