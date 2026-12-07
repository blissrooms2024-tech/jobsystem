"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { resetPasswordWithToken } from "@/app/forgot-password/actions";
import { PASSWORD_RULE, passwordProblem } from "@/lib/password-rule";
import { Bi } from "@/components/bi";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!token) {
    return (
      <p className="max-w-sm text-center text-sm text-red-600">
        <Bi zh="链接不完整，请回登入页再按「忘记密码」" en="This link is incomplete — request a new one from the login page" />
      </p>
    );
  }

  if (done) {
    return (
      <div className="w-full max-w-sm space-y-4 text-center text-sm">
        <p className="rounded-md bg-green-50 px-3 py-3 text-green-800">
          <Bi zh="新密码设好了，可以用新密码登入。" en="Your new password is set — you can log in with it now." />
        </p>
        <Link href="/login" className="inline-block rounded-md bg-purple-700 px-4 py-2 font-medium text-white hover:bg-purple-800">
          <Bi zh="去登入" en="Go to login" />
        </Link>
      </div>
    );
  }

  const ok = password.length > 0 && !passwordProblem(password);

  return (
    <form
      className="w-full max-w-sm space-y-4"
      action={(formData: FormData) => {
        setError(null);
        formData.set("token", token);
        startTransition(async () => {
          const result = await resetPasswordWithToken(formData);
          if ("error" in result) setError(result.error);
          else setDone(true);
        });
      }}
    >
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">
          <Bi zh="新密码" en="New password" />
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 pr-10 text-sm outline-none focus:border-purple-500"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            tabIndex={-1}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className={`text-xs ${password && !ok ? "text-amber-700" : "text-neutral-500"}`}>
          {ok ? "✓ " : ""}
          <Bi zh={PASSWORD_RULE.zh} en={PASSWORD_RULE.en} />
        </p>
      </div>
      <div className="space-y-1">
        <label htmlFor="confirm" className="text-sm font-medium">
          <Bi zh="再输入一次" en="Type it again" />
        </label>
        <input
          id="confirm"
          name="confirm"
          type={show ? "text" : "password"}
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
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
        disabled={isPending || !ok || password !== confirm}
        className="w-full rounded-md bg-purple-700 px-3 py-2 text-sm font-medium text-white hover:bg-purple-800 disabled:opacity-60"
      >
        {isPending ? <Bi zh="处理中..." en="Saving..." /> : <Bi zh="设新密码" en="Set new password" />}
      </button>
    </form>
  );
}
