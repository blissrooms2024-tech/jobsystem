import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { jobTypes, jobs, leaves, users } from "@/db/schema";
import { insertJobsWithUniqueCodes } from "@/lib/job-codes";
import { myToday } from "@/lib/job-timing";
import { normalizeProject } from "@/lib/job-projects";

// Auto-opens each day's posting jobs, so admin doesn't have to.
//
// Rule: if a Posting Agent COMPLETED a task (same job type + project + unit)
// at least once in the last 7 days, today's copy of that task is opened for
// them automatically. Seven days with no completion and it stops by itself;
// admin opens it by hand once and, when it's done, it carries on again.
//
// - Only staff whose staff type contains "posting", and only active accounts
// - Skipped on a day the agent has approved leave
// - Never doubles up: if today already has that task for that agent in any
//   status (opened by hand, or cancelled by admin), nothing is added
// - Copies the most recent job of that task: title, type, project, unit,
//   times, description. Pay = the job type's current pay. Notes are left
//   empty (they may hold a 代交 line from that day).
// - The cron runs every 30 min but only opens jobs before AUTO_OPEN_UNTIL_HOUR
//   (Malaysia time), so a job admin deletes later in the day isn't re-opened.
//   Admin can still run it by hand any time from the Jobs page.

export const AUTO_LOOKBACK_DAYS = 7;
export const AUTO_OPEN_UNTIL_HOUR = 6;

function addDaysISO(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

function taskKey(j: { assignedTo: string | null; jobTypeId: string | null; title: string; project: string | null; unitId: string | null }) {
  return [
    j.assignedTo,
    j.jobTypeId ?? `title:${j.title.trim().toLowerCase()}`,
    normalizeProject(j.project) ?? "",
    j.unitId ?? "",
  ].join("|");
}

export type AutoJobsResult = { date: string; created: number; skippedLeave: number; alreadyThere: number };

export async function createDailyPostingJobs(opts: { force?: boolean } = {}): Promise<AutoJobsResult | { skipped: string }> {
  const today = myToday();
  const hourMY = (new Date().getUTCHours() + 8) % 24;
  if (!opts.force && hourMY >= AUTO_OPEN_UNTIL_HOUR) {
    return { skipped: `after ${AUTO_OPEN_UNTIL_HOUR}:00 Malaysia time` };
  }

  const from = addDaysISO(today, -AUTO_LOOKBACK_DAYS);
  const yesterday = addDaysISO(today, -1);

  const agents = await db
    .select({ id: users.id, staffType: users.staffType })
    .from(users)
    .where(and(eq(users.active, true), inArray(users.role, ["employee", "supervisor"])));
  const agentIds = agents.filter((a) => /posting/i.test(a.staffType ?? "")).map((a) => a.id);
  if (agentIds.length === 0) return { date: today, created: 0, skippedLeave: 0, alreadyThere: 0 };

  const recent = await db
    .select()
    .from(jobs)
    .where(
      and(
        inArray(jobs.assignedTo, agentIds),
        eq(jobs.status, "completed"),
        gte(jobs.schedDate, from),
        lte(jobs.schedDate, yesterday),
      ),
    );

  // Latest completed job per task = the template.
  const templates = new Map<string, (typeof recent)[number]>();
  for (const j of recent) {
    const key = taskKey(j);
    const cur = templates.get(key);
    if (!cur || j.schedDate > cur.schedDate || (j.schedDate === cur.schedDate && j.createdAt > cur.createdAt)) {
      templates.set(key, j);
    }
  }
  if (templates.size === 0) return { date: today, created: 0, skippedLeave: 0, alreadyThere: 0 };

  const todays = await db.select().from(jobs).where(and(eq(jobs.schedDate, today), inArray(jobs.assignedTo, agentIds)));
  const existing = new Set(todays.map(taskKey));

  const onLeave = new Set(
    (
      await db
        .select({ userId: leaves.userId })
        .from(leaves)
        .where(and(eq(leaves.status, "approved"), lte(leaves.startDate, today), gte(leaves.endDate, today)))
    ).map((l) => l.userId),
  );

  const typePay = new Map(
    (await db.select({ id: jobTypes.id, pay: jobTypes.pay, active: jobTypes.active }).from(jobTypes)).map((t) => [
      t.id,
      t,
    ]),
  );

  let skippedLeave = 0;
  let alreadyThere = 0;
  const rows: Parameters<typeof insertJobsWithUniqueCodes>[0] = [];
  for (const [key, t] of templates) {
    if (!t.assignedTo) continue;
    if (existing.has(key)) {
      alreadyThere++;
      continue;
    }
    if (onLeave.has(t.assignedTo)) {
      skippedLeave++;
      continue;
    }
    const type = t.jobTypeId ? typePay.get(t.jobTypeId) : undefined;
    if (t.jobTypeId && type && !type.active) continue; // job type switched off
    rows.push({
      title: t.title,
      description: t.description,
      project: normalizeProject(t.project),
      property: t.property,
      unitId: t.unitId,
      assignedTo: t.assignedTo,
      assignedBy: null,
      schedDate: today,
      startTime: t.startTime,
      endTime: t.endTime,
      jobTypeId: t.jobTypeId,
      notes: null,
      postLink: null,
      pay: type?.pay ?? t.pay,
    });
  }

  if (rows.length > 0) await insertJobsWithUniqueCodes(rows);
  return { date: today, created: rows.length, skippedLeave, alreadyThere };
}

