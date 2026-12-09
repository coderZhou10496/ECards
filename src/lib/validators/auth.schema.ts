import { z } from "zod";

/**
 * 认证相关的校验规则。
 * 放在 lib/ 而非 server/ 下的原因：前端表单与 Route Handler 共用同一份规则，
 * 避免「前端校验通过、后端拒绝」的两套逻辑。真正的安全校验永远在服务端执行。
 */

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "账号至少 3 个字符")
    .max(64, "账号最多 64 个字符")
    .regex(/^[A-Za-z0-9_.-]+$/, "账号只能包含字母、数字、下划线、点或短横线"),
  password: z.string().min(1, "请输入密码").max(128, "密码过长"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "请输入当前密码").max(128),
    newPassword: z
      .string()
      .min(10, "新密码至少 10 位")
      .max(128, "新密码不得超过 128 位")
      .refine(
        (value) =>
          [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((p) => p.test(value)).length >= 2,
        "新密码需包含字母、数字、符号中的至少两类",
      ),
    confirmPassword: z.string().min(1, "请再次输入新密码"),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: "两次输入的新密码不一致",
    path: ["confirmPassword"],
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    message: "新密码不能与当前密码相同",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
