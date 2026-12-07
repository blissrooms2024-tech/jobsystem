"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney, cn } from "@/lib/utils";
import { matchesQuery } from "@/lib/search";
import { JOB_STATUS_LABEL, JOB_STATUS_STYLE } from "@/lib/job-status";
import { JobRowActions } from "@/components/job-row-actions";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";

type Row = {
  id: string;
  jobCode: string;
  title: string;
  project: string | null;
  status: string;
  schedDate: string;
  endTime: string | null;
  pay: string;
  unitName: string | null;
  assigneeName: string | null;
  assigneeStaffId: string | null;
  assigneeUserCode: string | null;
};

// Matches jobEndInstant's default in job-timing.ts — a blank end time still
// means "due by end of day", so show that instead of a blank cell.
function formatDeadline(endTime: string | null): string {
  return (endTime ?? "23:59").slice(0, 5);
}

// "12月1日 星期二" / "Tue, 1 Dec" — the day heading on phone cards.
function dayLabel(date: string, lang: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (lang === "en") {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${days[dow]}, ${d} ${months[m - 1]}`;
  }
  const days = ["日", "一", "二", "三", "四", "五", "六"];
  return `${m}月${d}日 星期${days[dow]}`;
}

export function JobsListClient({
  rows,
  isAdmin,
  canDelete,
}: {
  rows: Row[];
  isAdmin: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const [bulkError, setBulkError] = useState<string | null>(null);
  // Phone cards hide the checkboxes until "选择" is pressed.
  const [selectMode, setSelectMode] = useState(false);

  const filtered = useMemo(
    () => rows.filter((r) => matchesQuery([r.assigneeName, r.assigneeStaffId, r.assigneeUserCode], search)),
    [rows, search],
  );

  // Phone view: jobs grouped by day, in the same order as the table.
  const byDay = useMemo(() => {
    const groups: { date: string; rows: Row[] }[] = [];
    for (const r of filtered) {
      const last = groups[groups.length - 1];
      if (last && last.date === r.schedDate) last.rows.push(r);
      else groups.push({ date: r.schedDate, rows: [r] });
    }
    return groups;
  }, [filtered]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  const toggleAll = () => {
    setSelected(allFilteredSelected ? new Set() : new Set(filtered.map((r) => r.id)));
  };

  const toggleDay = (dayRows: Row[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = dayRows.every((r) => next.has(r.id));
      for (const r of dayRows) {
        if (allOn) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkDelete = () => {
    if (selected.size === 0) return;
    if (
      !confirm(
        t(`删除选中的 ${selected.size} 个任务？此操作无法撤销。`, `Delete ${selected.size} selected jobs? This can't be undone.`),
      )
    )
      return;
    setBulkError(null);
    startTransition(async () => {
      const ids = Array.from(selected);
      const results = await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
          return { id, ok: res.ok };
        }),
      );
      const failed = results.filter((r) => !r.ok).length;
      const succeeded = results.length - failed;
      setSelected(new Set());
      if (failed > 0) {
        setBulkError(
          t(
            `已删除 ${succeeded} 个，${failed} 个无法删除（可能已连结已发放工资）。`,
            `Deleted ${succeeded}, ${failed} couldn't be deleted (possibly linked to paid payroll).`,
          ),
        );
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("搜索姓名/编号...", "Search name/ID")}
          className="min-w-0 flex-1 rounded-md border border-neutral-300 px-3 py-1.5 text-sm sm:w-64 sm:flex-none"
        />
        <span className="text-sm text-neutral-500">
          {search ? (
            <Bi zh={`共 ${rows.length} 个，筛选出 ${filtered.length} 个`} en={`${filtered.length} of ${rows.length}`} />
          ) : (
            <Bi zh={`共 ${rows.length} 个`} en={`${rows.length} total`} />
          )}
        </span>
        {canDelete ? (
          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelected(new Set());
            }}
            className="rounded-md border border-neutral-200 px-2.5 py-1 text-sm hover:bg-neutral-50 sm:hidden"
          >
            {selectMode ? <Bi zh="完成" en="Done" /> : <Bi zh="选择" en="Select" />}
          </button>
        ) : null}
        {canDelete && selectMode ? (
          <button
            type="button"
            onClick={toggleAll}
            className="rounded-md border border-purple-200 px-2.5 py-1 text-sm text-purple-700 hover:bg-purple-50 sm:hidden"
          >
            {allFilteredSelected ? (
              <Bi zh="取消全选" en="Unselect all" />
            ) : (
              <Bi zh={`全选 ${filtered.length}`} en={`Select all ${filtered.length}`} />
            )}
          </button>
        ) : null}
        {canDelete && selected.size > 0 ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neutral-500">
              <Bi zh={`已选 ${selected.size} 项`} en={`${selected.size} selected`} />
            </span>
            <button
              type="button"
              disabled={isPending}
              onClick={bulkDelete}
              className="rounded-md border border-red-200 px-3 py-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Bi zh="删除选中" en="Delete selected" />
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="rounded-md border border-neutral-200 px-3 py-1.5 hover:bg-neutral-50"
            >
              <Bi zh="取消选择" en="Clear" />
            </button>
          </div>
        ) : null}
      </div>
      {bulkError ? <p className="text-sm text-red-600">{bulkError}</p> : null}

      {/* Phone: one 2-line card per job, grouped by day. */}
      <div className="space-y-3 sm:hidden">
        {byDay.map((group) => {
          const done = group.rows.filter((r) => r.status === "completed").length;
          const missed = group.rows.filter((r) => r.status === "missed").length;
          return (
            <section key={group.date}>
              <div className="mb-1 flex items-center justify-between px-0.5 text-xs text-neutral-500">
                {selectMode ? (
                  <label className="flex items-center gap-2 font-medium text-neutral-800">
                    <input
                      type="checkbox"
                      checked={group.rows.every((r) => selected.has(r.id))}
                      onChange={() => toggleDay(group.rows)}
                      aria-label={t("全选这天", "Select this day")}
                    />
                    {dayLabel(group.date, lang)}
                  </label>
                ) : (
                  <span className="font-medium text-neutral-800">{dayLabel(group.date, lang)}</span>
                )}
                <span>
                  {t(
                    `${group.rows.length}单 · ${done}完成${missed ? ` · ${missed} Missed` : ""}`,
                    `${group.rows.length} jobs · ${done} done${missed ? ` · ${missed} missed` : ""}`,
                  )}
                </span>
              </div>
              <ul className="divide-y divide-neutral-100 overflow-hidden rounded-lg border border-neutral-200 bg-white">
                {group.rows.map((row) => {
                  const place = row.project ?? row.unitName;
                  const deadline = formatDeadline(row.endTime);
                  return (
                    <li
                      key={row.id}
                      onClick={() => (selectMode ? toggleOne(row.id) : router.push(`/jobs/${row.id}`))}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 px-3 py-2 active:bg-purple-50",
                        selected.has(row.id) && "bg-purple-50",
                      )}
                    >
                      {selectMode ? (
                        <input
                          type="checkbox"
                          checked={selected.has(row.id)}
                          onChange={() => toggleOne(row.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={t("选择", "Select")}
                          className="shrink-0"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-purple-700">
                            {row.title}
                            {place ? <span className="font-normal text-neutral-500"> · {place}</span> : null}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                              JOB_STATUS_STYLE[row.status],
                            )}
                          >
                            <Bi zh={JOB_STATUS_LABEL[row.status].zh} en={JOB_STATUS_LABEL[row.status].en} />
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-neutral-500">
                          <span className="truncate">
                            {isAdmin && row.assigneeName ? (
                              <>
                                <span className="text-neutral-400">{row.assigneeStaffId ?? row.assigneeUserCode}</span>{" "}
                                {row.assigneeName}
                              </>
                            ) : null}
                            {deadline !== "23:59" ? (
                              <span className="text-amber-700">
                                {isAdmin && row.assigneeName ? " · " : ""}
                                {t(`截止 ${deadline}`, `Due ${deadline}`)}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-neutral-800">{formatMoney(row.pay)}</span>
                        </div>
                      </div>
                      {isAdmin && !selectMode ? (
                        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                          <JobRowActions jobId={row.id} status={row.status} canDelete={canDelete} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">
            <Bi zh="没有符合的任务" en="No matching jobs" />
          </p>
        ) : null}
      </div>

      {/* Computer: the full table. */}
      <div className="hidden overflow-x-auto rounded-lg border border-neutral-200 sm:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              {canDelete ? (
                <th className="w-8 px-3 py-2">
                  <input type="checkbox" checked={allFilteredSelected} onChange={toggleAll} aria-label={t("全选", "Select all")} />
                </th>
              ) : null}
              <th className="px-3 py-2"><Bi zh="日期" en="Date" /></th>
              <th className="px-3 py-2"><Bi zh="截止时间" en="Deadline" /></th>
              <th className="px-3 py-2"><Bi zh="标题" en="Title" /></th>
              <th className="px-3 py-2"><Bi zh="项目" en="Project" /></th>
              {isAdmin ? <th className="px-3 py-2"><Bi zh="负责人" en="Assignee" /></th> : null}
              <th className="px-3 py-2"><Bi zh="状态" en="Status" /></th>
              <th className="px-3 py-2"><Bi zh="工资" en="Pay" /></th>
              <th className="px-3 py-2"><Bi zh="操作" en="Actions" /></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr
                key={row.id}
                onClick={() => router.push(`/jobs/${row.id}`)}
                className="cursor-pointer border-t border-neutral-100 hover:bg-purple-50"
              >
                {canDelete ? (
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={() => toggleOne(row.id)}
                      aria-label={t("选择", "Select")}
                    />
                  </td>
                ) : null}
                <td className="px-3 py-2 text-neutral-500">{row.schedDate}</td>
                <td className="px-3 py-2 text-neutral-500">{formatDeadline(row.endTime)}</td>
                <td className="px-3 py-2 font-medium text-purple-700">{row.title}</td>
                <td className="px-3 py-2 text-neutral-500">{row.project ?? "-"}</td>
                {isAdmin ? (
                  <td className="px-3 py-2">
                    {row.assigneeName ? (
                      <>
                        <span className="text-xs text-neutral-400">
                          {row.assigneeStaffId ?? row.assigneeUserCode}
                        </span>{" "}
                        {row.assigneeName}
                      </>
                    ) : (
                      "-"
                    )}
                  </td>
                ) : null}
                <td className="px-3 py-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", JOB_STATUS_STYLE[row.status])}>
                    <Bi zh={JOB_STATUS_LABEL[row.status].zh} en={JOB_STATUS_LABEL[row.status].en} />
                  </span>
                </td>
                <td className="px-3 py-2">{formatMoney(row.pay)}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <div onClick={(e) => e.stopPropagation()}>
                    {isAdmin ? (
                      <JobRowActions jobId={row.id} status={row.status} canDelete={canDelete} />
                    ) : (
                      <Link
                        href={`/jobs/${row.id}`}
                        title={t("查看", "View")}
                        aria-label={t("查看", "View")}
                        className="rounded-md border border-neutral-200 px-1.5 py-1 text-sm hover:bg-white"
                      >
                        👁
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={(canDelete ? 1 : 0) + (isAdmin ? 8 : 7)} className="px-3 py-6 text-center text-neutral-400">
                  <Bi zh="没有符合的任务" en="No matching jobs" />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
