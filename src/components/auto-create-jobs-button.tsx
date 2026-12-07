"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Zap } from "lucide-react";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";

export function AutoCreateJobsButton() {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (
            !confirm(
              t(
                "过去 7 天完成的 Posting 单，补开 14 天后的同一个任务？（已经有的不会重复）",
                "For posting jobs completed in the last 7 days, open the same task 14 days later? (Ones already there are skipped)",
              ),
            )
          )
            return;
          setMsg(null);
          startTransition(async () => {
            const res = await fetch("/api/jobs/auto-create", { method: "POST" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setMsg(data.error ?? t("失败了，请再试", "Failed, try again"));
              return;
            }
            setMsg(
              t(
                `开了 ${data.created} 张单${data.alreadyThere ? `，${data.alreadyThere} 张本来就有` : ""}${data.skippedLeave ? `，${data.skippedLeave} 张因请假跳过` : ""}`,
                `Opened ${data.created} job(s)${data.alreadyThere ? `, ${data.alreadyThere} already there` : ""}${data.skippedLeave ? `, ${data.skippedLeave} skipped (leave)` : ""}`,
              ),
            );
            router.refresh();
          });
        }}
        className="inline-flex items-center gap-1 rounded-md border border-purple-200 px-3 py-1.5 text-sm text-purple-800 hover:bg-purple-50 disabled:opacity-60"
      >
        <Zap size={14} />
        <Bi zh="补开 14 天后的单" en="Fill in jobs 14 days ahead" />
      </button>
      {msg ? <span className="text-xs text-neutral-600">{msg}</span> : null}
    </div>
  );
}
