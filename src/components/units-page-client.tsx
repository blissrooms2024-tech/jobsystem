"use client";

import { useMemo, useState } from "react";
import { UnitRow } from "@/components/unit-row";
import { NewUnitForm } from "@/components/new-unit-form";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { matchesQuery } from "@/lib/search";

type UnitData = {
  id: string;
  unitCode: string;
  unitName: string;
  property: string | null;
  lat: number;
  lon: number;
  radiusM: number;
};

export function UnitsPageClient({ rows }: { rows: UnitData[] }) {
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(
    () => rows.filter((u) => matchesQuery([u.unitCode, u.unitName, u.property], search)),
    [rows, search],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">
          <Bi zh="单位" en="Units" />
        </h1>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("搜索编号/名称/物业...", "Search")}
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
                + <Bi zh="新增单位" en="Add unit" />
              </>
            )}
          </button>
        </div>
      </div>

      {showAdd ? (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
          <NewUnitForm />
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="stack-table w-full min-w-[560px] text-left text-sm">
          <thead className="bg-neutral-50 text-neutral-500">
            <tr>
              <th className="px-3 py-2"><Bi zh="编号" en="Code" /></th>
              <th className="px-3 py-2"><Bi zh="名称" en="Name" /></th>
              <th className="px-3 py-2"><Bi zh="物业" en="Property" /></th>
              <th className="px-3 py-2"><Bi zh="坐标" en="Lat/Lon" /></th>
              <th className="px-3 py-2"><Bi zh="半径" en="Radius" /></th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <UnitRow
                key={u.id}
                id={u.id}
                unitCode={u.unitCode}
                unitName={u.unitName}
                property={u.property}
                lat={u.lat}
                lon={u.lon}
                radiusM={u.radiusM}
              />
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-sm text-neutral-500">
            <Bi zh="没有符合的单位" en="No matching units" />
          </p>
        ) : null}
      </div>
    </div>
  );
}
