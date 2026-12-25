// The platform's own Replay over a recorded conversation, and nothing else.
// The page plays the four questions (four/thread.json, written by the chat's
// skills: supabase/functions/project-ai-chat/eval/harness/demo_thread.ts);
// "?thread=film" plays the three questions the clip is filmed on (thread.json).
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import "@/index.css";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { ChatReplay } from "@/components/intelligence/ChatReplay";
import film from "./thread.json";
import four from "./four/thread.json";

const thread = new URLSearchParams(location.search).get("thread") === "film" ? film : four;

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <div className="grid" style={{ height: "100%", gridTemplateRows: "minmax(0, 1fr)" }}>
      <ChatReplay messages={thread as unknown as ChatMessage[]} onExit={() => {}} agentId={null} userName="" threadMode="review" fullScreen onFullScreenChange={() => {}} />
    </div>
  </MemoryRouter>,
);
