"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Bi } from "@/components/bi";

// Where "back" goes when there's no previous page (link opened fresh from
// an email, WhatsApp or a new tab): one level up, e.g. /jobs/123 → /jobs.
function parentPath(pathname: string): string {
  if (pathname === "/payroll/me") return "/"; // /payroll sends agents back here
  const parts = pathname.split("/").filter(Boolean);
  parts.pop();
  return parts.length ? `/${parts.join("/")}` : "/";
}

/**
 * "← 返回" in the dashboard header, on every page except the home page.
 * Goes back to the previous page, or one level up if there isn't one.
 */
export function BackButton() {
  const router = useRouter();
  const pathname = usePathname();
  if (!pathname || pathname === "/") return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(parentPath(pathname));
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm text-neutral-700 hover:bg-neutral-50 sm:border-purple-600 sm:text-white sm:hover:bg-purple-800"
    >
      <ArrowLeft size={15} />
      <Bi zh="返回" en="Back" />
    </button>
  );
}
