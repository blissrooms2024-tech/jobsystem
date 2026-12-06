import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isActingForSomeoneElse } from "@/lib/acting-as";

// Called periodically by a client heartbeat while the app is open. "Online"
// elsewhere in the app is just "lastSeenAt within the last minute" — no
// websocket/session tracking needed for a presence indicator this simple.
export async function POST() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Admin using an agent's account: don't show that agent as online.
  if (isActingForSomeoneElse(session)) return NextResponse.json({ ok: true });

  await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, session.user.id));

  return NextResponse.json({ ok: true });
}
