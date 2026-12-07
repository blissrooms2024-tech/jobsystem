import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { Bi } from "@/components/bi";

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-purple-50/50 px-4">
      <div className="text-center">
        <h1 className="text-xl font-semibold text-purple-900">Bliss Rooms Job System</h1>
        <p className="text-sm text-neutral-500">
          <Bi zh="忘记密码" en="Forgot password" />
        </p>
      </div>
      <ForgotPasswordForm />
      <p className="text-xs text-neutral-400">© {new Date().getFullYear()} Bliss Rooms</p>
    </main>
  );
}
