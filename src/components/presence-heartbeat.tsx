"use client";

import { useVisiblePoll } from "@/lib/use-visible-poll";

/** Once a minute while the app is on screen. */
const HEARTBEAT_MS = 60_000;

/**
 * Mounted once in the dashboard shell — marks this user "online" for chat presence while they are
 * actually looking at the app. Hidden (phone locked, another app or tab) → no pings, so "online"
 * and the 7-day inactivity sweep (lib/reminders.ts) mean someone really opened the app.
 */
export function PresenceHeartbeat() {
  useVisiblePoll(() => fetch("/api/presence", { method: "POST" }).catch(() => {}), HEARTBEAT_MS, null);
  return null;
}
