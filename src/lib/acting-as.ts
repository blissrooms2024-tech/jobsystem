import { NextResponse } from "next/server";
import type { Session } from "next-auth";

/** True when a boss/admin is using the system as a specific other agent. */
export function isActingForSomeoneElse(session: Session): boolean {
  return !!session.user.realUserId && session.user.realUserId !== session.user.id;
}

/**
 * Appends a "submitted by admin on behalf of" line to a job's notes, so it's
 * on record who really pressed the button. Returns undefined (leave notes
 * alone) when the person acted for themselves.
 */
export function appendProxyNote(session: Session, notes: string | null, action: string): string | undefined {
  if (!isActingForSomeoneElse(session)) return undefined;
  const stamp = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
  const line = `【代交】${session.user.realName ?? "Admin"} 代 ${session.user.name ?? ""} ${action}（${stamp}）`;
  return notes ? `${notes}\n${line}` : line;
}

/** Spread into a jobs update: `{ notes }` with the proxy line, or `{}`. */
export function proxyNoteUpdate(session: Session, notes: string | null, action: string): { notes?: string } {
  const next = appendProxyNote(session, notes, action);
  return next === undefined ? {} : { notes: next };
}

/**
 * Personal actions (password, profile/bank details, chat, leave, training)
 * aren't allowed while a boss/admin is inside someone else's account —
 * only the agent's job work is. Returns a 403 response to send, or null.
 */
export function actingAsRefusal(session: Session): NextResponse | null {
  if (!isActingForSomeoneElse(session)) return null;
  return NextResponse.json(
    {
      error:
        "代入 Agent 时不能做这个动作，请先切换回 Admin。 Not allowed while using an agent's account — switch back to Admin first.",
    },
    { status: 403 },
  );
}
