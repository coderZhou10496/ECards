import { redirect } from "next/navigation";
import { getAuthContext } from "@/server/auth/guard";
import { LoginForm } from "@/features/auth/login-form";

export const metadata = {
  title: "商家登录",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  // 用真实会话校验判断是否已登录（不能只依赖 Cookie 是否存在）
  const context = await getAuthContext();
  if (context) {
    redirect(context.admin.mustChangePassword ? "/admin/change-password" : "/admin/dashboard");
  }

  return (
    <main className="bg-paper relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-12">
      <div
        aria-hidden
        className="bg-rose-soft pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full opacity-60 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-muted text-[11px] tracking-[0.4em]">SHIYU</p>
          <h1 className="text-ink mt-3 font-serif text-2xl">时屿 · 商家后台</h1>
          <p className="text-muted mt-2 text-xs">仅限商家登录，客户通过专属链接访问</p>
        </div>

        <div className="border-line rounded-3xl border bg-white/90 p-7 shadow-[0_18px_50px_-28px_rgba(34,30,31,0.35)] backdrop-blur">
          <LoginForm />
        </div>

        <p className="text-muted mt-6 text-center text-[11px] leading-5">
          短时间内多次密码错误会暂时限制登录，稍后再试即可
        </p>
      </div>
    </main>
  );
}
