"use client";

import {
  ChevronRight,
  Inbox,
  LayoutDashboard,
  LogOut,
  ScrollText,
  ShieldCheck,
  School,
  UserRound,
  Users
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/lib/session";
import { GRANT_LABELS, type GrantType } from "@/lib/types";
import { Avatar, Badge, Button, cn, type Tone } from "./ui";

type NavItem = { href: string; label: string; icon: typeof Users; permission?: string };
type NavGroup = { label: string; items: NavItem[] };

const NAV: NavGroup[] = [
  { label: "概览", items: [{ href: "/", label: "工作台", icon: LayoutDashboard, permission: "overview:read" }] },
  {
    label: "账号与身份",
    items: [
      { href: "/users", label: "用户目录", icon: Users, permission: "user:read" },
      { href: "/requests", label: "处置申请", icon: Inbox, permission: "request:create" }
    ]
  },
  {
    label: "组织",
    items: [{ href: "/schools", label: "学校与核验", icon: School, permission: "school:read" }]
  },
  {
    label: "系统",
    items: [
      { href: "/logs", label: "操作日志", icon: ScrollText, permission: "user:read" },
      { href: "/permissions", label: "权限矩阵", icon: ShieldCheck, permission: "user:read" }
    ]
  },
  { label: "个人", items: [{ href: "/profile", label: "我的资料", icon: UserRound }] }
];

const GRANT_TONES: Record<GrantType, Tone> = {
  platform_admin: "violet",
  school_admin: "cyan",
  teaching_teacher: "blue",
  competition_advisor: "amber",
  competition_expert: "green",
  student: "slate"
};

export function primaryGrant(grants: { type: GrantType; qualification: string }[]) {
  const valid = grants.filter((grant) => grant.qualification === "valid");
  const order: GrantType[] = ["platform_admin", "school_admin", "teaching_teacher", "competition_advisor", "competition_expert", "student"];
  for (const type of order) {
    const grant = valid.find((item) => item.type === type);
    if (grant) return grant;
  }
  return grants[0];
}

export function AppShell({
  title,
  subtitle,
  actions,
  children
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, loading, logout, has } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [embedded, setEmbedded] = useState(false);

  useEffect(() => {
    setEmbedded(new URLSearchParams(window.location.search).get("embedded") === "1");
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[13px] text-muted">
        <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[#1d4ed8] border-t-transparent" />
        正在载入账号信息…
      </div>
    );
  }

  const role = primaryGrant(user.grants);
  const visibleGroups = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || has(item.permission as never))
  })).filter((group) => group.items.length > 0);

  return (
    <div className={cn("min-h-screen bg-canvas app-grid", embedded && "is-embedded")}>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col bg-navy text-white lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] text-[15px] font-bold shadow-lg shadow-blue-900/30">
            智
          </span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold">兰智数加 · 教育平台</p>
            <p className="text-[11px] text-white/45">用户与权限中心</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {visibleGroups.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="px-2 pb-1.5 text-[11px] font-medium tracking-wide text-white/35">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition",
                          active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        {item.label}
                        {active ? <span className="ml-auto h-1 w-1 rounded-full bg-[#60a5fa]" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-3 py-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-2">
            <Avatar name={user.name} size={32} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-medium">{user.name}</p>
              <p className="truncate text-[11px] text-white/45">{user.schoolName ?? "平台中心"} · {user.account}</p>
            </div>
            <button
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
              className="rounded-md p-1 text-white/40 transition hover:bg-white/10 hover:text-white"
              title="退出登录"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <main className="app-main min-h-screen lg:ml-[236px]">
        <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 lg:px-8">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#98a2b3]">
                <span>用户管理</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-[#667085]">{title}</span>
              </div>
              <h1 className="mt-0.5 text-[19px] font-semibold tracking-tight text-ink">{title}</h1>
              {subtitle ? <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              {role ? (
                <Badge tone={GRANT_TONES[role.type]} dot>
                  {GRANT_LABELS[role.type]}
                  {role.qualification !== "valid" ? " · 待核验" : ""}
                </Badge>
              ) : null}
              <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1">
                <Avatar name={user.name} size={26} />
                <div className="leading-tight">
                  <p className="text-[12px] font-medium text-ink">{user.name}</p>
                  <p className="text-[10px] text-muted">{user.account}</p>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                icon={LogOut}
                onClick={async () => {
                  await logout();
                  router.replace("/login");
                }}
              >
                退出
              </Button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-[#f0f2f7] px-4 py-1.5 lg:hidden">
            {visibleGroups.flatMap((group) => group.items).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12px]",
                  pathname === item.href ? "bg-[#eff4ff] text-[#175cd3]" : "text-muted"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>
        <div className="mx-auto w-full max-w-[1320px] px-5 py-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}

export function PageActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export { GRANT_TONES };
