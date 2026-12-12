import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "青禾课程平台",
  description: "课程、视频、作业与学习进度管理"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

