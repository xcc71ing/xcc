import type { Metadata } from "next";
import { SessionProvider } from "@/lib/session";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "课程平台 · 兰智数加教育平台",
  description: "通识、高职与本科课程，章节视频、班级学习、作业批阅与资料分发"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <SessionProvider>
          <ToastProvider>{children}</ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
