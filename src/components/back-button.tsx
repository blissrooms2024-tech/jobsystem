"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Bi } from "@/components/bi";

/**
 * "← 返回" — goes back to the page the person came from. If there's nothing
 * to go back to (link opened fresh, e.g. from an email or a new tab), it
 * goes to `fallbackHref` instead of doing nothing.
 */
export function BackButton({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(fallbackHref);
      }}
      className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2.5 py-1 text-sm text-neutral-700 hover:bg-neutral-50"
    >
      <ArrowLeft size={15} />
      <Bi zh="返回" en="Back" />
    </button>
  );
}
