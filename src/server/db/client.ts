import { PrismaPg } from "@prisma/adapter-pg";
import { serverEnv } from "../../lib/env";
import { PrismaClient } from "./generated/client";

/**
 * Prisma 7 必须显式使用 driver adapter。
 * 注意：本文件刻意不加 `import "server-only"`，因为 seed 脚本（tsx）需要复用同一实例；
 * 应用代码请从 `@/server/db` 导入，那一层带 server-only 守卫。
 */
function createPrismaClient(): PrismaClient {
  const env = serverEnv();

  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: 10,
    // pg 默认无连接超时，这里显式设置，避免数据库不可用时请求长时间挂起
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
  });

  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { ecardsPrisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.ecardsPrisma ?? createPrismaClient();

// 开发环境热更新会重复执行模块，复用全局实例避免连接泄漏
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.ecardsPrisma = prisma;
}
