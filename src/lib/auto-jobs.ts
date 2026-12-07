import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { jobTypes, jobs, leaves, users } from "@/db/schema";
import { insertJobsWithUniqueCodes } from "@/lib/job-codes";
import { myToday } from "@/lib/job-timing";
import { normalizeProject } from "@/lib/job-projects";

// Rolling posting jobs: when a Posting Agent COMPLETES a task on day D, the
// same task is opened for them on day D + ROLL_DAYS (1st done → 15th opened,
// 2nd done → 16th, …). Admin opens the first 14 days by hand; after that it
// keeps itself going for as long as the agent keeps completing. A missed day
// is not rolled forward, so an agent who stops working simply runs out of
// jobs 14 days later.
//
// "Same task" = same agent + job type + project + unit.
// Not opened when:
// - the agent isn't an active account with a "posting" staff type
// - the job type has been switched off
// - the agent has approved leave on that day
// - that task already exists on that day in any status (opened by hand, or
//   cancelled by admin) — so it never doubles up, and a cancelled day stays
//   cancelled
// The copy keeps title, type, project, unit, times and description; pay is
// the job type's current pay; notes and links start empty.

export const ROLL_DAYS = 14;
export const CATCH_UP_DAYS = 7;

function addDaysISO(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

type JobRow = typeof jobs.$inferSelect;

function taskKey(j: Pick<JobRow, "assignedTo" | "jobTypeId" | "title" | "project" | "unitId">) {
  return [
    j.assignedTo,
    j.jobTypeId ?? `title:${j.title.trim().toLowerCase()}`,
    normalizeProject(j.project) ?? "",
    j.unitId ?? "",
  ].join("|");
}

export type RollResult = { created: number; alreadyThere: number; skippedLeave: number; notEligible: number };

/** Opens day D+14 for each completed job given (day D). */
async function rollForward(done: JobRow[]): Promise<RollResult> {
  const result: RollResult = { created: 0, alreadyThere: 0, skippedLeave: 0, notEligible: 0 };
  const completed = done.filter((j) => j.status === "completed" && j.assignedTo);
  if (completed.length === 0) return result;

  const assigneeIds = [...new Set(completed.map((j) => j.assignedTo!))];
  const agents = await db
    .select({ id: users.id, staffType: users.staffType, active: users.active })
    .from(users)
    .where(inArray(users.id, assigneeIds));
  const eligible = new Set(agents.filter((a) => a.active && /posting/i.test(a.staffType ?? "")).map((a) => a.id));

  const targets = completed.filter((j) => {
    if (eligible.has(j.assignedTo!)) return true;
    result.notEligible++;
    return false;
  });
  if (targets.length === 0) return result;

  const targetDates = [...new Set(targets.map((j) => addDaysISO(j.schedDate, ROLL_DAYS)))].sort();
  const minDate = targetDates[0];
  const maxDate = targetDates[targetDates.length - 1];

  const existingRows = await db
    .select()
    .from(jobs)
    .where(
      and(
        inArray(jobs.assignedTo, [...eligible]),
        gte(jobs.schedDate, minDate),
        lte(jobs.schedDate, maxDate),
      ),
    );
  const existing = new Set(existingRows.map((j) => `${j.schedDate}#${taskKey(j)}`));

  const leaveRows = await db
    .select({ userId: leaves.userId, startDate: leaves.startDate, endDate: leaves.endDate })
    .from(leaves)
    .where(
      and(
        eq(leaves.status, "approved"),
        inArray(leaves.userId, [...eligible]),
        lte(leaves.startDate, maxDate),
        gte(leaves.endDate, minDate),
      ),
    );

  const types = new Map(
    (await db.select({ id: jobTypes.id, pay: jobTypes.pay, active: jobTypes.active }).from(jobTypes)).map((t) => [t.id, t]),
  );

  const rows: Parameters<typeof insertJobsWithUniqueCodes>[0] = [];
  for (const j of targets) {
    const date = addDaysISO(j.schedDate, ROLL_DAYS);
    const key = `${date}#${taskKey(j)}`;
    if (existing.has(key)) {
      result.alreadyThere++;
      continue;
    }
    const type = j.jobTypeId ? types.get(j.jobTypeId) : undefined;
    if (j.jobTypeId && type && !type.active) {
      result.notEligible++;
      continue;
    }
    if (leaveRows.some((l) => l.userId === j.assignedTo && l.startDate <= date && l.endDate >= date)) {
      result.skippedLeave++;
      continue;
    }
    existing.add(key); // two completions of the same task on one day → one copy
    rows.push({
      title: j.title,
      description: j.description,
      project: normalizeProject(j.project),
      property: j.property,
      unitId: j.unitId,
      assignedTo: j.assignedTo,
      assignedBy: null,
      schedDate: date,
      startTime: j.startTime,
      endTime: j.endTime,
      jobTypeId: j.jobTypeId,
      notes: null,
      postLink: null,
      pay: type?.pay ?? j.pay,
    });
  }

  if (rows.length > 0) await insertJobsWithUniqueCodes(rows);
  result.created = rows.length;
  return result;
}

/** Called right after a job is marked completed. Never throws. */
export async function rollForwardAfterComplete(jobId: string): Promise<void> {
  try {
    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
    if (job) await rollForward([job]);
  } catch (err) {
    console.error("rollForwardAfterComplete failed", err);
  }
}

/**
 * Catch-up for the Jobs page button: every completed job in the last
 * CATCH_UP_DAYS days (today included) gets its D+14 copy if it's missing.
 */
export async function rollForwardRecent(): Promise<RollResult & { from: string; to: string }> {
  const today = myToday();
  const from = addDaysISO(today, -CATCH_UP_DAYS);
  const done = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.status, "completed"), gte(jobs.schedDate, from), lte(jobs.schedDate, today)));
  const r = await rollForward(done);
  return { ...r, from, to: today };
}
