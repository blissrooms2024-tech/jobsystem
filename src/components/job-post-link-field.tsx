"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Bi } from "@/components/bi";
import { useLang } from "@/lib/use-lang";
import { LINK_PAY, countPaidLinks, distinctPostLinks } from "@/lib/posting-pay";

// Lets admin view/add/correct the post link at any time, regardless of the
// job's status — the employee's own submit flow (JobCheckinActions) also
// writes this field, but only while the job is still open; admin needs a
// way to see and fix it afterwards too.
export function JobPostLinkField({
  jobId,
  initialValue,
}: {
  jobId: string;
  initialValue: string | null;
}) {
  const router = useRouter();
  const lang = useLang();
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const [value, setValue] = useState(initialValue ?? "");
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postLink: value.trim() || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === "string" ? data.error : t("保存失败", "Failed to save"));
        return;
      }
      setEditing(false);
      router.refresh();
    });
  };

  if (!editing) {
    const links = distinctPostLinks(value);
    return (
      <div className="col-span-2 space-y-1">
        {links.length > 0 ? (
          <PostLinkList text={value} />
        ) : value ? (
          <p className="break-all text-amber-700">{value}</p>
        ) : (
          <span className="text-neutral-400">
            <Bi zh="尚未填写" en="Not yet submitted" />
          </span>
        )}
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-md border border-neutral-200 px-2 py-0.5 text-xs hover:bg-neutral-50"
        >
          <Bi zh={value ? "编辑" : "填写"} en={value ? "Edit" : "Add"} />
        </button>
      </div>
    );
  }

  return (
    <div className="col-span-2 flex flex-wrap items-start gap-2">
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("一行一个链接", "One link per line")}
        rows={5}
        className="w-full rounded-md border border-neutral-300 px-2 py-1 text-sm"
      />
      <p className="w-full text-xs text-neutral-500">
        {t(
          `${countPaidLinks(value)} 个不同的链接 = RM${countPaidLinks(value) * LINK_PAY}`,
          `${countPaidLinks(value)} different link(s) = RM${countPaidLinks(value) * LINK_PAY}`,
        )}
      </p>
      <button
        type="button"
        disabled={isPending}
        onClick={save}
        className="rounded-md bg-purple-700 hover:bg-purple-800 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
      >
        <Bi zh="保存" en="Save" />
      </button>
      <button
        type="button"
        onClick={() => {
          setValue(initialValue ?? "");
          setEditing(false);
          setError(null);
        }}
        className="rounded-md border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-50"
      >
        <Bi zh="取消" en="Cancel" />
      </button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

/** Numbered, clickable list of the different links, with the paid count. */
export function PostLinkList({ text }: { text: string | null }) {
  const links = distinctPostLinks(text);
  const paid = countPaidLinks(text);
  return (
    <div className="space-y-0.5">
      <ol className="list-decimal space-y-0.5 pl-5">
        {links.map((l) => (
          <li key={l}>
            <a
              href={l}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 break-all text-purple-700 hover:underline"
            >
              <ExternalLink size={13} /> {l}
            </a>
          </li>
        ))}
      </ol>
      <p className="text-xs text-neutral-500">
        <Bi
          zh={`${paid} 个不同的链接 = RM${paid * LINK_PAY}`}
          en={`${paid} different link(s) = RM${paid * LINK_PAY}`}
        />
      </p>
    </div>
  );
}
