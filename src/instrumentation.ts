/**
 * Next.js 启动钩子：服务端启动时立即校验环境变量，配置错误直接失败，
 * 避免带着缺失的密钥/连接串进入运行状态。
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { serverEnv } = await import("@/lib/env");
  const env = serverEnv();

  const { logger } = await import("@/server/utils/logger");
  logger.info("服务端配置校验通过", {
    nodeEnv: env.NODE_ENV,
    timeZone: env.APP_TIMEZONE,
    storageDriver: env.STORAGE_DRIVER,
  });
}
