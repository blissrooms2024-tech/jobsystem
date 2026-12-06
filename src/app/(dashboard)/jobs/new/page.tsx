import { eq, isNotNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db";
import { jobTypes, jobs, units, users } from "@/db/schema";
import { NewJobForm } from "@/components/new-job-form";
import { mergeProjectSuggestions } from "@/lib/job-projects";
import { maxSchedulableDate } from "@/lib/job-timing";
import { Bi } from "@/components/bi";

export default async function NewJobPage() {
  const session = await auth();
  if (!["boss", "admin", "supervisor"].includes(session!.user.role)) notFound();

  const [unitRows, jobTypeRows, employeeRows, titleRows, projectRows] = await Promise.all([
    db.select().from(units),
    db.select().from(jobTypes).where(eq(jobTypes.active, true)),
    db.select().from(users).where(eq(users.active, true)).orderBy(users.staffId, users.userCode),
    db.selectDistinct({ title: jobs.title }).from(jobs).orderBy(jobs.title),
    db.selectDistinct({ project: jobs.project }).from(jobs).where(isNotNull(jobs.project)),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">
        <Bi zh="新任务" en="New job" />
      </h1>
      <NewJobForm
        units={unitRows.map((u) => ({ id: u.id, label: u.unitName }))}
        jobTypes={jobTypeRows.map((jt) => ({ id: jt.id, label: jt.typeName, pay: jt.pay }))}
        employees={employeeRows
          .filter((u) => {
            if (session!.user.role === "supervisor") {
              return u.id === session!.user.id || u.supervisorId === session!.user.id;
            }
            // Admin may also assign a job to themselves, to test the agent
            // screens from "自己当 Posting Agent".
            return u.role === "employee" || u.role === "supervisor" || u.id === session!.user.id;
          })
          .map((u) => ({ id: u.id, label: `${u.staffId ?? u.userCode} · ${u.name}` }))}
        titleSuggestions={titleRows.map((t) => t.title)}
        projectSuggestions={mergeProjectSuggestions(projectRows.map((r) => r.project))}
        maxDate={maxSchedulableDate()}
      />
    </div>
  );
}
