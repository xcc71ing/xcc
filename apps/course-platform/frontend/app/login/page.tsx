"use client";

import { ArrowRight, BookOpen, Loader2, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Badge, Button, Field, Input, cn, type Tone } from "@/components/ui";

type DemoAccount = { account: string; name: string; role: Role; title: string; department: string; schoolName: string };

const roleTone: Record<Role, Tone> = { admin: "violet", teacher: "green", student: "blue" };

export default function LoginPage() {
  const { login, user } = useSession();
  const router = useRouter();
  const [account, setAccount] = useState("T-3001");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demos, setDemos] = useState<DemoAccount[]>([]);

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  useEffect(() => {
    api<{ accounts: DemoAccount[] }>("/api/demo-accounts")
      .then((data) => setDemos(data.accounts))
      .catch(() => setDemos([]));
  }, []);

  const submit = async (next?: string) => {
    setLoading(true);
    setError("");
    try {
      await login(next ?? account, next ? "123456" : password);
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "登录失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6fb] app-grid">
      <div className="mx-auto flex min-h-screen max-w-[1040px] items-center justify-center px-5 py-10">
        <div className="card-shadow grid w-full overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-[1.02fr_1fr]">
          <div className="relative hidden flex-col justify-between bg-navy px-9 py-10 text-white lg:flex">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#14b8a6] to-[#0f766e] font-bold">教</span>
                <div>
                  <p className="text-[14px] font-semibold">兰智数加 · 教育平台</p>
                  <p className="text-[11px] text-white/45">课程 · 班级 · 作业</p>
                </div>
              </div>
              <h1 className="mt-12 text-[27px] font-semibold leading-snug">
                一门课，
                <br />
                从课表走到批阅
              </h1>
              <p className="mt-3 max-w-sm text-[13px] leading-6 text-white/55">
                通识课、高职专业课、本科专业课分级管理；章节视频只存 URL，前端直接播放；班级名单、学习进度、作业提交与批阅、资料送达记录都在一条链上。
              </p>
              <ul className="mt-8 space-y-3 text-[12px] text-white/60">
                {["章节与课件：视频、讲义、实训手册按章节组织", "班级与进度：入班后才能记进度、交作业", "作业与批阅：报告或代码，评分与评语留痕"].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    {item.startsWith("章节") ? <BookOpen className="mt-0.5 h-3.5 w-3.5 text-[#14b8a6]" /> : <Video className="mt-0.5 h-3.5 w-3.5 text-[#14b8a6]" />}
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-white/30">2026 学年 · 演示环境，视频地址可替换为校内 NAS 或 OSS/CDN</p>
          </div>

          <div className="px-7 py-9 lg:px-9">
            <p className="text-[12px] font-medium tracking-wide text-[#98a2b3]">SIGN IN</p>
            <h2 className="mt-1 text-[20px] font-semibold text-ink">登录课程平台</h2>
            <p className="mt-1 text-[12px] text-muted">演示账号统一密码 123456；学生需加入班级后才能学习</p>

            <form
              className="mt-6 space-y-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <Field label="账号 / 工号 / 学号">
                <Input value={account} onChange={(event) => setAccount(event.target.value)} placeholder="例如 T-3001 或 2024010101" autoComplete="username" />
              </Field>
              <Field label="密码">
                <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
              </Field>
              {error ? <p className="rounded-lg border border-[#fee4e2] bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">{error}</p> : null}
              <Button type="submit" variant="primary" className="w-full" loading={loading}>
                登录
                {!loading ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </form>

            <div className="mt-7">
              <p className="mb-2 text-[11px] text-[#98a2b3]">演示账号快速登录</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {demos.map((demo) => (
                  <button
                    key={demo.account}
                    type="button"
                    disabled={loading}
                    onClick={() => void submit(demo.account)}
                    className={cn("group rounded-lg border border-line bg-white px-2.5 py-2 text-left transition hover:border-[#5eead4] hover:bg-[#f0fdfa]")}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-medium text-ink">{demo.name}</span>
                      <Badge tone={roleTone[demo.role]} className="!text-[10px]">{ROLE_LABELS[demo.role]}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#98a2b3]">{demo.account} · {demo.department}</p>
                  </button>
                ))}
                {demos.length === 0 ? (
                  <p className="col-span-full flex items-center gap-2 py-3 text-[12px] text-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />正在读取演示账号…
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
