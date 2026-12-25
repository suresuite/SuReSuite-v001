// The page the Project Intelligence clip is filmed on: the platform's own
// Replay over a stored conversation, and nothing else.
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import "@/index.css";
import type { ChatMessage } from "@/hooks/useProjectChat";
import { ChatReplay } from "@/components/intelligence/ChatReplay";
import three from "./thread.json";
import four from "./four.json";

// index.html?four: the four questions of the demo (made by ../chat-answers.ts); else the three of the clip.
const thread = location.search === "?four" ? four : three;

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <div className="grid" style={{ height: "100%", gridTemplateRows: "minmax(0, 1fr)" }}>
      <ChatReplay messages={thread as unknown as ChatMessage[]} onExit={() => {}} agentId={null} userName="" threadMode="review" fullScreen onFullScreenChange={() => {}} />
    </div>
  </MemoryRouter>,
);
