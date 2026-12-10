import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: {
    default: "青理知库 QUT-Hub · 青岛理工大学学习资源共享平台",
    template: "%s | 青理知库 QUT-Hub",
  },
  description:
    "青岛理工大学（黄岛校区软件工程起步，逐步覆盖全校）学习资料共享、在线预览批注与题库刷题平台。",
  applicationName: "青理知库 QUT-Hub",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "青理知库",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e4699",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
