"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/app/forgot-password/actions";
import { Bi } from "@/components/bi";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="w-full max-w-sm space-y-4 text-sm">
        <div className="space-y-2 rounded-md bg-green-50 px-3 py-3 text-green-800">
          <p>
            <Bi
              zh="如果这个户口有登记 email，重设链接已经寄去那个 email 了（30 分钟内有效），记得也看看垃圾邮件。"
              en="If this account has an email on file, a reset link has been sent there (valid for 30 minutes) — check your spam folder too."
            />
          </p>
          <p>
            <Bi
              zh="如果户口没有 email，我们已经通知 Admin 帮你重设，Admin 会把临时密码发给你。"
              en="If the account has no email, the admin has been told and will send you a temporary password."
            />
          </p>
        </div>
        <p className="text-center">
          <Link href="/login" className="text-purple-700 underline">
            <Bi zh="回登入页" en="Back to login" />
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form
      className="w-full max-w-sm space-y-4"
      action={(formData: FormData) => {
        setError(null);
        startTransition(async () => {
          const result = await requestPasswordReset(formData);
          if ("error" in result) setError(result.error);
          else setDone(true);
        });
      }}
    >
      <p className="text-sm text-neutral-600">
        <Bi
          zh="输入你的用户名或 email，我们会寄重设密码的链接给你。"
          en="Enter your username or email and we'll send you a link to reset your password."
        />
      </p>
      <div className="space-y-1">
        <label htmlFor="identifier" className="text-sm font-medium">
          <Bi zh="用户名或 Email" en="Username or email" />
        </label>
        <input
          id="identifier"
          name="identifier"
          required
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-purple-500"
        />
      </div>
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-purple-700 px-3 py-2 text-sm font-medium text-white hover:bg-purple-800 disabled:opacity-60"
      >
        {isPending ? <Bi zh="处理中..." en="Sending..." /> : <Bi zh="寄重设链接" en="Send reset link" />}
      </button>
      <p className="text-center text-sm">
        <Link href="/login" className="text-purple-700 underline">
          <Bi zh="回登入页" en="Back to login" />
        </Link>
      </p>
    </form>
  );
}
