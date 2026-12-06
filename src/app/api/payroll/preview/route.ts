import { NextResponse } from "next/server";
import { and, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { jobTypes, jobs, payroll, users } from "@/db/schema";
import { requireRole } from "@/lib/api-auth";
import { computePostingPay, isFbJobType, postingPayNote, postingPayNoteEn, type PostingJob } from "@/lib/posting-pay";

const querySchema = z.object({
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// One row per active staff member (employee + supervisor) for the given
// period: live-computed job pay/count from completed-but-unlinked jobs, or
// the already-saved payslip for this exact period if one exists — a saved
// payslip's numbers are authoritative ("frozen") until explicitly re-saved,
// same as the legacy sheet's payroll preview.
export async function GET(request: Request) {
  const auth = await requireRole("boss", "admin");
  if ("error" in auth) return auth.error;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    periodStart: url.searchParams.get("periodStart"),
    periodEnd: url.searchParams.get("periodEnd"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }
  const { periodStart, periodEnd } = parsed.data;

  const staff = await db
    .select()
    .from(users)
    .where(and(eq(users.active, true), inArray(users.role, ["employee", "supervisor"])))
    .orderBy(users.staffId, users.userCode);

  // Completed, not-yet-paid jobs in the period, with their job type so the
  // Posting Agent rules (FB monthly/daily, per-link Mudah/iBilik, weekly
  // bonus — see src/lib/posting-pay.ts) can be applied per person.
  const liveJobs = await db
    .select({
      userId: jobs.assignedTo,
      schedDate: jobs.schedDate,
      title: jobs.title,
      pay: jobs.pay,
      postLink: jobs.postLink,
      typeName: jobTypes.typeName,
      requiresPostLink: jobTypes.requiresPostLink,
    })
    .from(jobs)
    .leftJoin(jobTypes, eq(jobs.jobTypeId, jobTypes.id))
    .where(
      and(
        eq(jobs.status, "completed"),
        isNull(jobs.payrollId),
        gte(jobs.schedDate, periodStart),
        lte(jobs.schedDate, periodEnd),
      ),
    );
  const jobsByUser = new Map<string, PostingJob[]>();
  for (const j of liveJobs) {
    if (!j.userId) continue;
    const kind: PostingJob["kind"] = j.requiresPostLink
      ? "link"
      : isFbJobType(j.typeName, j.title)
        ? "fb"
        : "other";
    const list = jobsByUser.get(j.userId) ?? [];
    list.push({ schedDate: j.schedDate, kind, pay: j.pay, postLink: j.postLink });
    jobsByUser.set(j.userId, list);
  }
  const liveByUser = new Map(
    [...jobsByUser.entries()].map(([userId, list]) => [
      userId,
      computePostingPay(periodStart, periodEnd, list),
    ]),
  );

  const savedRows = await db
    .select()
    .from(payroll)
    .where(and(eq(payroll.periodStart, periodStart), eq(payroll.periodEnd, periodEnd)));
  const savedByUser = new Map(savedRows.map((r) => [r.userId, r]));

  const result = staff.map((u) => {
    const saved = savedByUser.get(u.id);
    const live = liveByUser.get(u.id);
    return {
      userId: u.id,
      name: u.name,
      staffId: u.staffId,
      staffType: u.staffType,
      icPassport: u.icPassport,
      payType: u.payType,
      payRate: u.payRate,
      bankName: u.bankName,
      bankAccount: u.bankAccount,
      jobsCount: saved ? saved.jobsCount : (live?.jobsCount ?? 0),
      jobsPay: saved ? saved.jobsPay : (live?.jobsPay ?? 0).toFixed(2),
      baseSalary: saved?.baseSalary ?? "0",
      // The weekly full-week bonus goes in Allowance so it shows as its own
      // line on the payslip.
      allowance: saved ? saved.allowance : (live?.weekBonus ?? 0).toFixed(2),
      deduction: saved?.deduction ?? "0",
      note: saved ? (saved.note ?? "") : live?.hasPostingJobs ? postingPayNote(live) : "",
      // Live breakdown (even when a saved payslip exists) so admin can see
      // if the saved numbers are out of date.
      postingBreakdown: live?.hasPostingJobs ? postingPayNote(live) : null,
      postingBreakdownEn: live?.hasPostingJobs ? postingPayNoteEn(live) : null,
      payrollId: saved?.id ?? null,
      payrollCode: saved?.payrollCode ?? null,
      status: saved?.status ?? null,
      issuedDate: saved ? saved.createdAt.toISOString().slice(0, 10) : null,
      periodType: saved?.periodType ?? "custom",
    };
  });

  return NextResponse.json({ rows: result });
}
