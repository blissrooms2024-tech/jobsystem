import Link from "next/link";
import { and, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { jobs, units, users } from "@/db/schema";
import { cn } from "@/lib/utils";
import { JOB_STATUS_LABEL } from "@/lib/job-status";
import { myToday } from "@/lib/job-timing";
import { JobsListClient } from "@/components/jobs-list-client";
import { JobsDatePicker } from "@/components/jobs-date-picker";
import { JobsAssigneeFilter } from "@/components/jobs-assignee-filter";
import { Bi } from "@/components/bi";
import { AutoCreateJobsButton } from "@/components/auto-create-jobs-button";

function addMonths(monthStr: string, delta: number) {
  const [y, m] = monthStr.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; date?: string; month?: string; assignee?: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const isAdmin = ["boss", "admin", "supervisor"].includes(user.role);
  const { status, date, month: monthParam, assignee } = await searchParams;

  // A specific-day link (e.g. from the calendar) always wins over the month
  // filter. Otherwise, default to the current month — showing every job
  // ever created was unusably long.
  const showAll = monthParam === "all";
  const month =
    !date && !showAll && monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : myToday().slice(0, 7);

  const conditions = [];
  let teamIds: string[] | null = null;
  if (!isAdmin) {
    conditions.push(eq(jobs.assignedTo, user.id));
  } else if (user.role === "supervisor") {
    const subordinates = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.supervisorId, user.id));
    teamIds = [user.id, ...subordinates.map((s) => s.id)];
    conditions.push(inArray(jobs.assignedTo, teamIds));
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    conditions.push(eq(jobs.schedDate, date));
  } else if (!showAll) {
    const [y, m] = month.split("-").map(Number);
    const monthStart = `${month}-01`;
    const monthEnd = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
    conditions.push(gte(jobs.schedDate, monthStart), lte(jobs.schedDate, monthEnd));
  }
  if (isAdmin && assignee) {
    conditions.push(eq(jobs.assignedTo, assignee));
  }

  // How many jobs each status tab holds, for the same month/date/person —
  // worked out before the status filter is added.
  const statusCountRows = await db
    .select({ status: jobs.status, count: sql<number>`count(*)::int` })
    .from(jobs)
    .where(conditions.length ? and(...conditions) : undefined)
    .groupBy(jobs.status);
  const statusCounts: Record<string, number> = {};
  for (const r of statusCountRows) statusCounts[r.status] = Number(r.count);
  const totalCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  if (status)
    conditions.push(
      eq(jobs.status, status as "assigned" | "in_progress" | "completed" | "cancelled" | "missed"),
    );

  const employeeOptions = isAdmin
    ? await db
        .select({ id: users.id, name: users.name, staffId: users.staffId, userCode: users.userCode })
        .from(users)
        .where(teamIds ? inArray(users.id, teamIds) : eq(users.active, true))
        .orderBy(users.staffId, users.userCode)
    : [];

  const rows = await db
    .select({
      id: jobs.id,
      jobCode: jobs.jobCode,
      title: jobs.title,
      project: jobs.project,
      status: jobs.status,
      schedDate: jobs.schedDate,
      endTime: jobs.endTime,
      pay: jobs.pay,
      unitName: units.unitName,
      assigneeName: users.name,
      assigneeStaffId: users.staffId,
      assigneeUserCode: users.userCode,
    })
    .from(jobs)
    .leftJoin(units, eq(jobs.unitId, units.id))
    .leftJoin(users, eq(jobs.assignedTo, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(jobs.schedDate, users.staffId, users.userCode)
    .limit(500);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">
          <Bi zh="任务" en="Jobs" />
          {date ? (
            <span className="ml-2 text-sm font-normal text-neutral-500">
              {date}{" "}
              <Link href="/jobs" className="underline">
                <Bi zh="清除" en="clear" />
              </Link>
            </span>
          ) : null}
        </h1>
        {isAdmin ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {user.role === "boss" || user.role === "admin" ? <AutoCreateJobsButton /> : null}
            <Link
              href="/jobs/new"
              className="rounded-md bg-purple-700 hover:bg-purple-800 px-3 py-2 text-sm font-medium text-white"
            >
              + <Bi zh="新任务" en="New job" />
            </Link>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {!date ? (
          <>
            <Link
              href={`/jobs?month=${addMonths(month, -1)}${status ? `&status=${status}` : ""}${assignee ? `&assignee=${assignee}` : ""}`}
              className="rounded-md border border-neutral-300 px-2 py-1"
            >
              ‹
            </Link>
            <span className="font-medium">{showAll ? <Bi zh="全部" en="All" /> : month}</span>
            <Link
              href={`/jobs?month=${addMonths(month, 1)}${status ? `&status=${status}` : ""}${assignee ? `&assignee=${assignee}` : ""}`}
              className="rounded-md border border-neutral-300 px-2 py-1"
            >
              ›
            </Link>
            {!showAll ? (
              <Link
                href={`/jobs?month=all${status ? `&status=${status}` : ""}${assignee ? `&assignee=${assignee}` : ""}`}
                className="ml-1 text-xs text-neutral-500 underline"
              >
                <Bi zh="查看全部" en="Show all time" />
              </Link>
            ) : (
              <Link
                href={`/jobs${assignee ? `?assignee=${assignee}` : ""}`}
                className="ml-1 text-xs text-neutral-500 underline"
              >
                <Bi zh="只看本月" en="Back to this month" />
              </Link>
            )}
          </>
        ) : null}
        <JobsDatePicker value={date} status={status} assignee={assignee} />
        {isAdmin ? (
          <JobsAssigneeFilter
            value={assignee}
            options={employeeOptions.map((e) => ({ id: e.id, label: `${e.staffId ?? e.userCode} · ${e.name}` }))}
            status={status}
            date={date}
            month={month}
            showAll={showAll}
          />
        ) : null}
      </div>

      {/* One swipeable row on a phone, wrapping on a computer. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 text-sm sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {["", "assigned", "in_progress", "completed", "cancelled", "missed"].map((s) => {
          const params = new URLSearchParams();
          if (s) params.set("status", s);
          // A specific date filter takes precedence over month, same as the
          // rest of this page — dropping it here (as this used to) meant
          // picking a status silently threw away the date filter and fell
          // back to the whole month.
          if (date) params.set("date", date);
          else if (showAll) params.set("month", "all");
          else params.set("month", month);
          if (assignee) params.set("assignee", assignee);
          return (
            <Link
              key={s || "all"}
              href={`/jobs?${params.toString()}`}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 whitespace-nowrap",
                (status || "") === s
                  ? "bg-purple-700 hover:bg-purple-800 text-white"
                  : "bg-neutral-100 text-neutral-700",
              )}
            >
              {s ? <Bi zh={JOB_STATUS_LABEL[s].zh} en={JOB_STATUS_LABEL[s].en} /> : <Bi zh="全部" en="All" />}{" "}
              <span className={(status || "") === s ? "text-purple-200" : "text-neutral-400"}>
                {s ? (statusCounts[s] ?? 0) : totalCount}
              </span>
            </Link>
          );
        })}
      </div>

      <JobsListClient
        rows={rows}
        isAdmin={isAdmin}
        canDelete={user.role === "boss" || user.role === "admin"}
      />
    </div>
  );
}
