// The platform's own Replay over the four questions (thread.json, written by
// the chat's skills: supabase/functions/project-ai-chat/eval/harness/demo_thread.ts).
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import "@/index.css";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { ChatReplay } from "@/components/intelligence/ChatReplay";
import thread from "./thread.json";

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <div className="grid" style={{ height: "100%", gridTemplateRows: "minmax(0, 1fr)" }}>
      <ChatReplay messages={thread as unknown as ChatMessage[]} onExit={() => {}} agentId={null} userName="" threadMode="review" fullScreen onFullScreenChange={() => {}} />
    </div>
  </MemoryRouter>,
);
