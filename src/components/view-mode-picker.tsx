"use client";

import { useMemo, useState, useTransition } from "react";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { switchViewAction } from "@/app/(dashboard)/actions";

type Agent = { id: string; label: string; staffType: string | null };

// Shown to boss/admin right after logging in (and from the header's
// "切换身份" button): use the system as Admin, as a posting agent on your
// own jobs, or step into a specific agent's account.
export function ViewModePicker({
  agents,
  currentMode,
  currentAgentId,
  realName,
  openOnLoad,
}: {
  agents: Agent[];
  currentMode: "admin" | "self_agent" | "as_agent" | null;
  currentAgentId: string | null;
  realName: string;
  openOnLoad: boolean;
}) {
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [open, setOpen] = useState(openOnLoad);
  const [agentId, setAgentId] = useState(currentMode === "as_agent" && currentAgentId ? currentAgentId : "");
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? agents.filter((a) => a.label.toLowerCase().includes(q)) : agents;
  }, [agents, query]);

  const choose = (mode: "admin" | "self_agent" | "as_agent") => {
    startTransition(async () => {
      await switchViewAction(mode, mode === "as_agent" ? agentId : undefined);
    });
  };

  const modeLabel =
    currentMode === "self_agent"
      ? t("Agent（自己）", "Agent (myself)")
      : currentMode === "as_agent"
        ? t("代入 Agent", "As agent")
        : "Admin";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-50 sm:border-purple-600 sm:text-white sm:hover:bg-purple-800"
      >
        🔄 {modeLabel} · <Bi zh="切换身份" en="Switch" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl">
            <div>
              <h2 className="text-lg font-semibold text-neutral-900">
                <Bi zh="你要用什么身份进入？" en="How do you want to use the system?" />
              </h2>
              <p className="text-xs text-neutral-500">{realName}</p>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={() => choose("admin")}
              className="block w-full rounded-lg border border-neutral-200 p-3 text-left hover:border-purple-400 hover:bg-purple-50 disabled:opacity-50"
            >
              <p className="font-medium text-neutral-900">👑 Admin</p>
              <p className="text-xs text-neutral-500">
                <Bi zh="平时管理系统的画面" en="The normal admin screens" />
              </p>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => choose("self_agent")}
              className="block w-full rounded-lg border border-neutral-200 p-3 text-left hover:border-purple-400 hover:bg-purple-50 disabled:opacity-50"
            >
              <p className="font-medium text-neutral-900">
                🙋 <Bi zh="自己当 Posting Agent" en="Posting Agent (myself)" />
              </p>
              <p className="text-xs text-neutral-500">
                <Bi
                  zh="跟 agent 一样的画面，只看到派给你自己的单 — 测试用，不会动到别人"
                  en="Same screens as an agent, only your own jobs — safe for testing"
                />
              </p>
            </button>

            <div className="space-y-2 rounded-lg border border-neutral-200 p-3">
              <p className="font-medium text-neutral-900">
                👤 <Bi zh="代入某个 Agent" en="Step into an agent's account" />
              </p>
              <p className="text-xs text-neutral-500">
                <Bi
                  zh="看到他的单，也可以帮他交单；系统会在单的备注写明是你代交的"
                  en="See their jobs and submit for them; the job notes record that you did it"
                />
              </p>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("搜索名字或编号", "Search name or ID")}
                className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />
              <select
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                size={Math.min(6, Math.max(2, filtered.length))}
                className="w-full rounded-md border border-neutral-300 px-2 py-1 text-sm"
              >
                {filtered.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                    {a.staffType ? ` · ${a.staffType}` : ""}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isPending || !agentId}
                onClick={() => choose("as_agent")}
                className="w-full rounded-md bg-purple-700 px-3 py-2 text-sm font-medium text-white hover:bg-purple-800 disabled:opacity-50"
              >
                <Bi zh="代入这个 Agent" en="Use this agent" />
              </button>
            </div>

            {currentMode ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full text-center text-xs text-neutral-500 hover:underline"
              >
                <Bi zh="取消" en="Cancel" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
