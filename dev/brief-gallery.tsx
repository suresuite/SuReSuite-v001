/**
 * The Decision Brief review gallery (ai-agents.md §30.6) — every fixture, at
 * the page's reading width and inside a 390px phone column.
 *
 *   npx vite --port 5199 --strictPort   →   /dev/brief-gallery.html
 *   ?only=<fixture>   one fixture in the page's reading column, at whatever
 *                     width the viewport is — which is how a real phone-width
 *                     screenshot is taken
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

export function Gallery() {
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
