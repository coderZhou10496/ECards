import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js 以服务端应用方式运行，禁止静态导出
  output: "standalone",
  poweredByHeader: false,
  // 关闭开发态左下角的 Next 指示器，避免干扰本地验收与截图
  devIndicators: false,
  reactStrictMode: true,
  // 客户页与后台均为个性化/鉴权内容，不做全站级缓存
  experimental: {},
  // ali-oss 依赖形态为 CJS + 动态 require，交给 Node 运行时直接加载，避免被打包破坏；
  // sharp 带原生二进制，同样不能进 bundle（standalone 输出会按 require 追踪原生依赖）
  serverExternalPackages: ["ali-oss", "sharp"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // 生产环境使用阿里云 OSS 私有 Bucket 的签名 URL
    remotePatterns: [
      { protocol: "https", hostname: "**.aliyuncs.com" },
      { protocol: "https", hostname: "**.aliyuncs.com.cn" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
