import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import { rollForwardRecent } from "@/lib/auto-jobs";

// "补开下半个月的单" on the Jobs page: tasks completed in this half-month
// or the one before get their next half opened if it's still empty.
// Safe to press twice.
export async function POST() {
  const auth = await requireRole("boss", "admin");
  if ("error" in auth) return auth.error;
  return NextResponse.json(await rollForwardRecent());
}
