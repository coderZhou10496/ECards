import { NextResponse } from "next/server";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

/** 容器健康检查：进程存活 + 数据库连通性（不泄露任何内部信息） */
export async function GET() {
  const startedAt = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        success: true,
        data: {
          status: "ok",
          database: "up",
          // 存储驱动只报类型，不暴露 bucket/endpoint
          storage: process.env.STORAGE_DRIVER === "oss" ? "oss" : "local",
          latencyMs: Date.now() - startedAt,
          time: new Date().toISOString(),
        },
        message: "healthy",
      },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVICE_UNAVAILABLE", message: "数据库不可用" },
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
