"use server";

import { redirect } from "next/navigation";
import { auth, signOut, unstable_update } from "@/auth";

export async function signOutAction() {
  await signOut({ redirect: false });
  redirect("/login");
}

// Boss/admin picks which identity to use the system as (see auth.ts jwt
// callback, which re-checks the real role and the target agent).
export async function switchViewAction(viewMode: "admin" | "self_agent" | "as_agent", actAsUserId?: string) {
  const session = await auth();
  if (!session?.user || !["boss", "admin"].includes(session.user.realRole)) return;
  await unstable_update({ viewMode, actAsUserId } as unknown as Parameters<typeof unstable_update>[0]);
  redirect(viewMode === "admin" ? "/" : "/jobs");
}
