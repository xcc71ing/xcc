import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "启明用户与权限中心",
  description: "统一用户、学校身份和业务角色授权管理"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

