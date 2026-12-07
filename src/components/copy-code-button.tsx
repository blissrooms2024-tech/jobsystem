"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { Bi } from "@/components/bi";

/** Shows a code with a copy button — for pasting into a bank transfer reference. */
export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked: the code is still on screen to copy by hand.
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1 text-sm font-semibold tracking-wide text-purple-800 hover:bg-purple-100"
    >
      {code}
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span className="text-xs font-normal">
        {copied ? <Bi zh="已复制" en="Copied" /> : <Bi zh="复制" en="Copy" />}
      </span>
    </button>
  );
}
