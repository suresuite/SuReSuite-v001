# Prompt: think about and design the SC Resilience Control Tower page

> **SUPERSEDED by `docs/demo/fable-prompt-ui-redesign.md`**, the complete brief
> (design, build and verify). Kept for its history; use the new one.

> AUTHORED. A self-contained brief for a fresh Claude session (Claude Fable) in
> `suresuite/SuReSuite-v001`. Copy everything below the line.
>
> **This brief states the goals, the users and the constraints. It does NOT give a
> design.** The design is Fable's to think through and propose. Any sketch in earlier
> documents (`docs/demo/fable-prompt.md` WP D2, `storyline.md` §8) is input to weigh,
> not a decision. This page replaces the separate `/resilience-story` route planned
> there.

---

You are the product designer for a new page in SuReSuite: the **SC Resilience Control
Tower**, the home of the multi-agent system (MAS). Your job in this session is to
**think, research and design**, and then to show the author a design they can judge. You
build nothing beyond throwaway wireframes until the author approves.

Take your time. Explore more than one direction before you choose. The author wants your
judgement, not a transcription of their notes.

## 1. The problem

The agents work, and the results are strong (`docs/research/control-tower.md`). But
users cannot find them, and do not understand what they are for:

- Today the agents are a box at the bottom of the "Recovery playbook" card in the
  Simulation Lab.
- To use them, a user has to understand scenarios, stages, policy settings and
  replications first.
- The screens are organised the way the simulator is built, not the way a manager
  thinks about a problem.
- There is a lot of text.

The page must also carry the AAMAS 2027 demonstration: the 4-minute video is recorded on
it, and the live demo is given from it.

## 2. What the author asked for

These are the author's own words and goals. Design to them:

- **Easy above all.** "Super easy to follow." A person with no supply chain background
  understands the story after 2 minutes on the page.
- **Built around use cases.** The page follows what the user is trying to do, not the
  simulator's structure.
- **A custom design per use case.** Each use case gets an interface tailored to it.
- **Adaptive.** The interface changes to fit the use case, and should fit the user's
  project and data.
- **Minimal text.**
- **The big picture always visible.** The user always knows where they are in the story
  and in the use case.

## 3. Who uses it

Find out for yourself who the page is for and what each person needs. Start from these
four and change the list if your research says so:

- a supply chain manager with little time;
- a first-time visitor, such as an AAMAS reviewer, who knows nothing about supply chains;
- a planner or analyst testing a specific what-if;
- a risk manager who has just received a real alert.

## 4. Research before you design

Read and look; do not skim.

1. `CLAUDE.md`, including "extend existing artifacts, don't replace them" and the
   transparency commitments T1–T5 (every displayed number has a source).
2. `docs/demo/storyline.md`: the story, the business use case, the two kinds of agents
   (§5b: what is claimed, shown and future work), and the sceptic's questions. It is the
   authority for WHAT the page communicates. How it communicates is yours.
3. `docs/research/control-tower.md` and `docs/design/multi-agent-coordination.md` §11:
   what the agents can actually do, the numbers and the known limits. Never design a
   promise the system cannot keep.
4. **The current UI, used rather than read:**
   - the Simulation Lab and its components (`src/pages/SimulationLab.tsx`,
     `src/components/sim/`: `CoordinationPanel`, `ControlTowerBlock`,
     `DemandShockEditor`, `AgentConversation`, `ResultsDashboard`);
   - the screenshots in `demo-screenshots/`;
   - the LLM agents and the human-approval path (`supabase/functions/project-ai-chat/`,
     `supabase/functions/agent-apply/`);
   - the navigation (`src/components/Navbar.tsx`, `MobileNav.tsx`, `src/App.tsx`).
     `/demo` is already taken by the visitor demo session.

   Note what confuses you. It will confuse a manager more.
5. **The data a design can count on:** what a typical project holds (customers, a
   stress-test ranking, Disruption Sentinel alerts, the network), what a run returns,
   what the decision trace records, and what is missing. An adaptive design is only as
   good as the data it adapts to.
6. **The rules and the house style:**
   - `docs/mobile-ui-spec.md`;
   - `docs/design/ui-consistency-audit.md`;
   - `src/components/ui/`;
   - `scripts/demo_video/README.md`: the media author's rules and terminology, which the
     video recorded on this page will follow.
7. **Look outward.** How do good products make a complex system feel simple? Think of
   control towers, planning tools, and consumer apps that hide a complex engine behind
   a few choices. What patterns fit here, and which would be wrong for this audience?

## 5. Questions you must answer

Answer each with the options you considered, your choice and your reasons:

1. **The use cases.** Which situations does this page serve? How many? How did you
   decide? Which did you leave out?
2. **The shape.** How is the page organised: by use case, by step, by story act, or
   something else? What does a first-time user see, and what does a returning one see?
3. **"Tailored per use case".** What changes between use cases (inputs, visuals, which
   agents and results are shown), and what stays the same so the page still feels like
   one product?
4. **"Adaptive".** To what does it adapt: the use case, the project's data, the user's
   role, the user's experience? What happens when the data a use case needs is missing?
5. **"Minimal text".** How do you replace words with layout, visuals and defaults? Set
   yourself a measurable text budget and keep it.
6. **"Where are we".** How does a user always know where they are in the story and in
   their task, without reading?
7. **The result.** What does a user need to see first after a run, and what can wait?
   How is uncertainty shown honestly?
8. **The two kinds of agents.** How does the page show which agents reason with an LLM
   and which follow rules, and that LLM proposals are tested and approved by a person,
   without an "AI product" look?
9. **Experts.** Where do the full settings live, so experts lose nothing and newcomers
   never see them?
10. **One system with the Simulation Lab.** How does the page share scenarios,
    settings, runs and results with the Lab instead of copying them? How do the two link
    to each other?
11. **The story for newcomers.** Where does the explanation of the use case and the
    study live? It must work without the database and without an account, including in
    the visitor demo session.
12. **Name and place.** Is "SC Resilience Control Tower" the right name for the menu
    and the page? Where does it go in the navigation?
13. **What NOT to build.** What did you leave out on purpose, and why?

## 6. Constraints, which are not up for redesign

- **Reuse the engine paths.** The page writes the same scenario fields
  (`recovery_overrides.coordination`, `recovery_overrides.demand_shocks`) and dispatches
  runs through the same path (`create_simulation_run`) as the Simulation Lab. LLM work
  goes through `providers.ts` and `agent-apply` only.
- **Honesty.**
  - Every number has a source.
  - Study numbers are labelled as coming from a small invented network.
  - A rule-based result is never presented as an LLM's.
  - Nothing promises what `storyline.md` §5b lists as future work.
- **Mobile.** It works at 375 px, with 44 px touch targets.
- **Style.**
  - The repository's own components and tokens.
  - No gradients, glow, emoji, robot icons or chat avatars.
  - Money through `src/lib/sim/money.ts`.
  - Glyphs written as escapes in source (`\u2705`).

## 7. What to deliver, then stop

1. **`docs/design/control-tower-page.md`**, containing:
   - the users and their journeys;
   - your answers to §5, including the directions you rejected and why;
   - the information architecture;
   - every screen and state, in words;
   - the data each element needs and where it comes from;
   - which existing components you reuse;
   - the risks;
   - a build plan in work packages.
2. **At least two clearly different design directions**, explored as rough wireframes,
   and your recommendation between them with reasons.
3. **Wireframes of the recommended direction**, using the app's real components and
   tokens and story-true data:
   - every main screen and every important state;
   - screenshots at desktop (1440×900) and phone (iPhone 13);
   - final-quality words, with a word count per screen;
   - made cheaply: static HTML in `docs/design/control-tower-wireframes/`, or a
     development-only prototype route.
4. **Two tests on your own design, written up honestly:**
   - **Cold reader:** as a newcomer, what five sentences could you tell back after 2
     minutes? Compare them with `storyline.md` §1 and §5.
   - **No reading:** reading only headings and buttons, can you finish each use case and
     say what the result means?

   Change the design until both pass.
5. **The decisions you need from the author**, each with your recommendation.

Commit with `Phase D / G23 / §5.5 P-X.2: WP CT0 — Control Tower page design`, push to
the working branch, and **stop**. Do not build the page until the author has reviewed it.
No pull request. No model identifiers in commits.

## 8. After approval

When the author approves, build the page in the work packages your design defines:

- Commit as `WP CT<n>`.
- Before every push, run:
  - `npm run lint` (typecheck ratchet, check:docs, audit:ui, eslint);
  - the full `npx vitest run`;
  - `npm run contract:check`.

  The known failures that are main's are `audit:ui` at `MapView.tsx:781` and contract
  R12 at `MapView.tsx:355`. Never weaken a gate or skip a test.
- Write tests for every state, for the shared scenario fields, and for "the page's
  numbers equal the study's".
- Screenshot every screen at desktop and phone size and read them yourself.
- Then update the video brief (`docs/demo/fable-prompt-llm-and-video.md`, phase 3) to
  record on this page.

Start with §4.
