"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";

export function UserRow({
  id,
  name,
  username,
  staffId,
  staffType,
  phone,
  active,
  bankName,
  bankAccount,
}: {
  id: string;
  name: string;
  username: string;
  staffId: string | null;
  staffType: string | null;
  phone: string | null;
  active: boolean;
  bankName: string | null;
  bankAccount: string | null;
}) {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [isPending, startTransition] = useTransition();
  const [resetInfo, setResetInfo] = useState<{ tempPassword: string; emailSent: boolean } | null>(null);
  const [deleteError, setDeleteError] = useState<{ zh: string; en: string } | null>(null);

  return (
    <tr
      className="cursor-pointer border-t border-neutral-100 align-middle hover:bg-purple-50"
      onClick={() => router.push(`/users/${id}`)}
    >
      <td className="whitespace-nowrap px-3 py-1.5">
        <Link href={`/users/${id}`} className="font-medium text-purple-700 hover:underline">
          {name}
        </Link>
        <span className="ml-1.5 text-xs text-neutral-400">{username}</span>
      </td>
      <td className="whitespace-nowrap px-3 py-1.5" data-zh="编号" data-en="ID">{staffId ?? "-"}</td>
      <td className="whitespace-nowrap px-3 py-1.5">{staffType ?? "-"}</td>
      <td className="whitespace-nowrap px-3 py-1.5" data-zh="📞" data-en="📞">{phone ?? "-"}</td>
      <td className="px-3 py-1.5" data-zh="🏦" data-en="🏦">
        {bankName || bankAccount
          ? [bankName, bankAccount].filter(Boolean).join(" · ")
          : "-"}
      </td>
      <td className="whitespace-nowrap px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await fetch(`/api/users/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ active: !active }),
              });
              router.refresh();
            });
          }}
          className={
            active
              ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
              : "rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-600"
          }
        >
          <Bi zh={active ? "在职" : "停用"} en={active ? "Active" : "Inactive"} />
        </button>
      </td>
      <td className="whitespace-nowrap px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={isPending}
            title={t("重置密码", "Reset password")}
            aria-label={t("重置密码", "Reset password")}
            onClick={() => {
              startTransition(async () => {
                const res = await fetch(`/api/users/${id}/reset-password`, { method: "POST" });
                if (res.ok) {
                  const data = await res.json();
                  setResetInfo({ tempPassword: data.tempPassword, emailSent: data.emailSent });
                }
              });
            }}
            className="rounded-md border border-neutral-200 px-1 py-0.5 text-xs hover:bg-neutral-50"
          >
            🔑
          </button>
          <button
            type="button"
            disabled={isPending}
            title={t("删除账号", "Delete account")}
            aria-label={t("删除账号", "Delete account")}
            onClick={() => {
              if (
                !confirm(
                  t(`确定要删除 ${name} 的账号吗？此操作无法撤销。`, `Delete ${name}'s account? This can't be undone.`),
                )
              ) {
                return;
              }
              setDeleteError(null);
              startTransition(async () => {
                const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
                if (!res.ok) {
                  const data = await res.json().catch(() => ({}));
                  setDeleteError({
                    zh: typeof data.errorZh === "string" ? data.errorZh : "删除失败",
                    en: typeof data.errorEn === "string" ? data.errorEn : "Failed to delete",
                  });
                  return;
                }
                router.refresh();
              });
            }}
            className="rounded-md border border-red-200 px-1 py-0.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 size={12} />
          </button>
        </div>
        {resetInfo ? (
          <p className="mt-1 text-xs">
            <Bi zh="新密码" en="New password" />{" "}
            <code className="rounded bg-neutral-100 px-1">{resetInfo.tempPassword}</code>
            <br />
            <span className={resetInfo.emailSent ? "text-emerald-700" : "text-amber-700"}>
              {resetInfo.emailSent ? (
                <Bi zh="已发邮件通知员工" en="Emailed to the employee" />
              ) : (
                <Bi zh="邮件未发送，请手动告知" en="Email not sent — please tell them yourself" />
              )}
            </span>
          </p>
        ) : null}
        {deleteError ? (
          <p className="mt-1 max-w-[200px] text-xs whitespace-normal text-red-600">
            <Bi zh={deleteError.zh} en={deleteError.en} />
          </p>
        ) : null}
      </td>
    </tr>
  );
}
