"use client";

import { useEffect, useRef } from "react";

/**
 * Runs `fn` now, then every `visibleMs` while the page is on screen. While the page is hidden
 * (phone locked, another app or tab) it waits `hiddenMs` between runs instead, or stops when
 * `hiddenMs` is null; coming back to the page runs `fn` straight away.
 *
 * Every run is a request to the server (a Vercel function plus a database query), so a page left
 * open in the background must not keep asking every few seconds — that used up most of the free
 * Vercel CPU allowance (Chloe 19/12/2026).
 *
 * `resetKey`: start over (run now) when it changes, e.g. another chat group.
 */
export function useVisiblePoll(
  fn: () => unknown,
  visibleMs: number,
  hiddenMs: number | null,
  { resetKey, enabled = true }: { resetKey?: unknown; enabled?: boolean } = {}
) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let running = false;

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (stopped) return;
      const wait = document.hidden ? hiddenMs : visibleMs;
      if (wait !== null) timer = setTimeout(run, wait);
    };

    const run = async () => {
      if (running || stopped) return;
      running = true;
      try {
        await fnRef.current();
      } catch {
        // A failed check just waits for the next one.
      } finally {
        running = false;
      }
      schedule();
    };

    const onVisibility = () => {
      if (document.hidden) schedule();
      else void run();
    };

    void run();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [visibleMs, hiddenMs, enabled, resetKey]);
}
