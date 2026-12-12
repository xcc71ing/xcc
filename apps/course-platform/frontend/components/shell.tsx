"use client";

import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Database,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Send,
  ShieldCheck,
  Users,
  Video
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/lib/session";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Avatar, Badge, Button, cn, type Tone } from "./ui";

type NavItem = { href: string; label: string; icon: typeof Users; roles?: Role[] };
type NavGroup = { label: string; items: NavItem[] };

const NAV: NavGroup[] = [
  { label: "概览", items: [{ href: "/", label: "教学工作台", icon: LayoutDashboard }] },
  {
    label: "教学",
    items: [
      { href: "/courses", label: "课程与章节", icon: BookOpen },
      { href: "/classes", label: "班级与名单", icon: Users },
      { href: "/assignments", label: "作业与批阅", icon: ClipboardCheck },
      { href: "/distribute", label: "资料分发", icon: Send, roles: ["teacher", "admin"] }
    ]
  },
  {
    label: "支持",
    items: [
      { href: "/knowledge", label: "本地知识库", icon: Database, roles: ["teacher", "admin"] },
      { href: "/stats", label: "教学统计", icon: BarChart3, roles: ["teacher", "admin"] }
    ]
  },
  {
    label: "治理",
    items: [
      { href: "/logs", label: "操作记录", icon: ScrollText },
      { href: "/matrix", label: "角色与边界", icon: ShieldCheck }
    ]
  }
];

const ROLE_TONES: Record<Role, Tone> = { admin: "violet", teacher: "green", student: "blue" };

export function AppShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const { user, loading, logout } = useSession();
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
        <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[#0f766e] border-t-transparent" />
        正在载入教学身份…
      </div>
    );
  }

  const groups = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(user.role))
  })).filter((group) => group.items.length > 0);

  return (
    <div className={cn("min-h-screen bg-canvas app-grid", embedded && "is-embedded")}>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col bg-navy text-white lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#14b8a6] to-[#0f766e] text-[15px] font-bold shadow-lg shadow-teal-900/30">
            教
          </span>
          <div className="leading-tight">
            <p className="text-[13px] font-semibold">兰智数加 · 教育平台</p>
            <p className="text-[11px] text-white/45">课程 · 班级 · 作业</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="px-2 pb-1.5 text-[11px] font-medium tracking-wide text-white/35">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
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
                        {active ? <span className="ml-auto h-1 w-1 rounded-full bg-[#14b8a6]" /> : null}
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
              <p className="truncate text-[11px] text-white/45">{user.department} · {ROLE_LABELS[user.role]}</p>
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
                <span>课程平台</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-[#667085]">{title}</span>
              </div>
              <h1 className="mt-0.5 text-[19px] font-semibold tracking-tight text-ink">{title}</h1>
              {subtitle ? <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              <Badge tone={ROLE_TONES[user.role]} dot>{ROLE_LABELS[user.role]}</Badge>
              <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1">
                <Avatar name={user.name} size={26} />
                <div className="leading-tight">
                  <p className="text-[12px] font-medium text-ink">{user.name}</p>
                  <p className="text-[10px] text-muted">{user.account}</p>
                </div>
              </div>
              <Button size="sm" variant="ghost" icon={LogOut} onClick={async () => { await logout(); router.replace("/login"); }}>
                退出
              </Button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-[#f0f2f7] px-4 py-1.5 lg:hidden">
            {groups.flatMap((group) => group.items).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12px]",
                  pathname === item.href ? "bg-[#ecfdf5] text-[#0f766e]" : "text-muted"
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

export const icons = { Video, GraduationCap };
