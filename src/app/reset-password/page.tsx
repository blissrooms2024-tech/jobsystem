import { ResetPasswordForm } from "@/components/reset-password-form";
import { Bi } from "@/components/bi";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-purple-50/50 px-4">
      <div className="text-center">
        <h1 className="text-xl font-semibold text-purple-900">Bliss Rooms Job System</h1>
        <p className="text-sm text-neutral-500">
          <Bi zh="设新密码" en="Set a new password" />
        </p>
      </div>
      <ResetPasswordForm token={token ?? ""} />
      <p className="text-xs text-neutral-400">© {new Date().getFullYear()} Bliss Rooms</p>
    </main>
  );
}
