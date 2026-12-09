import { requirePageAdmin } from "@/server/auth/guard";
import { ChangePasswordForm } from "@/features/auth/change-password-form";

export const metadata = {
  title: "账号安全",
  robots: { index: false, follow: false },
};

export default async function ChangePasswordPage() {
  const context = await requirePageAdmin({ allowMustChangePassword: true });

  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <header>
        <h1 className="text-ink font-serif text-xl">账号安全</h1>
        <p className="text-muted mt-1 text-xs">
          修改后，其它设备上的登录状态会立即失效，当前设备保持登录。
        </p>
      </header>

      <div className="border-line rounded-2xl border bg-white p-6">
        <ChangePasswordForm mustChangePassword={context.admin.mustChangePassword} />
      </div>
    </div>
  );
}
