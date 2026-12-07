"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney, cn } from "@/lib/utils";
import { DeletePayrollButton } from "@/components/delete-payroll-button";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { matchesQuery } from "@/lib/search";
import { MobileCards, Pill } from "@/components/mobile-cards";

type Row = {
  id: string;
  payrollCode: string;
  employeeName: string;
  employeeStaffId: string | null;
  employeeUserCode: string;
  periodStart: string;
  periodEnd: string;
  jobsPay: string;
  baseSalary: string;
  allowance: string;
  deduction: string;
  status: "draft" | "paid";
};

export function PayrollListClient({ rows, isAdmin }: { rows: Row[]; isAdmin: boolean }) {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [search, setSearch] = useState("");
  const currentMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [month, setMonth] = useState(currentMonth);

  // Always include the current month even if nothing's been generated for
  // it yet — otherwise the dropdown can only ever offer months that already
  // have a payslip, so admin can't pick the month they're about to work on.
  const months = useMemo(() => {
    const set = new Set(rows.map((r) => r.periodStart.slice(0, 7)));
    set.add(currentMonth);
    return Array.from(set).sort().reverse();
  }, [rows, currentMonth]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (month && r.periodStart.slice(0, 7) !== month) return false;
      if (!matchesQuery([r.employeeName, r.employeeStaffId], search)) return false;
      return true;
    });
  }, [rows, search, month]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("搜索员工姓名...", "Search employee")}
          className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm sm:w-56"
        />
        <span className="text-sm text-neutral-500">
          {search || month ? (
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
          <option value="">全部月份 All months</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <MobileCards
        empty={<Bi zh="没有符合的工资单" en="No matching payslips" />}
        cards={filtered.map((r) => {
          const net = Number(r.jobsPay) + Number(r.baseSalary) + Number(r.allowance) - Number(r.deduction);
          return {
            key: r.id,
            href: `/payroll/${r.id}`,
            title: (
              <>
                <span className="font-normal text-neutral-400">{r.employeeStaffId ?? r.employeeUserCode}</span>{" "}
                {r.employeeName}
              </>
            ),
            badge: (
              <Pill className={r.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                <Bi zh={r.status === "paid" ? "已发放" : "草稿"} en={r.status === "paid" ? "Paid" : "Draft"} />
              </Pill>
            ),
            sub: (
              <>
                {r.payrollCode} · {r.periodStart.slice(5)} ~ {r.periodEnd.slice(5)}
              </>
            ),
            value: <span className="font-medium">{formatMoney(net)}</span>,
            actions: isAdmin && r.status === "draft" ? <DeletePayrollButton payrollId={r.id} /> : undefined,
          };
        })}
      />

      <div className="hidden overflow-x-auto rounded-lg border border-neutral-200 sm:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              <th className="px-3 py-2"><Bi zh="编号" en="Code" /></th>
              <th className="px-3 py-2"><Bi zh="员工" en="Employee" /></th>
              <th className="px-3 py-2"><Bi zh="周期" en="Period" /></th>
              <th className="px-3 py-2"><Bi zh="净额" en="Net" /></th>
              <th className="px-3 py-2"><Bi zh="状态" en="Status" /></th>
              <th className="px-3 py-2"><Bi zh="操作" en="Actions" /></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const net =
                Number(r.jobsPay) + Number(r.baseSalary) + Number(r.allowance) - Number(r.deduction);
              return (
                <tr
                  key={r.id}
                  onClick={() => router.push(`/payroll/${r.id}`)}
                  className="cursor-pointer border-t border-neutral-100 hover:bg-purple-50"
                >
                  <td className="px-3 py-2">
                    <Link href={`/payroll/${r.id}`} className="font-medium text-purple-700 hover:underline">
                      {r.payrollCode}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-xs text-neutral-400">{r.employeeStaffId ?? r.employeeUserCode}</span>{" "}
                    {r.employeeName}
                  </td>
                  <td className="px-3 py-2">
                    {r.periodStart} ~ {r.periodEnd}
                  </td>
                  <td className="px-3 py-2">{formatMoney(net)}</td>
                  <td className="px-3 py-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        r.status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800",
                      )}
                    >
                      <Bi zh={r.status === "paid" ? "已发放" : "草稿"} en={r.status === "paid" ? "Paid" : "Draft"} />
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/payroll/${r.id}`}
                        title={t("查看", "View")}
                        aria-label={t("查看", "View")}
                        className="rounded-md border border-neutral-200 px-1.5 py-1 text-sm hover:bg-white"
                      >
                        👁
                      </Link>
                      {isAdmin && r.status === "draft" ? <DeletePayrollButton payrollId={r.id} /> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-neutral-400">
                  <Bi zh="没有符合的工资单" en="No matching payslips" />
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
