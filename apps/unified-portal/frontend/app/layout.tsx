import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "大模型教学平台",
  description: "模型实验、课程、竞赛与统一管理入口"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

