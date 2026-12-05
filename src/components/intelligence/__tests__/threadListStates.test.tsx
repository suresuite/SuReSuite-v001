/**
 * The thread list leads with what needs the reader (owner design 2026-12-05;
 * lib/chat/threadStates.ts): "Needs you" and "Running", on the page's sidebar
 * and on the phone's Chats screen alike, each row with the state in words,
 * and a thread listed there is not repeated under Recent. With no state read,
 * the list is exactly what it was.
 */
import { describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
// The phone header reads the document's scroll on animation frames; the list
// is what is under test, so the header is its title alone (as reportedOnly does).
vi.mock("@/components/mobile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/mobile")>();
  return { ...actual, MobilePageHeader: ({ title }: { title: string }) => <header>{title}</header> };
});

import type { Thread } from "@/hooks/useChatThreads";
import { ChatSidebar } from "../ChatSidebar";
import { ChatsScreen } from "../mobile/screens/ChatsScreen";
import type { ThreadState } from "@/lib/chat/threadStates";

const thread = (id: string, title: string, updatedAt: number): Thread => ({ id, projectId: null, title, updatedAt, messages: [] });
const THREADS: Thread[] = [
  thread("a", "Microcontroller supplier out 10 weeks", 5),
  thread("b", "Control unit demand up 30% in Q3", 4),
  thread("c", "Which materials have one supplier?", 3),
];
const STATES: Record<string, ThreadState> = { a: "needs_you", b: "running" };

const noop = () => {};
const sidebar = (threadStates?: Record<string, ThreadState>) => (
  <ChatSidebar
    collapsed={false}
    onCollapse={noop}
    onExpand={noop}
    projects={[]}
    threads={THREADS}
    activeThreadId={null}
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
    threadStates={threadStates}
  />
);
const phone = (threadStates?: Record<string, ThreadState>) => (
  <ChatsScreen
    threads={THREADS}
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
    threadStates={threadStates}
  />
);

function mount(element: ReactElement): ReactTestRenderer {
  let view!: ReactTestRenderer;
  act(() => {
    view = create(<MemoryRouter>{element}</MemoryRouter>);
  });
  return view;
}
const textIn = (node: ReactTestInstance | string): string =>
  typeof node === "string" ? node : node.children.map(textIn).join(" ");
const read = (view: ReactTestRenderer) => textIn(view.root).replace(/\s+/g, " ");
const count = (haystack: string, needle: string) => haystack.split(needle).length - 1;

describe.each([
  ["the page's sidebar", sidebar],
  ["the phone's Chats screen", phone],
] as Array<[string, (s?: Record<string, ThreadState>) => ReactElement]>)("%s", (_name, surface) => {
  it("leads with Needs you, then Running, each row with its state in words", () => {
    const text = read(mount(surface(STATES)));
    const needs = text.indexOf("Needs you");
    const running = text.indexOf("Running");
    const recent = text.indexOf("Recent");
    expect(needs).toBeGreaterThan(-1);
    expect(running).toBeGreaterThan(needs);
    expect(recent).toBeGreaterThan(running);
    expect(text.indexOf("Microcontroller supplier out 10 weeks")).toBeGreaterThan(needs);
    expect(text.indexOf("Microcontroller supplier out 10 weeks")).toBeLessThan(running);
    expect(text).toContain("Waiting for your approval");
    expect(text).toContain("Waiting on runs");
  });

  it("lists each thread once: a thread in a state group is not repeated under Recent", () => {
    const text = read(mount(surface(STATES)));
    for (const t of THREADS) expect(count(text, t.title)).toBe(1);
    expect(text.indexOf("Which materials have one supplier?")).toBeGreaterThan(text.indexOf("Recent"));
  });

  it("with no state read, makes no claim: no group, no state line", () => {
    for (const states of [undefined, {}]) {
      const text = read(mount(surface(states)));
      expect(text).not.toContain("Needs you");
      expect(text).not.toContain("Waiting for your approval");
      expect(text).not.toContain("Waiting on runs");
      for (const t of THREADS) expect(count(text, t.title)).toBe(1);
    }
  });
});
