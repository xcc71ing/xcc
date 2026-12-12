import type { Metadata } from "next";
import { SessionProvider } from "@/lib/session";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "竞赛平台 · 兰智数加教育平台",
  description: "竞赛报名、队伍校审、材料提交、专家评分与晋级公示"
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
