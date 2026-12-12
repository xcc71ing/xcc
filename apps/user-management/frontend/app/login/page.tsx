"use client";

import { ArrowRight, GraduationCap, KeyRound, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/lib/session";
import { Badge, Button, Field, Input, cn, useToast } from "@/components/ui";

const DEMOS = [
  { account: "P-001", name: "周明远", role: "平台管理员", desc: "账号治理、学校配置、资格核验与配额", tone: "violet" as const },
  { account: "T-2001", name: "李若岚", role: "校管理员", desc: "启明大学本校范围查看与核验申请", tone: "cyan" as const },
  { account: "T-2002", name: "王启航", role: "教学教师 + 竞赛指导老师", desc: "授权课程、批阅报告、管理关联队伍", tone: "blue" as const },
  { account: "P-002", name: "陆维", role: "竞赛专家", desc: "资格有效，可接受赛事与队伍指派", tone: "green" as const },
  { account: "2024010101", name: "赵清禾", role: "学生（队长）", desc: "本人资源、课程任务与参赛队伍", tone: "slate" as const },
  { account: "2024020105", name: "许安然", role: "学生（待核验）", desc: "学校身份未核验，账号处于待核验", tone: "amber" as const }
];

export default function LoginPage() {
  const { login } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [account, setAccount] = useState("P-001");
  const [password, setPassword] = useState("123456");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(nextAccount = account) {
    setLoading(true);
    setError("");
    try {
      await login(nextAccount, password);
      toast.push("green", "登录成功", "已进入用户与权限中心");
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
      toast.push("rose", "登录失败", err instanceof Error ? err.message : "请检查账号");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto grid min-h-screen max-w-[1180px] grid-cols-1 items-center gap-10 px-6 py-10 lg:grid-cols-[1.05fr_1fr]">
        <section className="hidden lg:block">
          <div className="relative overflow-hidden rounded-2xl bg-navy px-9 py-10 text-white">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#1d4ed8]/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-[#0e7090]/25 blur-3xl" />
            <div className="relative">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8] text-[16px] font-bold">智</span>
                <div className="leading-tight">
                  <p className="text-[13px] font-semibold">兰智数加 · 教育平台</p>
                  <p className="text-[11px] text-white/50">大模型训推教一体化平台</p>
                </div>
              </div>
              <h1 className="mt-10 text-[30px] font-semibold leading-tight tracking-tight">
                一个账号体系
                <br />
                管住教学与竞赛的每一层边界
              </h1>
              <p className="mt-3 max-w-[420px] text-[13px] leading-6 text-white/60">
                五类用户、六类授权身份，账号状态、学校身份和业务资格分开核验。竞赛与教学分别授权，切换界面不能绕过权限。
              </p>
              <div className="mt-9 grid gap-3">
                {[
                  { icon: UserRound, title: "五类用户", text: "平台管理员、校管理员、教师、专家、学生" },
                  { icon: KeyRound, title: "六类授权身份", text: "教学教师与竞赛指导老师分别授权，同一人可兼具" },
                  { icon: ShieldCheck, title: "两级核验", text: "学校身份核验通过后，才核验专家、校管等业务资格" }
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <item.icon className="mt-0.5 h-4 w-4 text-[#93c5fd]" />
                    <div>
                      <p className="text-[12px] font-medium">{item.title}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-white/50">{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-8 flex items-center gap-1.5 text-[11px] text-white/35">
                <Sparkles className="h-3 w-3" />
                演示账号统一密码 123456，数据保存在本地 JSON
              </p>
            </div>
          </div>
        </section>

        <section className="card-shadow rounded-2xl border border-line bg-white px-7 py-8">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#175cd3]">
            <GraduationCap className="h-4 w-4" />
            用户管理系统
          </div>
          <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-ink">登录工作台</h2>
          <p className="mt-1 text-[12px] text-muted">选择下方任一演示身份，或手动输入账号密码。</p>

          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <Field label="账号 / 邮箱">
              <Input value={account} onChange={(event) => setAccount(event.target.value)} placeholder="如 P-001 或 2024010101" />
            </Field>
            <Field label="密码" hint="演示环境密码固定为 123456">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </Field>
            {error ? <p className="rounded-lg bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">{error}</p> : null}
            <Button type="submit" variant="primary" className="w-full" loading={loading} icon={ArrowRight}>
              进入系统
            </Button>
          </form>

          <div className="mt-7">
            <p className="text-[12px] font-medium text-[#475467]">快速体验</p>
            <div className="mt-2 grid gap-2">
              {DEMOS.map((demo) => (
                <button
                  key={demo.account}
                  onClick={() => {
                    setAccount(demo.account);
                    void submit(demo.account);
                  }}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-left transition hover:border-[#84adff] hover:bg-[#f8faff]",
                    account === demo.account && "border-[#84adff] bg-[#f8faff]"
                  )}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[12px] font-semibold text-[#175cd3]">
                    {demo.name.slice(-1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-ink">
                      {demo.name}
                      <Badge tone={demo.tone}>{demo.role}</Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">{demo.desc}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#98a2b3] transition group-hover:text-[#175cd3]" />
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
