"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { signInWithCredentials } from "@/app/login/actions";
import { Bi } from "@/components/bi";

export function LoginForm() {
  const searchParams = useSearchParams();
  // Only allow same-site paths so ?callbackUrl= can't bounce users elsewhere.
  const rawCallback = searchParams.get("callbackUrl");
  const callbackUrl =
    rawCallback && rawCallback.startsWith("/") && !rawCallback.startsWith("//") ? rawCallback : "/";
  const [error, setError] = useState<{ zh: string; en: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className="w-full max-w-sm space-y-4"
      action={(formData: FormData) => {
        setError(null);
        startTransition(async () => {
          const result = await signInWithCredentials(formData);
          if (result?.error) {
            setError(result.error);
            return;
          }
          // Full page load instead of router.push + router.refresh: the new
          // session cookie is then guaranteed to be sent, and the proxy's
          // "logged-in users can't see /login" redirect can't race with a
          // client-side RSC request (which surfaced as "An unexpected
          // response was received from the server").
          window.location.assign(callbackUrl);
        });
      }}
    >
      <div className="space-y-1">
        <label htmlFor="username" className="text-sm font-medium">
          <Bi zh="用户名" en="Username" />
        </label>
        <input
          id="username"
          name="username"
          required
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-purple-500"
        />
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium">
            <Bi zh="密码" en="Password" />
          </label>
          <Link href="/forgot-password" className="text-xs text-purple-700 underline">
            <Bi zh="忘记密码？" en="Forgot password?" />
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 pr-10 text-sm outline-none focus:border-purple-500"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            tabIndex={-1}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          <Bi zh={error.zh} en={error.en} />
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-md bg-purple-700 hover:bg-purple-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {isPending ? <Bi zh="登录中..." en="Signing in..." /> : <Bi zh="登录" en="Sign in" />}
      </button>
      <p className="text-center text-sm">
        <Link href="/signup" className="text-purple-700 underline">
          <Bi zh="还没有账号？注册" en="No account yet? Sign up" />
        </Link>
      </p>
    </form>
  );
}
