import { like, or } from "drizzle-orm";
import { db } from "@/db";
import { jobs } from "@/db/schema";

// Job codes look like J20261201-8919: "J" + the job's date + 4 digits. The
// digits are random (as in the legacy sheet) but never repeat: this is the
// one place job codes are handed out, and it skips every code already used
// for that date and in the same batch. If two saves still race to the same
// code, the database's unique rule refuses one and it retries with fresh
// digits.

type NewJob = typeof jobs.$inferInsert;
type Job = typeof jobs.$inferSelect;

const DIGITS = 4;
const PER_DAY = 10 ** DIGITS;
const MAX_TRIES = 5;

/** "2026-12-01" → "J20261201-". Uses the date text, so no timezone shifts. */
export function jobCodePrefix(schedDate: string): string {
  return `J${schedDate.replaceAll("-", "")}-`;
}

function randomSuffix(): string {
  return String(Math.floor(Math.random() * PER_DAY)).padStart(DIGITS, "0");
}

/** Picks one unused code per date, given the codes already taken. */
export function pickJobCodes(schedDates: string[], taken: Set<string>): string[] {
  const used = new Set(taken);
  return schedDates.map((d) => {
    const prefix = jobCodePrefix(d);
    for (let i = 0; i < PER_DAY * 4; i++) {
      const code = prefix + randomSuffix();
      if (!used.has(code)) {
        used.add(code);
        return code;
      }
    }
    throw new Error(`No free job code left for ${d}`);
  });
}

function isUniqueViolation(err: unknown): boolean {
  for (let e = err as { code?: unknown; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === "23505") return true;
  }
  return false;
}

/** Inserts the jobs, each with a job code no other job has. */
export async function insertJobsWithUniqueCodes(rows: Omit<NewJob, "jobCode">[]): Promise<Job[]> {
  if (rows.length === 0) return [];
  const prefixes = [...new Set(rows.map((r) => jobCodePrefix(r.schedDate)))];
  for (let attempt = 1; ; attempt++) {
    const existing = await db
      .select({ jobCode: jobs.jobCode })
      .from(jobs)
      .where(or(...prefixes.map((p) => like(jobs.jobCode, `${p}%`))));
    const codes = pickJobCodes(
      rows.map((r) => r.schedDate),
      new Set(existing.map((e) => e.jobCode)),
    );
    try {
      return await db
        .insert(jobs)
        .values(rows.map((r, i) => ({ ...r, jobCode: codes[i] })))
        .returning();
    } catch (err) {
      if (attempt >= MAX_TRIES || !isUniqueViolation(err)) throw err;
    }
  }
}
