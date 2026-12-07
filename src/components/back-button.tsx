"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Bi } from "@/components/bi";

// Pages visited inside the system in this browser tab, oldest first. Kept in
// sessionStorage (one per tab), so a link opened fresh from an email,
// WhatsApp or a new tab starts with just that page — "back" then goes one
// level up instead of leaving the system. window.history.length can't tell
// these apart: it also counts pages from other sites.
const TRAIL_KEY = "back-trail";
const TRAIL_MAX = 50;

function readTrail(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(TRAIL_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeTrail(trail: string[]) {
  try {
    sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail.slice(-TRAIL_MAX)));
  } catch {
    // Storage blocked (private mode): back just goes one level up.
  }
}

// A page whose "up" isn't simply the parent path (e.g. a contact, shown at
// /resources/123 but listed under /contacts) says so with <BackTarget>.
let backTarget: { path: string; href: string } | null = null;

/** Renders nothing; tells the header's back button where "up" is for this page. */
export function BackTarget({ href }: { href: string }) {
  const pathname = usePathname();
  useEffect(() => {
    backTarget = { path: pathname, href };
    return () => {
      if (backTarget?.path === pathname) backTarget = null;
    };
  }, [pathname, href]);
  return null;
}

// Where "back" goes when there's no previous page in the system: one level
// up, e.g. /jobs/123 → /jobs.
function parentPath(pathname: string): string {
  if (backTarget?.path === pathname) return backTarget.href;
  if (pathname === "/payroll/me") return "/"; // /payroll sends agents back here
  const parts = pathname.split("/").filter(Boolean);
  parts.pop();
  return parts.length ? `/${parts.join("/")}` : "/";
}

/**
 * "← 返回" in the dashboard header, on every page except the home page.
 * Goes back to the previous page in the system, or one level up if there
 * isn't one.
 */
export function BackButton() {
  const router = useRouter();
  const pathname = usePathname();

  // Record every page (home included) so "back" knows what came before.
  useEffect(() => {
    if (!pathname) return;
    const trail = readTrail();
    if (trail[trail.length - 2] === pathname) trail.pop(); // went back
    else if (trail[trail.length - 1] !== pathname) trail.push(pathname);
    writeTrail(trail);
  }, [pathname]);

  if (!pathname || pathname === "/") return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (readTrail().length > 1) router.back();
        else router.push(parentPath(pathname));
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm text-neutral-700 hover:bg-neutral-50 sm:border-purple-600 sm:text-white sm:hover:bg-purple-800"
    >
      <ArrowLeft size={15} />
      <Bi zh="返回" en="Back" />
    </button>
  );
}
