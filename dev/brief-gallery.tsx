/**
 * The Decision Brief review gallery (ai-agents.md §30.6) — every fixture, at
 * the page's reading width and inside a 390px phone column.
 *
 *   npx vite --port 5199 --strictPort   →   /dev/brief-gallery.html
 *   ?only=<fixture>   one fixture in the page's reading column, at whatever
 *                     width the viewport is — which is how a real phone-width
 *                     screenshot is taken
 *   ?only=process-<state>   the process line in one state (ProcessLine)
 *   ?only=process-all       every process state, and the in-flight line
 *   ?only=card-<state>      the shortened approval card (ProposalCardView)
 *
 * Review only. It is not shipped: index.html is the build's single input.
 * It imports nothing but pure components — no API client — so it runs with
 * no environment, and it gets every brief from the fixtures module, which is
 * the one place a brief may be written down.
 *
 * This folder is outside tailwind's content globs on purpose, so the page's
 * own chrome is inline style and every class it shows comes from src/.
 */
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "../src/index.css";
import { useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { DecisionBrief } from "../src/components/chat/parts/DecisionBrief";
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

const processNames = Object.keys(PROCESS_FIXTURES) as ProcessFixtureName[];
const cardNames = Object.keys(CARD_FIXTURES) as CardFixtureName[];

const names = Object.keys(BRIEF_FIXTURES) as BriefFixtureName[];
const only = new URLSearchParams(window.location.search).get("only");

const caption: CSSProperties = {
  font: '500 11px "JetBrains Mono Variable", ui-monospace, monospace',
  letterSpacing: "0.08em",
  color: "#6b6b6b",
  margin: "0 0 8px",
};

export function Frame({ name, frame, width }: { name: BriefFixtureName; frame: string; width: number | null }) {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div data-fixture={name} data-frame={frame} style={{ width: width ?? "100%", maxWidth: "100%", background: "#ffffff" }}>
      <DecisionBrief brief={BRIEF_FIXTURES[name]} onSend={setSent} />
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

const column: CSSProperties = { maxWidth: 880, margin: "0 auto", padding: 16, boxSizing: "border-box", background: "#ffffff", minHeight: "100vh" };

export function Gallery() {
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
  if (only && names.includes(only as BriefFixtureName)) {
    return (
      // The page's reading column: max-w-[880px] with a 16px gutter, so the
      // card is 848px on a desktop and the viewport less 32px on a phone.
      <main style={{ maxWidth: 880, margin: "0 auto", padding: 16, boxSizing: "border-box", background: "#ffffff", minHeight: "100vh" }}>
        <Frame name={only as BriefFixtureName} frame="only" width={null} />
      </main>
    );
  }
  return (
    <main style={{ padding: "24px 24px 64px", background: "#ffffff" }}>
      <h1 style={{ font: '600 15px "Inter Variable", system-ui, sans-serif', margin: "0 0 4px" }}>Decision Brief gallery</h1>
      <p style={{ ...caption, letterSpacing: 0, margin: "0 0 28px" }}>
        {names.length} fixtures from src/components/chat/parts/__fixtures__/briefs.ts · review only, not shipped
      </p>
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
      {names.map((name) => (
        <section key={name} style={{ margin: "0 0 44px" }}>
          <p style={caption}>{name} · reading column (848px)</p>
          <Frame name={name} frame="desktop" width={848} />
          <p style={{ ...caption, margin: "20px 0 8px" }}>{name} · phone column (390px, 16px gutter)</p>
          <div style={{ width: 390, maxWidth: "100%", padding: "0 16px", boxSizing: "border-box", border: "1px dashed #d4d4d4" }}>
            <Frame name={name} frame="phone" width={null} />
          </div>
        </section>
      ))}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <Gallery />
  </MemoryRouter>,
);
