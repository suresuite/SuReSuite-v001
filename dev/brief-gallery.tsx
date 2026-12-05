/**
 * The Decision Brief review gallery (ai-agents.md §30.6) — every fixture, at
 * the page's reading width and inside a 390px phone column, and the three
 * parts COMPOSED in the real surfaces over a scripted thread.
 *
 *   npx vite --port 5199 --strictPort   →   /dev/brief-gallery.html
 *   ?only=<fixture>          one hand-written brief in the page's reading
 *                            column, at whatever width the viewport is — which
 *                            is how a real phone-width screenshot is taken
 *   ?only=server-<name>      one of the SERVER's own briefs, the same way
 *                            (project-ai-chat/eval/fixtures/decision/briefs/)
 *   ?only=process-<state>    the process line in one state (ProcessLine)
 *   ?only=process-all        every process state, and the in-flight line
 *   ?only=card-<state>       the shortened approval card (ProposalCardView)
 *   ?only=threads-page       the thread list by state (ai-agents.md §30.11):
 *   ?only=threads-phone      the page's sidebar at its default width, and the
 *                            phone's Chats screen at the viewport's width
 *   ?only=conversation-<surface>-<state>
 *                            the thread in one state, in a REAL surface:
 *                            surface  page | phone | bubble
 *                            state    waiting | running | failed | answered
 *                            &brief=<fixture> or &brief=server-<name> picks
 *                            the answer of the answered state
 *   &theme=dark              the same, under the `.dark` tokens of index.css.
 *                            The app itself is light-locked (App.tsx pins
 *                            forcedTheme="light"), so this is a check of the
 *                            tokens the new parts use, not a mode a user has.
 *
 * Review only. It is not shipped: index.html is the build's single input.
 *
 * It mounts NO connected component. The three surfaces are the app's own
 * pure views — `ChatWorkspaceView` (the page), `ThreadView` (the phone),
 * `ChatBubblePanel` (the bubble) — and the two live parts of a message, the
 * plan and the proposal, are rendered from fixtures through the `liveParts`
 * prop every surface takes (src/components/chat/parts/liveParts.tsx). So no
 * hook that reaches the API ever runs here and the page needs no environment;
 * every brief comes from the fixtures module or from the server's own files.
 *
 * This folder is outside tailwind's content globs on purpose, so the page's
 * own chrome is inline style and every class it shows comes from src/.
 */
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "../src/index.css";
import { useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { DecisionBrief } from "../src/components/chat/parts/DecisionBrief";
import { AnswerCard } from "../src/components/chat/parts/AnswerCard";
import { isAnswerCard, type AnswerCardData } from "../supabase/functions/_shared/answerCard";
import { BRIEF_FIXTURES, type BriefFixtureName } from "../src/components/chat/parts/__fixtures__/briefs";
import { InFlightLine, ProcessLine } from "../src/components/chat/parts/ProcessLine";
import { ProposalCardView } from "../src/components/chat/ProposalCardView";
import {
  CARD_FIXTURES,
  NOW,
  PROCESS_FIXTURES,
  type CardFixtureName,
  type ProcessFixtureName,
} from "../src/components/chat/parts/__fixtures__/process";
import {
  CONVERSATION_STATES,
  conversation,
  staticParts,
  type ConversationState,
} from "../src/components/chat/parts/__fixtures__/conversation";
import { isDecisionBrief, type DecisionBriefData } from "../supabase/functions/_shared/decisionBrief";
import { ChatWorkspaceView } from "../src/components/intelligence/ChatWorkspace";
import { ChatComposerView } from "../src/components/intelligence/ChatComposer";
import { ThreadView } from "../src/components/intelligence/mobile/screens/Thread";
import { ChatBubblePanel } from "../src/components/chat/FloatingChatBubble";
import { ChatSidebar } from "../src/components/intelligence/ChatSidebar";
import { ChatsScreen } from "../src/components/intelligence/mobile/screens/ChatsScreen";
import type { Thread } from "../src/hooks/useChatThreads";
import type { ThreadState } from "../src/lib/chat/threadStates";

const processNames = Object.keys(PROCESS_FIXTURES) as ProcessFixtureName[];
const cardNames = Object.keys(CARD_FIXTURES) as CardFixtureName[];
const names = Object.keys(BRIEF_FIXTURES) as BriefFixtureName[];

/* The server's own briefs: one real brief per outcome, written by the decide
   skill and kept current by a server test. Read as files, never copied. */
const SERVER_BRIEFS: Record<string, DecisionBriefData> = Object.fromEntries(
  Object.entries(
    import.meta.glob("../supabase/functions/project-ai-chat/eval/fixtures/decision/briefs/*.json", {
      eager: true,
      import: "default",
    }) as Record<string, unknown>,
  )
    .map(([path, data]) => [path.slice(path.lastIndexOf("/") + 1).replace(/\.json$/, ""), data] as const)
    .filter((entry): entry is readonly [string, DecisionBriefData] => isDecisionBrief(entry[1]))
    .sort(([a], [b]) => a.localeCompare(b)),
);
const serverNames = Object.keys(SERVER_BRIEFS);

/* The server's own answer cards (§30.6): one per answer a skill gives as a
   card, kept current by a server test (eval/answer_card_test.ts). */
const SERVER_ANSWERS: Record<string, AnswerCardData> = Object.fromEntries(
  Object.entries(
    import.meta.glob("../supabase/functions/project-ai-chat/eval/fixtures/answers/*.json", {
      eager: true,
      import: "default",
    }) as Record<string, unknown>,
  )
    .map(([path, data]) => [path.slice(path.lastIndexOf("/") + 1).replace(/\.json$/, ""), data] as const)
    .filter((entry): entry is readonly [string, AnswerCardData] => isAnswerCard(entry[1]))
    .sort(([a], [b]) => a.localeCompare(b)),
);
const answerNames = Object.keys(SERVER_ANSWERS);

const query = new URLSearchParams(window.location.search);
const only = query.get("only");
if (query.get("theme") === "dark") document.documentElement.classList.add("dark");

/** A brief by its gallery name: a hand-written fixture, or `server-<file>`. */
function briefNamed(name: string | null): DecisionBriefData | null {
  if (!name) return null;
  if (name.startsWith("server-")) return SERVER_BRIEFS[name.slice(7)] ?? null;
  return (BRIEF_FIXTURES as Record<string, DecisionBriefData>)[name] ?? null;
}

const PAGE_BG = "hsl(var(--background))";

const caption: CSSProperties = {
  font: '500 11px "JetBrains Mono Variable", ui-monospace, monospace',
  letterSpacing: "0.08em",
  color: "hsl(var(--muted-foreground))",
  margin: "0 0 8px",
};

export function Frame({ name, brief, frame, width }: { name: string; brief: DecisionBriefData; frame: string; width: number | null }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div data-fixture={name} data-frame={frame} style={{ width: width ?? "100%", maxWidth: "100%", background: PAGE_BG }}>
      <DecisionBrief brief={brief} onSend={setSent} />
      {sent !== null && (
        <p data-sent style={{ ...caption, margin: "8px 0 0" }}>
          onSend → {sent}
        </p>
      )}
    </div>
  );
}

/** One of the server's answer cards; a next step reports instead of sending. */
function AnswerFrame({ name, card, frame, width }: { name: string; card: AnswerCardData; frame: string; width: number | null }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div data-answer={name} data-frame={frame} style={{ width: width ?? "100%", maxWidth: "100%", background: PAGE_BG }}>
      <AnswerCard card={card} onSend={setSent} />
      {sent !== null && (
        <p data-sent style={{ ...caption, margin: "8px 0 0" }}>
          onSend → {sent}
        </p>
      )}
    </div>
  );
}

/** One process state: the pure view over a fixture — no client, no clock of its own. */
function ProcessFrame({ name }: { name: ProcessFixtureName }) {
  return (
    <div data-process={name}>
      <p style={caption}>{name}</p>
      <ProcessLine {...PROCESS_FIXTURES[name]} />
    </div>
  );
}

/** The approval card as a pure view; the buttons report instead of applying. */
function CardFrame({ name }: { name: CardFixtureName }) {
  const [did, setDid] = useState<string | null>(null);
  return (
    <div data-card={name}>
      <p style={caption}>{name}</p>
      <ProposalCardView
        proposal={CARD_FIXTURES[name]}
        onApprove={(_id, opts) => setDid("approve" + (opts?.acknowledgeWarnings ? " (warnings acknowledged)" : ""))}
        onReject={() => setDid("reject")}
        onRetry={() => setDid("retry")}
      />
      {did !== null && (
        <p data-did style={{ ...caption, margin: "8px 0 0" }}>
          {did}
        </p>
      )}
    </div>
  );
}

/* ── the conversation, in the real surfaces ───────────────────────────── */

type SurfaceName = "page" | "phone" | "bubble";
const SURFACES: SurfaceName[] = ["page", "phone", "bubble"];

/** What a surface was asked to do, printed under it: the surfaces here post
 * nothing, so a click reports instead. */
function useReport() {
  const [did, setDid] = useState<string | null>(null);
  return { did, report: setDid };
}

function Report({ did }: { did: string | null }) {
  return did === null ? null : (
    <p data-did style={{ ...caption, margin: 0, padding: "6px 12px", background: PAGE_BG }}>
      {did}
    </p>
  );
}

function ConversationSurface({ surface, state, brief }: { surface: SurfaceName; state: ConversationState; brief: DecisionBriefData }) {
  const thread = conversation(state, brief);
  const { did, report } = useReport();
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const liveParts = staticParts(thread, {
    onApprove: () => report("approve"),
    onReject: () => report("reject"),
    onRetry: () => report("retry"),
  });
  const onSend = (message: string) => report("onSend → " + message);
  const submit = () => {
    if (input.trim()) report("submit → " + input.trim());
    setInput("");
  };

  if (surface === "page") {
    // The page's workspace column: it fills the panel it is given (the page
    // gives it the viewport less the app chrome) and the stream scrolls.
    return (
      <div data-conversation={state} data-surface="page" style={{ display: "grid", gridTemplateRows: "minmax(0, 1fr) auto", height: "100vh" }}>
        <ChatWorkspaceView
          agentId="risk-analyst"
          onAgentChange={() => {}}
          userName=""
          messages={thread.messages}
          loading={false}
          error={null}
          threadMode="ask"
          onModeChange={() => {}}
          onSend={onSend}
          liveParts={liveParts}
          composer={
            <ChatComposerView
              value={input}
              onChange={setInput}
              onSubmit={submit}
              placeholder="Ask the Risk Analyst…"
              projects={[{ id: "p-1", name: "Demo plant" }]}
              projectId="p-1"
              onProjectChange={() => {}}
              model="gpt-5"
              onModelChange={() => {}}
              mode="ask"
              onModeChange={() => {}}
              modelOptions={[{ id: "gpt-5", label: "GPT-5" }]}
            />
          }
        />
        <Report did={did} />
      </div>
    );
  }

  if (surface === "phone") {
    // The phone's thread screen. --pi-chrome is the app's bottom reservation
    // (PageLayout publishes it); here there is no tab bar to reserve for.
    return (
      <div data-conversation={state} data-surface="phone" style={{ ["--pi-chrome" as string]: "0px", background: "#ffffff" }}>
        <ThreadView
          threadTitle={thread.messages[0].content}
          threadAgentId="risk-analyst"
          messages={thread.messages}
          loading={false}
          turnStartedAt={null}
          error={null}
          input={input}
          onInputChange={setInput}
          onSubmit={submit}
          inputRef={inputRef}
          activeIntelId="disruption-sentinel"
          modelLabel="GPT-5"
          attached={[]}
          onBack={() => report("back")}
          onOpenAttach={() => report("attach")}
          onOpenIntelSheet={() => report("intelligence and model")}
          onOpenSources={() => report("sources")}
          onOpenProposal={(id) => report("open proposal " + id)}
          onOpenTrace={() => report("trace")}
          onHandOff={(id) => report("hand off → " + id)}
          onSend={onSend}
          liveParts={liveParts}
        >
          <Report did={did} />
        </ThreadView>
      </div>
    );
  }

  // The bubble: a 480px panel on a wide screen. The app fixes it to the
  // viewport's corner; here it sits in the flow at the same width, as tall as
  // the viewport allows (the app's default is 760px).
  return (
    <div data-conversation={state} data-surface="bubble" style={{ padding: 12, display: "flex", justifyContent: "flex-end", minHeight: "100vh", boxSizing: "border-box", background: "hsl(var(--muted))" }}>
      <div>
        <ChatBubblePanel
          style={{ width: 480, height: "min(760px, calc(100vh - 24px))", position: "relative" }}
          messages={thread.messages}
          loading={false}
          error={null}
          input={input}
          onInputChange={setInput}
          onSubmit={submit}
          onSend={onSend}
          hasProject
          liveParts={liveParts}
          filterBar={<span style={{ ...caption, margin: 0, letterSpacing: 0 }}>Demo plant · GPT-5 (pickers not mounted)</span>}
        />
        <Report did={did} />
      </div>
    </div>
  );
}

const column: CSSProperties = { maxWidth: 880, margin: "0 auto", padding: 16, boxSizing: "border-box", background: PAGE_BG, minHeight: "100vh" };

/* ── the thread list by state (§30.11) ─────────────────────────────────── */

// The owner design's five threads. Two plans wait on an approval, one on its
// runs; the other two have no live plan, so the list says nothing about them.
const LIST_THREADS: Thread[] = [
  { id: "t1", projectId: null, title: "Microcontroller supplier out 10 weeks", updatedAt: NOW - 60_000, messages: [] },
  { id: "t2", projectId: null, title: "Rotterdam port closed for two weeks", updatedAt: NOW - 120_000, messages: [] },
  { id: "t3", projectId: null, title: "Control unit demand up 30% in Q3", updatedAt: NOW - 300_000, messages: [] },
  { id: "t4", projectId: null, title: "Which materials have one supplier?", updatedAt: NOW - 86_400_000, messages: [] },
  { id: "t5", projectId: null, title: "Safety stock for the microcontroller", updatedAt: NOW - 172_800_000, messages: [] },
];
/** What each thread's live plan row reports, as useThreadStates reads it. */
const LIST_STATES: Record<string, ThreadState> = { t1: "needs_you", t2: "needs_you", t3: "running" };

function ThreadListFrame({ surface }: { surface: "page" | "phone" }) {
  const noop = () => {};
  if (surface === "phone") {
    return (
      <div data-thread-list="phone">
        <ChatsScreen
          threads={LIST_THREADS}
          projects={[]}
          onBack={noop}
          onOpenThread={noop}
          onOpenFiles={noop}
          folders={[]}
          onCreateFolder={noop}
          onDeleteFolder={noop}
          onMoveToFolder={noop}
          onDeleteThread={noop}
          onRenameThread={noop}
          onAttachProject={noop}
          onTogglePin={noop}
          onToggleArchive={noop}
          onBulkSetFlags={noop}
          onBulkDelete={noop}
          threadStates={LIST_STATES}
        />
      </div>
    );
  }
  return (
    // The page's sidebar track at its default width (SIDEBAR_DEFAULT, 264px).
    <div data-thread-list="page" style={{ width: 264, height: "100vh", display: "flex", flexDirection: "column", borderRight: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}>
      <ChatSidebar
        collapsed={false}
        onCollapse={noop}
        onExpand={noop}
        projects={[]}
        threads={LIST_THREADS}
        activeThreadId="t1"
        onSelectThread={noop}
        onNewThread={noop}
        onDeleteThread={noop}
        onRenameThread={noop}
        onAttachProject={noop}
        syncEnabled
        folders={[]}
        onCreateFolder={noop}
        onDeleteFolder={noop}
        onMoveToFolder={noop}
        onTogglePin={noop}
        onToggleArchive={noop}
        onSearchMessages={async () => []}
        memoryEnabled={false}
        memoryProjectId={null}
        filesEnabled={false}
        onBulkSetFlags={noop}
        onBulkMoveToFolder={noop}
        onBulkDelete={noop}
        threadStates={LIST_STATES}
      />
    </div>
  );
}

export function Gallery() {
  if (only === "threads-page" || only === "threads-phone") {
    return <ThreadListFrame surface={only === "threads-page" ? "page" : "phone"} />;
  }
  if (only && only.startsWith("conversation-")) {
    const [, surface, state] = only.split("-");
    if (SURFACES.includes(surface as SurfaceName) && CONVERSATION_STATES.includes(state as ConversationState)) {
      return (
        <ConversationSurface
          surface={surface as SurfaceName}
          state={state as ConversationState}
          brief={briefNamed(query.get("brief")) ?? BRIEF_FIXTURES.recommend}
        />
      );
    }
  }
  if (only === "process-all") {
    return (
      <main style={column}>
        <div data-process="inflight">
          <p style={caption}>in flight (a turn that has reported nothing yet)</p>
          {/* A fixed start, so the screenshot shows a real reading of the clock. */}
          <InFlightLine startedAt={Date.now() - 12_000} />
        </div>
        {processNames.map((name) => (
          <div key={name} style={{ marginTop: 20 }}>
            <ProcessFrame name={name} />
          </div>
        ))}
        <p style={{ ...caption, letterSpacing: 0, marginTop: 20 }}>fixtures read at {new Date(NOW).toISOString()}</p>
      </main>
    );
  }
  if (only && only.startsWith("process-") && processNames.includes(only.slice(8) as ProcessFixtureName)) {
    return (
      <main style={column}>
        <ProcessFrame name={only.slice(8) as ProcessFixtureName} />
      </main>
    );
  }
  if (only && only.startsWith("card-") && cardNames.includes(only.slice(5) as CardFixtureName)) {
    return (
      <main style={column}>
        <CardFrame name={only.slice(5) as CardFixtureName} />
      </main>
    );
  }
  if (only && only.startsWith("answer-") && SERVER_ANSWERS[only.slice(7)]) {
    return (
      <main style={column}>
        <AnswerFrame name={only.slice(7)} card={SERVER_ANSWERS[only.slice(7)]} frame="only" width={null} />
      </main>
    );
  }
  const single = briefNamed(only);
  if (only && single) {
    return (
      // The page's reading column: max-w-[880px] with a 16px gutter, so the
      // card is 848px on a desktop and the viewport less 32px on a phone.
      <main style={column}>
        <Frame name={only} brief={single} frame="only" width={null} />
      </main>
    );
  }
  const pair = (name: string, brief: DecisionBriefData) => (
    <section key={name} style={{ margin: "0 0 44px" }}>
      <p style={caption}>{name} · reading column (848px)</p>
      <Frame name={name} brief={brief} frame="desktop" width={848} />
      <p style={{ ...caption, margin: "20px 0 8px" }}>{name} · phone column (390px, 16px gutter)</p>
      <div style={{ width: 390, maxWidth: "100%", padding: "0 16px", boxSizing: "border-box", border: "1px dashed #d4d4d4" }}>
        <Frame name={name} brief={brief} frame="phone" width={null} />
      </div>
    </section>
  );
  const heading: CSSProperties = { font: '600 15px "Inter Variable", system-ui, sans-serif', margin: "0 0 4px", color: "hsl(var(--foreground))" };
  return (
    <main style={{ padding: "24px 24px 64px", background: PAGE_BG }}>
      <h1 style={heading}>Decision Brief gallery</h1>
      <p style={{ ...caption, letterSpacing: 0, margin: "0 0 28px" }}>
        {names.length} hand-written fixtures from src/components/chat/parts/__fixtures__/briefs.ts · {serverNames.length} briefs from the
        server · review only, not shipped
      </p>
      <section style={{ margin: "0 0 44px", maxWidth: 848 }}>
        <h2 style={heading}>Conversation · the parts composed in the real surfaces</h2>
        <p style={{ ...caption, letterSpacing: 0 }}>
          Each opens the app's own view (ChatWorkspaceView, ThreadView, ChatBubblePanel) over the scripted thread, full screen.
        </p>
        {SURFACES.map((surface) => (
          <p key={surface} style={{ ...caption, letterSpacing: 0 }}>
            {surface}:{" "}
            {CONVERSATION_STATES.map((state) => (
              <a key={state} href={"?only=conversation-" + surface + "-" + state} style={{ marginRight: 12, color: "hsl(var(--foreground))" }}>
                {state}
              </a>
            ))}
            <a href={"?only=conversation-" + surface + "-answered&brief=recommendSixArms"} style={{ marginRight: 12, color: "hsl(var(--foreground))" }}>
              answered, six arms
            </a>
            <a href={"?only=conversation-" + surface + "-answered&brief=server-recommend"} style={{ color: "hsl(var(--foreground))" }}>
              answered, the server's brief
            </a>
          </p>
        ))}
      </section>
      <section style={{ margin: "0 0 44px", maxWidth: 848 }}>
        <h2 style={heading}>Thread list · by state</h2>
        <p style={{ ...caption, letterSpacing: 0 }}>
          <a href="?only=threads-page" style={{ marginRight: 12, color: "hsl(var(--foreground))" }}>the page's sidebar</a>
          <a href="?only=threads-phone" style={{ color: "hsl(var(--foreground))" }}>the phone's Chats screen</a>
        </p>
      </section>
      <section style={{ margin: "0 0 44px", maxWidth: 848 }}>
        <p style={caption}>process line · every state</p>
        <InFlightLine />
        {processNames.map((name) => (
          <ProcessFrame key={name} name={name} />
        ))}
      </section>
      <section style={{ margin: "0 0 44px", maxWidth: 848 }}>
        <p style={caption}>approval card · experiment spec, shortened</p>
        {cardNames.map((name) => (
          <CardFrame key={name} name={name} />
        ))}
      </section>
      <h2 style={{ ...heading, margin: "0 0 16px" }}>From the server · every answer card</h2>
      {answerNames.map((name) => (
        <section key={"answer-" + name} style={{ margin: "0 0 44px" }}>
          <p style={caption}>answer-{name} · reading column (848px)</p>
          <AnswerFrame name={name} card={SERVER_ANSWERS[name]} frame="desktop" width={848} />
          <p style={{ ...caption, margin: "20px 0 8px" }}>answer-{name} · phone column (390px, 16px gutter)</p>
          <div style={{ width: 390, maxWidth: "100%", padding: "0 16px", boxSizing: "border-box", border: "1px dashed #d4d4d4" }}>
            <AnswerFrame name={name} card={SERVER_ANSWERS[name]} frame="phone" width={null} />
          </div>
        </section>
      ))}
      <h2 style={{ ...heading, margin: "0 0 16px" }}>From the server · one real brief per outcome</h2>
      {serverNames.map((name) => pair("server-" + name, SERVER_BRIEFS[name]))}
      <h2 style={{ ...heading, margin: "0 0 16px" }}>Hand-written fixtures</h2>
      {names.map((name) => pair(name, BRIEF_FIXTURES[name]))}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <Gallery />
  </MemoryRouter>,
);
