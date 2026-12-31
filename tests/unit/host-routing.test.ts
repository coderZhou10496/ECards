import { describe, expect, it } from "vitest";
import { resolveHostRoute, type HostRoutingConfig } from "@/lib/host-routing";

const enabled: HostRoutingConfig = {
  enabled: true,
  siteUrl: "https://www.shiyuweb.cn",
  loveUrl: "https://love.shiyuweb.cn",
  adminUrl: "https://admin.shiyuweb.cn",
};

const route = (host: string | null, pathname: string, search = "", config = enabled) =>
  resolveHostRoute({ host, pathname, search, config });

describe("resolveHostRoute", () => {
  it("开关关闭时一律放行（单域名 / 本地开发）", () => {
    const config = { ...enabled, enabled: false };
    expect(route("whatever.example.com", "/admin/login", "", config)).toEqual({ type: "next" });
  });

  it("本地地址在多域名模式下仍放行", () => {
    expect(route("localhost:3000", "/admin/dashboard")).toEqual({ type: "next" });
    expect(route("127.0.0.1:3000", "/love/abc")).toEqual({ type: "next" });
  });

  it("未知 Host 一律 404", () => {
    expect(route("evil.example.com", "/admin/login")).toEqual({ type: "not-found" });
    expect(route(null, "/")).toEqual({ type: "not-found" });
  });

  it("根域名 301 到 www，保留路径与查询串", () => {
    expect(route("shiyuweb.cn", "/services", "?from=qr")).toEqual({
      type: "redirect",
      to: "https://www.shiyuweb.cn/services?from=qr",
    });
  });

  it("后台域：根路径进仪表盘，管理页面与 /api/admin 放行，其他 404", () => {
    expect(route("admin.shiyuweb.cn", "/")).toEqual({
      type: "redirect",
      to: "https://admin.shiyuweb.cn/admin/dashboard",
    });
    expect(route("admin.shiyuweb.cn", "/admin/orders")).toEqual({ type: "next" });
    expect(route("admin.shiyuweb.cn", "/api/admin/customers")).toEqual({ type: "next" });
    // 后台域需要承载「预览客户页」
    expect(route("admin.shiyuweb.cn", "/love/abcdef")).toEqual({ type: "next" });
    // 后台域可以预览资料收集页，但公开资料接口只在展示域开放
    expect(route("admin.shiyuweb.cn", "/collect/abcdef")).toEqual({ type: "next" });
    expect(route("admin.shiyuweb.cn", "/api/public/love/abc")).toEqual({ type: "not-found" });
    expect(route("admin.shiyuweb.cn", "/api/public/material/abc")).toEqual({ type: "not-found" });
    expect(route("admin.shiyuweb.cn", "/birthday/abcdef")).toEqual({ type: "not-found" });
  });

  it("展示域：客户页与 /api/public 放行，管理路径跳后台域", () => {
    expect(route("love.shiyuweb.cn", "/love/abcdef")).toEqual({ type: "next" });
    expect(route("love.shiyuweb.cn", "/expired")).toEqual({ type: "next" });
    expect(route("love.shiyuweb.cn", "/unavailable")).toEqual({ type: "next" });
    expect(route("love.shiyuweb.cn", "/not-yet")).toEqual({ type: "next" });
    expect(route("love.shiyuweb.cn", "/api/public/love/abc/assets/xyz")).toEqual({
      type: "next",
    });
    expect(route("love.shiyuweb.cn", "/collect/abcdef")).toEqual({ type: "next" });
    expect(route("love.shiyuweb.cn", "/api/public/material/abcdef/assets/xyz")).toEqual({
      type: "next",
    });
    expect(route("love.shiyuweb.cn", "/admin/login")).toEqual({
      type: "redirect",
      to: "https://admin.shiyuweb.cn/admin/login",
    });
    // 公开域不暴露管理接口
    expect(route("love.shiyuweb.cn", "/api/admin/customers")).toEqual({ type: "not-found" });
    expect(route("love.shiyuweb.cn", "/")).toEqual({
      type: "redirect",
      to: "https://www.shiyuweb.cn",
    });
  });

  it("官网域：后台与客户页跳转到各自域名", () => {
    expect(route("www.shiyuweb.cn", "/admin/orders")).toEqual({
      type: "redirect",
      to: "https://admin.shiyuweb.cn/admin/orders",
    });
    expect(route("www.shiyuweb.cn", "/api/admin/orders")).toEqual({
      type: "redirect",
      to: "https://admin.shiyuweb.cn/api/admin/orders",
    });
    expect(route("www.shiyuweb.cn", "/love/abcdef")).toEqual({
      type: "redirect",
      to: "https://love.shiyuweb.cn/love/abcdef",
    });
    expect(route("www.shiyuweb.cn", "/collect/abcdef")).toEqual({
      type: "redirect",
      to: "https://love.shiyuweb.cn/collect/abcdef",
    });
    expect(route("www.shiyuweb.cn", "/")).toEqual({ type: "next" });
  });

  it("域名配置非法时按 404 处理（fail closed）", () => {
    const broken = { ...enabled, loveUrl: "not-a-url" };
    expect(route("www.shiyuweb.cn", "/", "", broken)).toEqual({ type: "not-found" });
  });
});
