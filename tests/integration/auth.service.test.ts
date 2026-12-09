import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { resetAll } from "@/server/auth/rate-limit";
import { resolveSession } from "@/server/auth/session";
import { prisma } from "@/server/db/client";
import * as authService from "@/server/services/auth.service";
import { AppError } from "@/server/utils/errors";

/**
 * 集成测试：真实 PostgreSQL + 真实密码哈希 + 真实会话表。
 * 运行：npm run db:up && npm run test:integration
 */

const runId = randomBytes(4).toString("hex");
const MAIN_USER = `it_main_${runId}`;
const FAIL_USER = `it_fail_${runId}`;
const MUST_CHANGE_USER = `it_must_${runId}`;
const PASSWORD = "It@Test-2026";
const NEW_PASSWORD = "It@New-2026x";

const createdAdminIds: string[] = [];

const meta = (ip: string) => ({ ip, userAgent: "vitest-integration" });

beforeAll(async () => {
  const [main, mustChange, lock] = await Promise.all([
    prisma.admin.create({
      data: {
        username: MAIN_USER,
        passwordHash: await hashPassword(PASSWORD),
        displayName: "集成测试主账号",
        role: "OPERATOR",
        mustChangePassword: false,
      },
    }),
    prisma.admin.create({
      data: {
        username: MUST_CHANGE_USER,
        passwordHash: await hashPassword(PASSWORD),
        displayName: "初始密码账号",
        role: "OWNER",
        mustChangePassword: true,
      },
    }),
    prisma.admin.create({
      data: {
        username: FAIL_USER,
        passwordHash: await hashPassword(PASSWORD),
        displayName: "失败计数测试账号",
        role: "VIEWER",
        mustChangePassword: false,
      },
    }),
  ]);

  createdAdminIds.push(main.id, mustChange.id, lock.id);
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({
    where: {
      OR: [{ actorId: { in: createdAdminIds } }, { targetId: { in: createdAdminIds } }],
    },
  });
  await prisma.session.deleteMany({ where: { adminId: { in: createdAdminIds } } });
  await prisma.admin.deleteMany({ where: { id: { in: createdAdminIds } } });
  await prisma.$disconnect();
});

describe("登录与会话（数据库集成）", () => {
  beforeAll(() => {
    resetAll();
  });

  it("正确密码登录成功，会话可被服务端解析", async () => {
    const result = await authService.login(
      { username: MAIN_USER, password: PASSWORD },
      meta("10.10.0.1"),
    );

    expect(result.admin.username).toBe(MAIN_USER);
    expect(result.session.token).toHaveLength(43);

    const resolved = await resolveSession(result.session.token);
    expect(resolved?.admin.id).toBe(result.admin.id);
    expect(resolved?.sessionId).toBe(result.session.sessionId);

    // 库里只保存哈希，不保存令牌明文
    const stored = await prisma.session.findUnique({ where: { id: result.session.sessionId } });
    expect(stored?.tokenHash).not.toBe(result.session.token);
    expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("错误密码返回 401，并累计失败次数", async () => {
    await expect(
      authService.login({ username: MAIN_USER, password: "wrong-password" }, meta("10.10.0.2")),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });

    const admin = await prisma.admin.findUnique({ where: { username: MAIN_USER } });
    expect(admin?.failedLoginCount).toBe(1);
  });

  it("不存在的账号返回同样的错误文案（不泄露账号是否存在）", async () => {
    let message = "";

    try {
      await authService.login(
        { username: `it_not_exist_${runId}`, password: "whatever-123" },
        meta("10.10.0.3"),
      );
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      message = (error as AppError).message;
    }

    expect(message).toBe("账号或密码不正确");
  });

  it("连续密码错误既不锁号也不限流，正确密码仍可登录", async () => {
    // 同一 IP 连续 6 次错误，超过「10 分钟 5 次」的统计阈值
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      await expect(
        authService.login({ username: FAIL_USER, password: `bad-${attempt}` }, meta("10.10.7.7")),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    }

    const afterFailures = await prisma.admin.findUnique({ where: { username: FAIL_USER } });
    expect(afterFailures?.failedLoginCount).toBeGreaterThanOrEqual(6);
    expect(afterFailures?.lockedUntil).toBeNull();

    // 同一 IP 继续用正确密码登录，不受频率统计影响
    const result = await authService.login(
      { username: FAIL_USER, password: PASSWORD },
      meta("10.10.7.7"),
    );
    expect(result.admin.username).toBe(FAIL_USER);

    // 超阈值的失败仍要进审计，并带 overRateLimit 标记，便于事后排查
    const audit = await prisma.auditLog.findFirst({
      where: { actorId: afterFailures?.id, action: "LOGIN_FAILED" },
      orderBy: { createdAt: "desc" },
    });
    expect((audit?.metadata as { overRateLimit?: boolean } | null)?.overRateLimit).toBe(true);
  });

  it("登录成功后清空失败计数", async () => {
    const result = await authService.login(
      { username: MUST_CHANGE_USER, password: PASSWORD },
      meta("10.10.2.1"),
    );

    expect(result.admin.mustChangePassword).toBe(true);

    const admin = await prisma.admin.findUnique({ where: { username: MUST_CHANGE_USER } });
    expect(admin?.failedLoginCount).toBe(0);
    expect(admin?.lastLoginAt).not.toBeNull();
  });

  it("登出后会话立即失效", async () => {
    const login = await authService.login(
      { username: MAIN_USER, password: PASSWORD },
      meta("10.10.3.1"),
    );

    const context = await resolveSession(login.session.token);
    expect(context).not.toBeNull();

    await authService.logout(login.session.token, context, meta("10.10.3.1"));

    expect(await resolveSession(login.session.token)).toBeNull();
  });
});

describe("修改密码（数据库集成）", () => {
  it("旧密码错误时拒绝修改", async () => {
    const login = await authService.login(
      { username: MAIN_USER, password: PASSWORD },
      meta("10.10.4.1"),
    );
    const context = await resolveSession(login.session.token);
    if (!context) throw new Error("测试前置失败：会话未建立");

    await expect(
      authService.changePassword(
        context,
        {
          currentPassword: "not-the-password",
          newPassword: NEW_PASSWORD,
          confirmPassword: NEW_PASSWORD,
        },
        meta("10.10.4.1"),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // 密码未被改动
    const admin = await prisma.admin.findUnique({ where: { username: MAIN_USER } });
    expect(admin?.passwordHash).toBeTruthy();
    expect(
      await authService.login({ username: MAIN_USER, password: PASSWORD }, meta("10.10.4.2")),
    ).toBeTruthy();
  });

  it("改密成功：新密码生效、旧密码失效、其它会话被撤销", async () => {
    const sessionA = await authService.login(
      { username: MAIN_USER, password: PASSWORD },
      meta("10.10.5.1"),
    );
    const sessionB = await authService.login(
      { username: MAIN_USER, password: PASSWORD },
      meta("10.10.5.2"),
    );

    const context = await resolveSession(sessionA.session.token);
    if (!context) throw new Error("测试前置失败：会话未建立");

    const result = await authService.changePassword(
      context,
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
      meta("10.10.5.1"),
    );

    expect(result.revokedSessions).toBeGreaterThanOrEqual(1);

    // 当前会话保留，其它会话撤销
    expect(await resolveSession(sessionA.session.token)).not.toBeNull();
    expect(await resolveSession(sessionB.session.token)).toBeNull();

    // 旧密码失效
    await expect(
      authService.login({ username: MAIN_USER, password: PASSWORD }, meta("10.10.5.3")),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    // 新密码可用
    const relogin = await authService.login(
      { username: MAIN_USER, password: NEW_PASSWORD },
      meta("10.10.5.4"),
    );
    expect(relogin.admin.username).toBe(MAIN_USER);

    const admin = await prisma.admin.findUnique({ where: { username: MAIN_USER } });
    expect(admin?.mustChangePassword).toBe(false);
    expect(admin?.passwordChangedAt).not.toBeNull();
  });
});
