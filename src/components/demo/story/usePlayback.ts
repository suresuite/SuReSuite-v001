import { useCallback, useEffect, useRef, useState } from "react";
import { STORY_ACTS } from "@/lib/sim/demoStoryActs";
import { STORY_WEEKS } from "./storyTheme";

/** True when the visitor asked the system for less motion. */
export function usePrefersReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** The weeks at which a step of the story begins, in order. */
export const STEP_WEEKS: number[] = [
  STORY_WEEKS.from,
  ...STORY_ACTS.filter((a) => a.number !== null && a.weeks.from > STORY_WEEKS.from).map((a) => a.weeks.from),
  STORY_WEEKS.to,
].filter((w, i, all) => all.indexOf(w) === i).sort((a, b) => a - b);

export interface Playback {
  /** The week the story has reached; null when it is not being played (all of it is shown). */
  week: number | null;
  playing: boolean;
  reducedMotion: boolean;
  play: () => void;
  pause: () => void;
  /** Jump to the next or previous step of the story. */
  step: (dir: 1 | -1) => void;
  /** Go to one week (the recorder and the keyboard use it). */
  seek: (week: number) => void;
  /** Stop and show everything. */
  showAll: () => void;
}

/**
 * The play control's state. One week every `msPerWeek`; with reduced motion
 * nothing moves on its own and "play" only starts the story at its first week,
 * to be stepped through by hand.
 */
export function usePlayback(msPerWeek = 450): Playback {
  const reducedMotion = usePrefersReducedMotion();
  const [week, setWeek] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => stop, [stop]);

  const play = useCallback(() => {
    setWeek((w) => (w === null || w >= STORY_WEEKS.to ? STORY_WEEKS.from : w));
    if (reducedMotion) return;
    if (timer.current) clearInterval(timer.current);
    setPlaying(true);
    timer.current = setInterval(() => {
      setWeek((w) => {
        const next = (w ?? STORY_WEEKS.from) + 1;
        if (next >= STORY_WEEKS.to) {
          if (timer.current) clearInterval(timer.current);
          timer.current = null;
          setPlaying(false);
          return STORY_WEEKS.to;
        }
        return next;
      });
    }, msPerWeek);
  }, [msPerWeek, reducedMotion]);

  const step = useCallback((dir: 1 | -1) => {
    stop();
    setWeek((w) => {
      const at = w ?? (dir === 1 ? STORY_WEEKS.from - 1 : STORY_WEEKS.to + 1);
      const next = dir === 1 ? STEP_WEEKS.find((s) => s > at) : [...STEP_WEEKS].reverse().find((s) => s < at);
      return next ?? (dir === 1 ? STORY_WEEKS.to : STORY_WEEKS.from);
    });
  }, [stop]);

  const seek = useCallback((w: number) => {
    stop();
    setWeek(Math.min(STORY_WEEKS.to, Math.max(STORY_WEEKS.from, Math.round(w))));
  }, [stop]);

  const showAll = useCallback(() => { stop(); setWeek(null); }, [stop]);

  return { week, playing, reducedMotion, play, pause: stop, step, seek, showAll };
}
