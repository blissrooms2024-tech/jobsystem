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
                "这半个月（或上半个月）有完成的 Posting 任务，补开下半个月的单？（已经有单的不会重复）",
                "Open the next half-month for posting tasks completed this half (or the last)? (Halves that already have jobs are skipped)",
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
                `开了 ${data.halvesOpened} 个任务，共 ${data.created} 张单${data.alreadyThere ? `；${data.alreadyThere} 个任务本来就有单` : ""}`,
                `Opened ${data.halvesOpened} task(s), ${data.created} job(s)${data.alreadyThere ? `; ${data.alreadyThere} already had jobs` : ""}`,
              ),
            );
            router.refresh();
          });
        }}
        className="inline-flex items-center gap-1 rounded-md border border-purple-200 px-3 py-1.5 text-sm text-purple-800 hover:bg-purple-50 disabled:opacity-60"
      >
        <Zap size={14} />
        <Bi zh="补开下半个月的单" en="Open next half-month" />
      </button>
      {msg ? <span className="text-xs text-neutral-600">{msg}</span> : null}
    </div>
  );
}
