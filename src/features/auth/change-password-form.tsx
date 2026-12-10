"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-line bg-paper px-4 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-rose";

type FieldName = "currentPassword" | "newPassword" | "confirmPassword";

/** 统计密码包含的字符类别数量（与 schema 规则一致） */
function countCategories(value: string): number {
  return [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(value)).length;
}

export function ChangePasswordForm({ mustChangePassword }: { mustChangePassword: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<FieldName, string>>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function update(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function validate(): boolean {
    const next: Partial<Record<FieldName, string>> = {};

    if (!values.currentPassword) next.currentPassword = "请输入当前密码";

    if (values.newPassword.length < 10) {
      next.newPassword = "新密码至少 10 位";
    } else if (countCategories(values.newPassword) < 2) {
      next.newPassword = "新密码需包含字母、数字、符号中的至少两类";
    } else if (values.newPassword === values.currentPassword) {
      next.newPassword = "新密码不能与当前密码相同";
    }

    if (values.confirmPassword !== values.newPassword) {
      next.confirmPassword = "两次输入的新密码不一致";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await apiRequest<{ revokedSessions: number }>("/api/admin/auth/change-password", {
        method: "POST",
        json: values,
      });
      setSuccess(true);
      // 稍作停留让用户看到成功提示，再回到概览
      window.setTimeout(() => {
        router.replace("/admin/dashboard");
        router.refresh();
      }, 800);
    } catch (error) {
      const fields = fieldErrors(error) as Partial<Record<FieldName, string>>;
      if (Object.keys(fields).length > 0) {
        setErrors(fields);
      } else {
        setFormError(error instanceof ApiError ? error.message : "修改失败，请稍后重试");
      }
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="bg-rose-soft/50 rounded-xl px-4 py-6 text-center">
        <p className="text-rose-deep text-sm font-medium">密码已更新</p>
        <p className="text-ink-soft mt-1 text-xs">正在返回概览页…</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {mustChangePassword ? (
        <p className="rounded-xl bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
          这是首次登录，请先设置一个新密码（至少 10 位，含字母、数字、符号中的两类）。
        </p>
      ) : null}

      <div>
        <label htmlFor="currentPassword" className="text-ink-soft text-xs font-medium">
          当前密码
        </label>
        <input
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={(event) => update("currentPassword", event.target.value)}
          className={inputClass}
          disabled={submitting}
        />
        {errors.currentPassword ? (
          <p className="text-rose-deep mt-1.5 text-[11px]">{errors.currentPassword}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="newPassword" className="text-ink-soft text-xs font-medium">
          新密码
        </label>
        <input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={(event) => update("newPassword", event.target.value)}
          className={inputClass}
          disabled={submitting}
        />
        {errors.newPassword ? (
          <p className="text-rose-deep mt-1.5 text-[11px]">{errors.newPassword}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="confirmPassword" className="text-ink-soft text-xs font-medium">
          确认新密码
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(event) => update("confirmPassword", event.target.value)}
          className={inputClass}
          disabled={submitting}
        />
        {errors.confirmPassword ? (
          <p className="text-rose-deep mt-1.5 text-[11px]">{errors.confirmPassword}</p>
        ) : null}
      </div>

      {formError ? (
        <p
          role="alert"
          className="border-rose/30 bg-rose-soft/60 text-rose-deep rounded-xl border px-4 py-3 text-xs leading-5"
        >
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="bg-rose hover:bg-rose-deep disabled:bg-rose/50 h-11 w-full rounded-xl text-sm font-medium text-white transition-colors disabled:cursor-not-allowed"
      >
        {submitting ? "提交中…" : "确认修改"}
      </button>
    </form>
  );
}
