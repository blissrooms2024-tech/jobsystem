import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import { rollForwardRecent } from "@/lib/auto-jobs";

// "补开 14 天后的单" on the Jobs page: every completed job in the last 7 days
// gets its D+14 copy if it's missing. Safe to press twice.
export async function POST() {
  const auth = await requireRole("boss", "admin");
  if ("error" in auth) return auth.error;
  return NextResponse.json(await rollForwardRecent());
}
