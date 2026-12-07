"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export type MobileCard = {
  key: string;
  /** Where tapping the card goes. */
  href?: string;
  /** Line 1, left (bold, purple). */
  title: ReactNode;
  /** Line 1, after the title in grey (e.g. place or type). */
  titleNote?: ReactNode;
  /** Line 1, right (usually a status pill). */
  badge?: ReactNode;
  /** Line 2, left (grey). */
  sub?: ReactNode;
  /** Line 2, right (usually money or a number). */
  value?: ReactNode;
  /** Small buttons on the far right; taps on them don't open the card. */
  actions?: ReactNode;
};

/**
 * The phone version of a table: one 2-line card per row. Rendered only below
 * the `sm` breakpoint — pair it with the table wrapped in `hidden sm:block`.
 */
export function MobileCards({
  cards,
  empty,
  className,
}: {
  cards: MobileCard[];
  empty?: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  if (cards.length === 0) {
    return <p className={cn("py-6 text-center text-sm text-neutral-400 sm:hidden", className)}>{empty}</p>;
  }
  return (
    <ul
      className={cn(
        "divide-y divide-neutral-100 overflow-hidden rounded-lg border border-neutral-200 bg-white sm:hidden",
        className,
      )}
    >
      {cards.map((c) => (
        <li
          key={c.key}
          onClick={c.href ? () => router.push(c.href!) : undefined}
          className={cn("flex items-center gap-2 px-3 py-2", c.href && "cursor-pointer active:bg-purple-50")}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-purple-700">
                {c.title}
                {c.titleNote ? <span className="font-normal text-neutral-500"> · {c.titleNote}</span> : null}
              </span>
              {c.badge ? <span className="shrink-0">{c.badge}</span> : null}
            </div>
            {c.sub || c.value ? (
              <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-neutral-500">
                <span className="truncate">{c.sub}</span>
                {c.value ? <span className="shrink-0 text-neutral-800">{c.value}</span> : null}
              </div>
            ) : null}
          </div>
          {c.actions ? (
            <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
              {c.actions}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Small status pill used on cards. */
export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", className)}>{children}</span>;
}
