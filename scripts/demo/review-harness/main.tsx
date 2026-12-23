// The demo's chat cards and settings panel, drawn from recorded data with no
// database: scripts/demo/review-shots.mjs screenshots these for
// docs/demo/review-pack.md.
//
// Every card is the product's own component. Its data is a file in ./data,
// written by the Deno tests that assert on the same records
// (eval/harness/review_dump.ts), or the study's replay arm. Nothing here is a
// model's answer; the one drafted text is the test's own and says so.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import { ProposalCardView, type Proposal } from "@/components/chat/ProposalCardView";
import { DataTable } from "@/components/chat/DataTable";
import { CoordinationPanel } from "@/components/sim/CoordinationPanel";
import { proposalFacts } from "@/lib/chat/proposalFacts";
import { drafterName } from "@/lib/chat/drafters";
import { replayArms } from "@/lib/sim/demoReplayProject";
import { demandRows } from "@/lib/sim/demandShocks";
import dataset from "../../control_tower_project/dataset.json";
import sentinel from "./data/sentinel.json";
import escalation from "./data/escalation.json";
import brief from "./data/run-brief.json";
import why from "./data/why.json";

type Stored = { id: string; title: string; agent_id: string; artifact_type: string; provenance: string; status: string; payload: Record<string, unknown>; citations?: Array<{ kind?: string; ref?: string }> };

// The words ProposalCard.tsx prints for a provenance (kept equal by reading).
const PROVENANCE: Record<string, string> = { llm_drafted: "AI-drafted \u2014 verify", deterministic: "computed from your data" };

function view(p: Stored): Proposal {
  const facts = proposalFacts(p.artifact_type, p.payload);
  return {
    id: p.id,
    title: p.title,
    agent: drafterName(p.agent_id),
    agentId: p.agent_id,
    artifactType: p.artifact_type,
    provenance: PROVENANCE[p.provenance] ?? p.provenance,
    status: "proposed",
    rows: [],
    citations: (p.citations ?? []).map((c) => `${c.kind ?? "ref"} ${String(c.ref ?? "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (m) => m.slice(0, 8))}`),
    ...(facts ? { facts } : {}),
  };
}

const noop = () => {};
export const Card = ({ p }: { p: Stored }) => <ProposalCardView proposal={view(p)} onApprove={noop} onReject={noop} onRetry={noop} />;

export const Asked = ({ children }: { children: string }) => (
  <div style={{ display: "flex", justifyContent: "flex-end", margin: "8px 0" }}>
    <div style={{ background: "#f0f0f0", borderRadius: 6, padding: "8px 12px", maxWidth: "80%", fontSize: 14 }}>{children}</div>
  </div>
);
export const Note = ({ children }: { children: string }) => (
  <p style={{ fontSize: 12, color: "#666", margin: "0 0 12px" }}>{children}</p>
);

export function Screen({ name }: { name: string }) {
  if (name === "settings") {
    const tower = replayArms().find((a) => a.key === "tower")!;
    return (
      <>
        <Note>The agents' settings for the full control tower, as the study's replay project sets them. Recorded settings; no project is open.</Note>
        <CoordinationPanel
          value={tower.coordination}
          onChange={noop}
          projectId={null}
          supplierIds={["A", "B", "C", "D", "E"]}
          suppliers={["A", "B", "C", "D", "E"].map((s) => ({ supplier_id: s, name: `Supplier ${s}` }))}
          responses={[]}
          recoveryEnabled
          warmup={{ days: 70, mode: "manual", horizonDays: 560 }}
          demandRows={demandRows((dataset as { outbound: Array<Record<string, unknown>> }).outbound)}
        />
      </>
    );
  }
  if (name === "sentinel") {
    const assessed = sentinel.assessed as { columns: string[]; rows: unknown[][] };
    const keep = ["subject", "event_type", "status", "independent_sources", "matches"];
    const idx = keep.map((k) => assessed.columns.indexOf(k));
    return (
      <>
        <Note>The Sentinel moment, from three fictional reports (docs/demo/news-article.md). Records of eval/demo_sentinel_moment_test.ts; the event's type is a keyword rule, not a model.</Note>
        <Asked>Three reports say Tavora Castings will strike. Does this reach us?</Asked>
        <DataTable data={{ columns: keep, rows: assessed.rows.map((r) => idx.map((i) => r[i])) }} sourceTool="assess_event" />
        <Card p={sentinel.alert as unknown as Stored} />
      </>
    );
  }
  if (name === "why") {
    const t = why.table as { columns: string[]; rows: unknown[][] };
    return (
      <>
        <Note>"Why?", answered by the explain skill, which is code and not a model, from the recorded run (docs/research/control-tower-trace.json). First 8 of 20 rows shown.</Note>
        <Asked>{why.utterance}</Asked>
        <div style={{ fontSize: 14, lineHeight: 1.5, margin: "8px 0" }}>{why.reply}</div>
        <DataTable data={{ columns: t.columns.slice(0, 7), rows: t.rows.slice(0, 8).map((r) => r.slice(0, 7)) }} sourceTool="get_agent_conversation" />
      </>
    );
  }
  if (name === "escalation") {
    const refused = (escalation.resolved as Array<{ title: string; columns: string[]; rows: unknown[][] }>)[0];
    const rows = refused.rows.filter((r) => /^(reject|refuse):/.test(String(r[6])));
    return (
      <>
        <Note>The escalation to the director, about week 10 of the recorded run. The recommendation is the test's own text and says so; no model wrote it.</Note>
        <Card p={escalation.proposal as unknown as Stored} />
        <p style={{ fontSize: 12, fontWeight: 600, margin: "14px 0 4px" }}>In the document: {refused.title} (the refusals only)</p>
        <DataTable data={{ columns: refused.columns, rows }} sourceTool="get_agent_conversation" />
      </>
    );
  }
  if (name === "brief") {
    const resolved = brief.resolved as Array<{ title: string; columns: string[]; rows: unknown[][] }>;
    return (
      <>
        <Note>The run brief of the recorded run. The card stores where to read; the tables below are what the document prints. The run's results come from a test stub here, so only one figure shows.</Note>
        <Card p={brief.proposal as unknown as Stored} />
        {resolved.map((s) => (
          <div key={s.title}>
            <p style={{ fontSize: 12, fontWeight: 600, margin: "14px 0 4px" }}>In the document: {s.title}{s.rows.length > 6 ? ` (first 6 of ${s.rows.length} rows)` : ""}</p>
            <DataTable data={{ columns: s.columns.slice(0, 7), rows: s.rows.slice(0, 6).map((r) => r.slice(0, 7)) }} />
          </div>
        ))}
      </>
    );
  }
  return <p>Unknown screen. Use ?screen=settings | sentinel | why | escalation | brief</p>;
}

const name = new URLSearchParams(location.search).get("screen") ?? "";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div id="screen" style={{ maxWidth: 860, margin: "0 auto", padding: 16 }}>
      <Screen name={name} />
    </div>
  </StrictMode>,
);
