import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { proxyNoteUpdate } from "@/lib/acting-as";
import { rollForwardAfterComplete } from "@/lib/auto-jobs";
import { db } from "@/db";
import { jobs, jobTypes, users } from "@/db/schema";
import { assertWithinCheckinWindow, jobEndInstant } from "@/lib/job-timing";
import { assertTrainingComplete } from "@/lib/courses";
import { parsePhotos, requiredPhotoCount } from "@/lib/photos";
import { LINK_RULE_FROM, countPaidLinks, linkJobPay } from "@/lib/posting-pay";
import { cleanPostLinks, parsePostLinks, serializePostLinks } from "@/lib/post-links";

const bodySchema = z.object({
  lat: z.number().optional(),
  lon: z.number().optional(),
  postLink: z.string().optional(),
});

// One-step completion for jobs that don't require an on-site GPS check-in
// (e.g. Facebook posting, done from home) — mirrors the legacy sheet, where
// such jobs had identical CheckInTime and CheckOutTime timestamps. If the
// assignee's profile requires completion photos (DonePhotos > 0), that many
// must already be uploaded to the job.
//
// Admin/boss (and a supervisor completing their own team's job) can also
// mark a job completed directly — e.g. the employee forgot to check out but
// the work is confirmed done another way. That path skips the check-in
// window and photo-count checks the self-service employee path enforces,
// since admin is vouching for completion manually.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const [job] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Links are normally saved beforehand via the job page's link editor; a
  // link sent with the submit request (older clients) is added to them.
  const { links: extraLinks, invalid: invalidLink } = cleanPostLinks(
    parsePostLinks(parsed.data.postLink),
  );
  if (invalidLink) {
    return NextResponse.json({ error: `链接格式不正确 Invalid link: ${invalidLink}` }, { status: 400 });
  }
  const mergedPostLink = serializePostLinks([
    ...new Set([...parsePostLinks(job.postLink), ...extraLinks]),
  ]);

  const jobType = job.jobTypeId
    ? (await db.select().from(jobTypes).where(eq(jobTypes.id, job.jobTypeId)).limit(1))[0]
    : undefined;

  const isOwner = job.assignedTo === session.user.id;
  const isAdmin = ["boss", "admin", "supervisor"].includes(session.user.role);
  let assigneeSupervisorId: string | null = null;
  if (job.assignedTo) {
    const [assigneeRow] = await db
      .select({ supervisorId: users.supervisorId })
      .from(users)
      .where(eq(users.id, job.assignedTo))
      .limit(1);
    assigneeSupervisorId = assigneeRow?.supervisorId ?? null;
  }
  const isOwnTeam =
    session.user.role !== "supervisor" || isOwner || assigneeSupervisorId === session.user.id;
  const adminOverride = isAdmin && isOwnTeam && !isOwner;

  if (!isOwner && !adminOverride) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // Employees can only self-complete a still-open job; admin can also
  // rescue a job that already got auto-marked Missed (e.g. the work was
  // actually done but nobody checked in/out in time).
  const completableStatuses = adminOverride
    ? ["assigned", "in_progress", "missed"]
    : ["assigned", "in_progress"];
  if (!completableStatuses.includes(job.status)) {
    return NextResponse.json(
      { error: "此任务当前状态不能完成 This job cannot be completed right now" },
      { status: 409 },
    );
  }

  if (!adminOverride) {
    try {
      await assertTrainingComplete(session.user.id, job.jobTypeId);
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : "Training required" }, { status: 409 });
    }

    try {
      assertWithinCheckinWindow(job);
    } catch (err) {
      if (!job.reopened && Date.now() > jobEndInstant(job.schedDate, job.endTime)) {
        await db.update(jobs).set({ status: "missed" }).where(eq(jobs.id, id));
      }
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Outside completion window" },
        { status: 409 },
      );
    }

    const [assignee] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
    // Link-based job types only need the post link, not a completion photo
    // too — skip the employee's normal photo-required setting for those.
    const need = jobType?.requiresPostLink ? 0 : requiredPhotoCount(assignee?.donePhotos);
    if (need > 0) {
      const photoCount = parsePhotos(job.photos).length;
      if (photoCount < need) {
        return NextResponse.json(
          { error: `请先上传至少 ${need} 张照片 Please upload at least ${need} photos` },
          { status: 400 },
        );
      }
    }

    if (!job.project?.trim()) {
      return NextResponse.json(
        { error: "请先选择项目 Please choose the project first" },
        { status: 400 },
      );
    }

    if (jobType?.requiresPostLink && parsePostLinks(mergedPostLink).length === 0) {
      return NextResponse.json(
        { error: "请先填写帖子链接 Please enter the post link first" },
        { status: 400 },
      );
    }
    if (
      jobType?.requiresPostLink &&
      job.schedDate >= LINK_RULE_FROM &&
      countPaidLinks(mergedPostLink) === 0
    ) {
      return NextResponse.json(
        { error: "链接格式不对，请贴完整的帖子链接 (https://...) Please paste valid post links" },
        { status: 400 },
      );
    }
  }

  let pay = job.pay;
  if ((!pay || Number(pay) === 0) && jobType) {
    pay = jobType.pay;
  }
  // Mudah/iBilik: RM1 per different link, max 5 (see src/lib/posting-pay.ts).
  if (jobType?.requiresPostLink && job.schedDate >= LINK_RULE_FROM) {
    pay = linkJobPay(mergedPostLink, job.schedDate).toFixed(2);
  }

  const now = new Date();
  await db
    .update(jobs)
    .set({
      checkInTime: job.checkInTime ?? now,
      checkInLat: job.checkInLat ?? parsed.data.lat ?? null,
      checkInLon: job.checkInLon ?? parsed.data.lon ?? null,
      checkOutTime: now,
      checkOutLat: parsed.data.lat ?? null,
      checkOutLon: parsed.data.lon ?? null,
      status: "completed",
      ...proxyNoteUpdate(session, job.notes, "提交"),
      pay,
      postLink: mergedPostLink,
    })
    .where(eq(jobs.id, id));

  // Posting agents: a completion in one half-month opens the next half.
  await rollForwardAfterComplete(id);

  return NextResponse.json({ ok: true });
}
