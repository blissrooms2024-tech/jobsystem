import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { jobTypes, jobs, leaves, users } from "@/db/schema";
import { insertJobsWithUniqueCodes } from "@/lib/job-codes";
import { myToday } from "@/lib/job-timing";
import { normalizeProject } from "@/lib/job-projects";

// Half-month posting jobs. The month has two halves: 1–15 and 16–end
// (28/29/30/31). If a Posting Agent completes a task on ANY day of one half,
// the same task is opened for EVERY day of the next half:
//   done any day 1–15 Dec   → 16–31 Dec opened
//   done any day 16–31 Dec  → 1–15 Jan opened
// Agents work when they like (no fixed salary), so one completion is enough
// to keep the task going; a half with no completion at all lets it stop.
//
// "Same task" = same agent + job type + project + unit.
// - The next half is opened only if it has NO job of that task yet (any
//   status). If admin already opened, edited, cancelled or deleted some of
//   those days, nothing is added or brought back.
// - Days already past are never opened.
// - Days with approved leave are skipped.
// - Only active accounts with a "posting" staff type, and only job types
//   that are switched on.
// The copy keeps title, type, project, unit, times and description; pay is
// the job type's current pay; notes and links start empty.

function addDaysISO(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/** First day of the half-month before the one `d` falls in. */
export function previousHalfStart(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  if (day >= 16) return `${ym}-01`;
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return `${py}-${String(pm).padStart(2, "0")}-16`;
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

export type RollResult = { created: number; halvesOpened: number; alreadyThere: number; notEligible: number };

function lastDayOfMonth(d: string): number {
  const [y, m] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The half-month after the one `d` falls in: [start, end] as yyyy-mm-dd. */
export function nextHalf(d: string): { start: string; end: string } {
  const [y, m, day] = d.split("-").map(Number);
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  if (day <= 15) return { start: `${ym}-16`, end: `${ym}-${lastDayOfMonth(d)}` };
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const nym = `${ny}-${String(nm).padStart(2, "0")}`;
  return { start: `${nym}-01`, end: `${nym}-15` };
}

/** Opens the next half-month for each task in the completed jobs given. */
async function rollForward(done: JobRow[]): Promise<RollResult> {
  const result: RollResult = { created: 0, halvesOpened: 0, alreadyThere: 0, notEligible: 0 };
  const completed = done.filter((j) => j.status === "completed" && j.assignedTo);
  if (completed.length === 0) return result;

  const assigneeIds = [...new Set(completed.map((j) => j.assignedTo!))];
  const agents = await db
    .select({ id: users.id, staffType: users.staffType, active: users.active })
    .from(users)
    .where(inArray(users.id, assigneeIds));
  const eligible = new Set(agents.filter((a) => a.active && /posting/i.test(a.staffType ?? "")).map((a) => a.id));

  const types = new Map(
    (await db.select({ id: jobTypes.id, pay: jobTypes.pay, active: jobTypes.active }).from(jobTypes)).map((t) => [t.id, t]),
  );

  // One template per (task, next half): the latest completed job.
  const plans = new Map<string, { half: { start: string; end: string }; t: JobRow }>();
  for (const j of completed) {
    if (!eligible.has(j.assignedTo!)) {
      result.notEligible++;
      continue;
    }
    const type = j.jobTypeId ? types.get(j.jobTypeId) : undefined;
    if (j.jobTypeId && type && !type.active) {
      result.notEligible++;
      continue;
    }
    const half = nextHalf(j.schedDate);
    const k = `${half.start}#${taskKey(j)}`;
    const cur = plans.get(k);
    if (!cur || j.schedDate > cur.t.schedDate) plans.set(k, { half, t: j });
  }
  if (plans.size === 0) return result;

  const today = myToday();
  const halves = [...plans.values()].map((p) => p.half);
  const minDate = halves.reduce((a, h) => (h.start < a ? h.start : a), halves[0].start);
  const maxDate = halves.reduce((a, h) => (h.end > a ? h.end : a), halves[0].end);

  const existingRows = await db
    .select()
    .from(jobs)
    .where(and(inArray(jobs.assignedTo, [...eligible]), gte(jobs.schedDate, minDate), lte(jobs.schedDate, maxDate)));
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

  const rows: Parameters<typeof insertJobsWithUniqueCodes>[0] = [];
  for (const { half, t } of plans.values()) {
    const key = taskKey(t);
    const touched = existingRows.some(
      (e) => e.schedDate >= half.start && e.schedDate <= half.end && taskKey(e) === key,
    );
    if (touched) {
      result.alreadyThere++;
      continue;
    }
    const type = t.jobTypeId ? types.get(t.jobTypeId) : undefined;
    let added = 0;
    for (let d = half.start; d <= half.end; d = addDaysISO(d, 1)) {
      if (d < today) continue;
      if (leaveRows.some((l) => l.userId === t.assignedTo && l.startDate <= d && l.endDate >= d)) continue;
      rows.push({
        title: t.title,
        description: t.description,
        project: normalizeProject(t.project),
        property: t.property,
        unitId: t.unitId,
        assignedTo: t.assignedTo,
        assignedBy: null,
        schedDate: d,
        startTime: t.startTime,
        endTime: t.endTime,
        jobTypeId: t.jobTypeId,
        notes: null,
        postLink: null,
        pay: type?.pay ?? t.pay,
      });
      added++;
    }
    if (added > 0) result.halvesOpened++;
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
 * Catch-up for the Jobs page button: tasks completed in this half-month or
 * the one before get their next half opened, if it has nothing yet.
 */
export async function rollForwardRecent(): Promise<RollResult & { from: string; to: string }> {
  const today = myToday();
  const from = previousHalfStart(today);
  const done = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.status, "completed"), gte(jobs.schedDate, from), lte(jobs.schedDate, today)));
  const r = await rollForward(done);
  return { ...r, from, to: today };
}
