"use client";

import { useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setUnreadCount } from "@/lib/use-unread";
import { useVisiblePoll } from "@/lib/use-visible-poll";

/** On screen: once a minute. In the background: every 2 minutes, so the new-message pop-up still comes. */
const POLL_MS = 60_000;
const HIDDEN_POLL_MS = 120_000;

/**
 * Mounted once in the dashboard shell — polls total unread chat messages
 * for the nav badge, and fires a browser Notification popup when the count
 * goes up while the tab isn't focused (so it doesn't nag while you're
 * already looking at the app).
 */
export function ChatNotifier() {
  const prevTotal = useRef<number | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  const poll = async () => {
    const res = await fetch("/api/chat/unread");
    if (!res.ok) return;
    const data = await res.json();
    const total: number = data.total ?? 0;
    setUnreadCount(total);

    if (
      prevTotal.current !== null &&
      total > prevTotal.current &&
      typeof Notification !== "undefined" &&
      Notification.permission === "granted" &&
      !document.hasFocus()
    ) {
      const n = new Notification("Bliss Rooms Chat", {
        body: "You have a new message",
        tag: "bliss-rooms-chat",
      });
      n.onclick = () => {
        window.focus();
        router.push("/chat");
      };
    }
    prevTotal.current = total;
  };
  // `pathname` restarts it, so the badge clears right after opening a chat room instead of
  // waiting up to POLL_MS.
  useVisiblePoll(poll, POLL_MS, HIDDEN_POLL_MS, { resetKey: pathname });

  return null;
}
