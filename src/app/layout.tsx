import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  // 元信息基准取品牌官网域名；本地回落到 APP_URL
  metadataBase: new URL(process.env.SITE_URL ?? process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: "时屿 · 专属纪念网页",
    template: "%s · 时屿",
  },
  description: "为重要的人和重要的日子，做一张只属于你们的网页。",
  applicationName: "时屿",
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 适配 iOS Safari 刘海与微信内置浏览器的全屏表现
  viewportFit: "cover",
  themeColor: "#fdfbf9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="bg-paper text-ink min-h-dvh antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
