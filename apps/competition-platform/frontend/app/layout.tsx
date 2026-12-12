import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "启明竞赛协作平台",
  description: "竞赛、队伍、材料、评审与晋级管理"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

