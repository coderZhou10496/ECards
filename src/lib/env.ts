import { z } from "zod";

/**
 * 服务端环境变量校验。
 * 只允许服务端模块导入（不要被 "use client" 组件引用）。
 * 采用惰性解析：首次使用时校验并缓存，缺失/非法立即抛错，避免生产带病运行。
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /** 后台同源地址（兼容旧配置）；多域名模式下等价于 ADMIN_URL */
    APP_URL: z.url({ message: "APP_URL 必须是合法 URL，例如 http://localhost:3000" }),
    APP_TIMEZONE: z.string().min(1).default("Asia/Shanghai"),

    // ---------- 域名体系（《时屿域名体系规范》）----------
    /** 生产多二级域名分流的开关；本地必须为 false */
    ENABLE_MULTI_DOMAIN: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    /** 品牌官网（www），用于元信息与根域名跳转 */
    SITE_URL: z.url({ message: "SITE_URL 必须是合法 URL" }).optional(),
    /** 客户展示端，用于生成分享链接与二维码，禁止用请求 Host 拼接 */
    LOVE_URL: z.url({ message: "LOVE_URL 必须是合法 URL" }).optional(),
    /** 商家后台，管理端 Cookie 与同源校验以此为准 */
    ADMIN_URL: z.url({ message: "ADMIN_URL 必须是合法 URL" }).optional(),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL 不能为空")
      .refine((v) => v.startsWith("postgresql://") || v.startsWith("postgres://"), {
        message: "DATABASE_URL 必须是 postgresql:// 连接串",
      }),

    AUTH_SECRET: z
      .string()
      .min(32, "AUTH_SECRET 至少 32 个字符，请用 openssl rand -base64 36 生成"),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(8),

    ADMIN_INIT_USERNAME: z.string().min(3).max(64).optional(),
    ADMIN_INIT_PASSWORD: z.string().min(10).optional(),
    ADMIN_INIT_DISPLAY_NAME: z.string().max(64).optional(),

    STORAGE_DRIVER: z.enum(["local", "oss"]).default("local"),
    LOCAL_STORAGE_DIR: z.string().min(1).default("./.storage"),
    OSS_REGION: z.string().optional(),
    OSS_BUCKET: z.string().optional(),
    OSS_ENDPOINT: z.string().optional(),
    OSS_ACCESS_KEY_ID: z.string().optional(),
    OSS_ACCESS_KEY_SECRET: z.string().optional(),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
    UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),

    /** 原图上传上限：超过即拒绝；5MB～该值的图片会被自动压到 5MB 以内 */
    MAX_IMAGE_SIZE_MB: z.coerce.number().int().min(1).max(50).default(30),
    MAX_AUDIO_SIZE_MB: z.coerce.number().int().min(1).max(50).default(10),

    CRON_SECRET: z.string().min(16).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER === "oss") {
      const required = [
        "OSS_REGION",
        "OSS_BUCKET",
        "OSS_ACCESS_KEY_ID",
        "OSS_ACCESS_KEY_SECRET",
      ] as const;
      for (const key of required) {
        if (!value[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `STORAGE_DRIVER=oss 时必须配置 ${key}`,
          });
        }
      }
    }
    if (value.NODE_ENV === "production" && !value.CRON_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["CRON_SECRET"],
        message: "生产环境必须配置 CRON_SECRET（用于到期扫描接口）",
      });
    }

    // 多域名模式：三个域名必须齐全、HTTPS、且互不相同，否则分流规则会产生歧义
    if (value.ENABLE_MULTI_DOMAIN) {
      const domains = [
        ["SITE_URL", value.SITE_URL],
        ["LOVE_URL", value.LOVE_URL],
        ["ADMIN_URL", value.ADMIN_URL],
      ] as const;

      for (const [key, url] of domains) {
        if (!url) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `ENABLE_MULTI_DOMAIN=true 时必须配置 ${key}`,
          });
          continue;
        }
        if (!url.startsWith("https://")) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} 在多域名模式下必须是 https:// 地址`,
          });
        }
      }

      const hostnames = domains
        .map(([, url]) => {
          try {
            return url ? new URL(url).hostname.toLowerCase() : "";
          } catch {
            return "";
          }
        })
        .filter(Boolean);

      if (hostnames.length === 3 && new Set(hostnames).size !== 3) {
        ctx.addIssue({
          code: "custom",
          path: ["SITE_URL"],
          message: "SITE_URL / LOVE_URL / ADMIN_URL 必须是三个不同的主机名",
        });
      }

      if (value.ADMIN_URL) {
        try {
          const adminOrigin = new URL(value.ADMIN_URL).origin;
          const appOrigin = new URL(value.APP_URL).origin;
          if (adminOrigin !== appOrigin) {
            ctx.addIssue({
              code: "custom",
              path: ["APP_URL"],
              message: "多域名模式下 APP_URL 必须与 ADMIN_URL 同源（后台会话与同源校验依赖它）",
            });
          }
        } catch {
          // 上面的 URL 校验已经覆盖格式错误
        }
      }
    }
  })
  .transform((value) => ({
    ...value,
    // 未能配置时回落到 APP_URL：本地开发与单域名部署只填一个地址即可
    SITE_URL: value.SITE_URL ?? value.APP_URL,
    LOVE_URL: value.LOVE_URL ?? value.APP_URL,
    ADMIN_URL: value.ADMIN_URL ?? value.APP_URL,
  }));

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

/** 读取并校验环境变量；只输出字段名与原因，不输出真实值。 */
export function serverEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`环境变量校验失败：\n${detail}`);
  }

  cached = parsed.data;
  return cached;
}

/** 仅供测试使用：清空缓存，便于切换环境变量后重新校验。 */
export function resetServerEnvCache(): void {
  cached = null;
}
