"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import type { CurrentAdmin } from "@/types/api";

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-line bg-paper px-4 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-rose";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [, startTransition] = useTransition();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const data = await apiRequest<{ admin: CurrentAdmin }>("/api/admin/auth/login", {
        method: "POST",
        json: { username: username.trim(), password },
      });

      const target = data.admin.mustChangePassword ? "/admin/change-password" : "/admin/dashboard";

      // 保持 submitting 状态，避免跳转瞬间重复提交
      startTransition(() => {
        router.replace(target);
        router.refresh();
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "登录失败，请稍后重试");
      setSubmitting(false);
      setPassword("");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div>
        <label htmlFor="username" className="text-ink-soft text-xs font-medium">
          账号
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={3}
          maxLength={64}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={inputClass}
          placeholder="请输入管理员账号"
          disabled={submitting}
        />
      </div>

      <div>
        <label htmlFor="password" className="text-ink-soft text-xs font-medium">
          密码
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
          placeholder="请输入登录密码"
          disabled={submitting}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="border-rose/30 bg-rose-soft/60 text-rose-deep rounded-xl border px-4 py-3 text-xs leading-5"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || username.trim().length < 3 || password.length === 0}
        className="bg-rose hover:bg-rose-deep disabled:bg-rose/50 h-11 w-full rounded-xl text-sm font-medium text-white transition-colors disabled:cursor-not-allowed"
      >
        {submitting ? "登录中…" : "登录"}
      </button>
    </form>
  );
}
