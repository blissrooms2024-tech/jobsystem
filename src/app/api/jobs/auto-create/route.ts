import { NextResponse } from "next/server";
import { requireRole } from "@/lib/api-auth";
import { createDailyPostingJobs } from "@/lib/auto-jobs";

// "现在自动开今天的单" on the Jobs page — same rule as the nightly run,
// any time of day. Safe to press twice: tasks already there are skipped.
export async function POST() {
  const auth = await requireRole("boss", "admin");
  if ("error" in auth) return auth.error;
  const result = await createDailyPostingJobs({ force: true });
  return NextResponse.json(result);
}
