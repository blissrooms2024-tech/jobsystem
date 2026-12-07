"use client";

import { useMemo, useState } from "react";
import { JobTypeRow } from "@/components/job-type-row";
import { NewJobTypeForm } from "@/components/new-job-type-form";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { matchesQuery } from "@/lib/search";

type JobTypeData = {
  id: string;
  typeName: string;
  pay: string;
  active: boolean;
  requiresPostLink: boolean;
};

export function JobTypesPageClient({ rows }: { rows: JobTypeData[] }) {
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(() => rows.filter((jt) => matchesQuery([jt.typeName], search)), [rows, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">
          <Bi zh="工种" en="Job Types" />
        </h1>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("搜索工种...", "Search")}
            className="min-w-0 flex-1 rounded-md border border-neutral-300 px-3 py-1.5 text-sm sm:w-56 sm:flex-none"
          />
          <span className="text-sm text-neutral-500">
            {search ? (
              <Bi zh={`共 ${rows.length} 个，筛选出 ${filtered.length} 个`} en={`${filtered.length} of ${rows.length}`} />
            ) : (
              <Bi zh={`共 ${rows.length} 个`} en={`${rows.length} total`} />
            )}
          </span>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded-md bg-purple-700 hover:bg-purple-800 px-3 py-1.5 text-sm font-medium text-white"
          >
            {showAdd ? (
              <Bi zh="取消" en="Cancel" />
            ) : (
              <>
                + <Bi zh="新增工种" en="Add job type" />
              </>
            )}
          </button>
        </div>
      </div>

      {showAdd ? (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
          <NewJobTypeForm />
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="stack-table w-full max-w-2xl text-left text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              <th className="px-3 py-2"><Bi zh="名称" en="Name" /></th>
              <th className="px-3 py-2"><Bi zh="单价" en="Pay" /></th>
              <th className="px-3 py-2"><Bi zh="状态" en="Status" /></th>
              <th className="px-3 py-2"><Bi zh="需提交链接" en="Needs link" /></th>
              <th className="px-3 py-2"><Bi zh="操作" en="Actions" /></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((jt) => (
              <JobTypeRow
                key={jt.id}
                id={jt.id}
                typeName={jt.typeName}
                pay={jt.pay}
                active={jt.active}
                requiresPostLink={jt.requiresPostLink}
              />
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-sm text-neutral-500">
            <Bi zh="没有符合的工种" en="No matching job types" />
          </p>
        ) : null}
      </div>
    </div>
  );
}
