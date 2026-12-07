"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { matchesQuery } from "@/lib/search";
import { MobileCards, Pill } from "@/components/mobile-cards";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-neutral-200 text-neutral-600",
};
const STATUS_LABEL: Record<string, { zh: string; en: string }> = {
  pending: { zh: "待审批", en: "Pending" },
  approved: { zh: "已批准", en: "Approved" },
  rejected: { zh: "已拒绝", en: "Rejected" },
  cancelled: { zh: "已取消", en: "Cancelled" },
};

type Row = {
  id: string;
  leaveCode: string;
  type: string;
  startDate: string;
  endDate: string;
  days: string;
  status: string;
  employeeName: string;
  employeeStaffId: string | null;
  employeeUserCode: string;
};

export function LeavesListClient({ rows, isAdmin }: { rows: Row[]; isAdmin: boolean }) {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const months = useMemo(() => {
    const set = new Set(rows.map((r) => r.startDate.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (!matchesQuery([r.employeeName, r.employeeStaffId, r.type], search)) return false;
      // Pending requests always stay visible regardless of month, so a
      // request from an earlier month never silently falls out of view
      // before it's been acted on.
      if (month && r.status !== "pending" && r.startDate.slice(0, 7) !== month) return false;
      return true;
    });
  }, [rows, search, month]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {isAdmin ? (
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("搜索员工姓名/类型...", "Search")}
            className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm sm:w-64"
          />
        ) : null}
        <span className="text-sm text-neutral-500">
          {search ? (
            <Bi zh={`共 ${rows.length} 个，筛选出 ${filtered.length} 个`} en={`${filtered.length} of ${rows.length}`} />
          ) : (
            <Bi zh={`共 ${rows.length} 个`} en={`${rows.length} total`} />
          )}
        </span>
        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm"
        >
          <option value="">{t("全部月份", "All months")}</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <p className="w-full text-xs text-neutral-400">
          <Bi zh="待审批的请假无论哪个月份都会显示" en="Pending requests always show regardless of month" />
        </p>
      </div>

      <MobileCards
        empty={<Bi zh="没有符合的请假记录" en="No matching leave requests" />}
        cards={filtered.map((r) => ({
          key: r.id,
          href: `/leaves/${r.id}`,
          title: isAdmin ? (
            <>
              <span className="font-normal text-neutral-400">{r.employeeStaffId ?? r.employeeUserCode}</span>{" "}
              {r.employeeName}
            </>
          ) : (
            r.type
          ),
          titleNote: isAdmin ? r.type : undefined,
          badge: (
            <Pill className={STATUS_STYLE[r.status]}>
              <Bi zh={STATUS_LABEL[r.status].zh} en={STATUS_LABEL[r.status].en} />
            </Pill>
          ),
          sub: r.startDate === r.endDate ? r.startDate : `${r.startDate} ~ ${r.endDate}`,
          value: t(`${r.days} 天`, `${r.days} day(s)`),
        }))}
      />

      <div className="hidden overflow-x-auto rounded-lg border border-neutral-200 sm:block">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              {isAdmin ? <th className="px-3 py-2"><Bi zh="员工" en="Employee" /></th> : null}
              <th className="px-3 py-2"><Bi zh="类型" en="Type" /></th>
              <th className="px-3 py-2"><Bi zh="日期" en="Dates" /></th>
              <th className="px-3 py-2"><Bi zh="天数" en="Days" /></th>
              <th className="px-3 py-2"><Bi zh="状态" en="Status" /></th>
              <th className="px-3 py-2"><Bi zh="操作" en="Actions" /></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr
                key={r.id}
                onClick={() => router.push(`/leaves/${r.id}`)}
                className="cursor-pointer border-t border-neutral-100 hover:bg-purple-50"
              >
                {isAdmin ? (
                  <td className="px-3 py-2 font-medium text-purple-700">
                    <span className="text-xs font-normal text-neutral-400">
                      {r.employeeStaffId ?? r.employeeUserCode}
                    </span>{" "}
                    {r.employeeName}
                  </td>
                ) : null}
                <td className={isAdmin ? "px-3 py-2" : "px-3 py-2 font-medium text-purple-700"}>{r.type}</td>
                <td className="px-3 py-2">
                  {r.startDate} ~ {r.endDate}
                </td>
                <td className="px-3 py-2">{r.days}</td>
                <td className="px-3 py-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLE[r.status])}>
                    <Bi zh={STATUS_LABEL[r.status].zh} en={STATUS_LABEL[r.status].en} />
                  </span>
                </td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  <Link
                    href={`/leaves/${r.id}`}
                    title={t("查看", "View")}
                    aria-label={t("查看", "View")}
                    className="rounded-md border border-neutral-200 px-1.5 py-1 text-sm hover:bg-white"
                  >
                    👁
                  </Link>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 6 : 5} className="px-3 py-6 text-center text-neutral-400">
                  <Bi zh="没有符合的请假记录" en="No matching leave requests" />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
