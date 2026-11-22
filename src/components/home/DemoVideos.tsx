// The introduction video and the five page walkthroughs: one featured player and a playlist beside it.
// The introduction is the high-level tour of the tool and plays first. The five page videos come from
// scripts/demo_video/ (one per page, rebuilt from its script.md and shots.mjs).
// Tablet and wider: player on the left (two thirds), the list on the right. Phones: player first, the list under it,
// every row a full-width tap target.

import { useState } from "react";
import { Play } from "lucide-react";
import { YouTubeEmbed } from "@/components/shared";
import { cn } from "@/lib/utils";

interface DemoVideo {
  id: string;
  /** The name in the list and under the player. */
  title: string;
  /** What the video answers: the line under the player. */
  summary: string;
}

const INTRO: DemoVideo = {
  id: "8vMlb3OZ8_g",
  title: "Introduction",
  summary: "What SuReSuite does: map your supply chain, detect nexus materials, and stress-test resilience strategies.",
};

const PAGES: readonly DemoVideo[] = [
  { id: "WMkisdn8JFE", title: "Product level", summary: "Which materials is my product built from, and which ones matter most?" },
  { id: "EMpxZG5P6FQ", title: "Process level", summary: "How do materials flow through my processes, and what happens if one fails?" },
  { id: "0Sb8sC4bywE", title: "Firm level", summary: "Who are my suppliers, down to the deep tiers, and where are they?" },
  { id: "GcxiFttDbLQ", title: "Policies", summary: "How do I set the rules the simulation follows, and check them?" },
  { id: "GOQDYE-YpV8", title: "Simulation Lab", summary: "What does a disruption cost, and which recovery strategy pays off?" },
];

const VIDEOS: readonly DemoVideo[] = [INTRO, ...PAGES];

const thumbnail = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;

function Row({ video, label, active, onPick }: { video: DemoVideo; label: string; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-sm border p-2 text-left transition-colors md:min-h-0 md:flex-1 md:items-stretch",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted"
      )}
    >
      <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-sm bg-muted md:w-auto">
        <img src={thumbnail(video.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
        <span
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity",
            active ? "opacity-0" : "opacity-100"
          )}
        >
          <Play className="h-5 w-5 text-white" aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 md:self-center">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <span className={cn("block text-sm font-semibold", active ? "text-primary" : "text-foreground")}>{video.title}</span>
      </span>
    </button>
  );
}

export function DemoVideos() {
  const [index, setIndex] = useState(0);
  // Autoplay only after a person picked a video: the introduction waits for a press on play.
  const [picked, setPicked] = useState(false);
  const current = VIDEOS[index];
  const pick = (i: number) => {
    setIndex(i);
    setPicked(true);
  };
  const caption = index === 0 ? "Introduction" : `Page ${index} of ${PAGES.length} · ${current.title}`;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <div className="md:col-span-2">
        <p className="mb-4 text-lg text-muted-foreground">
          Start with the introduction to see how the tool fits together, then watch a short walkthrough of each page: the three network levels, the policies and the Simulation Lab.
        </p>
        <YouTubeEmbed key={current.id} videoId={current.id} title={`SuReSuite ${current.title}`} autoplay={picked} />
        <div className="mt-4">
          <p className="text-sm font-medium text-primary">{caption}</p>
          <p className="mt-1 text-lg font-semibold text-foreground md:min-h-14">{current.summary}</p>
        </div>
      </div>

      {/* From md up the list is as tall as the player and its caption (the left column sets the height; the list fits into it). */}
      <div className="md:relative md:min-h-[28rem]">
        <div className="flex flex-col gap-2 md:absolute md:inset-0" role="group" aria-label="SuReSuite videos">
          <Row video={INTRO} label="Start here" active={index === 0} onPick={() => pick(0)} />
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Page by page</p>
          {PAGES.map((v, i) => (
            <Row key={v.id} video={v} label={`Page ${i + 1}`} active={index === i + 1} onPick={() => pick(i + 1)} />
          ))}
        </div>
      </div>
    </div>
  );
}
