"use client";

import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { Badge, Button, Field, Input, cn, type Tone } from "@/components/ui";

type DemoAccount = {
  account: string;
  name: string;
  role: Role;
  title: string;
  schoolName: string;
  blocked: boolean;
  blockedReason: string;
};

const roleTone: Record<Role, Tone> = {
  super_admin: "violet",
  school_admin: "cyan",
  advisor: "amber",
  expert: "green",
  student: "blue"
};

export default function LoginPage() {
  const { login, user } = useSession();
  const router = useRouter();
  const [account, setAccount] = useState("P-001");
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

  const submit = async (nextAccount?: string) => {
    setLoading(true);
    setError("");
    try {
      await login(nextAccount ?? account, nextAccount ? "123456" : password);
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
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#fbbf24] to-[#d97706] font-bold">赛</span>
                <div>
                  <p className="text-[14px] font-semibold">兰智数加 · 教育平台</p>
                  <p className="text-[11px] text-white/45">竞赛报名与评审</p>
                </div>
              </div>
              <h1 className="mt-12 text-[27px] font-semibold leading-snug">
                从报名到公示，
                <br />
                一条链走完竞赛全流程
              </h1>
              <p className="mt-3 max-w-sm text-[13px] leading-6 text-white/55">
                校管本校核验、指导老师代建、队长提交材料、专家两级指派评分、平台管理员晋级与公示。每一步都记录操作人、时间与依据。
              </p>
              <ul className="mt-8 space-y-3 text-[12px] text-white/60">
                {["报名与组队：同赛事一人一队，校审通过才可提交", "材料提交：分题草稿可覆盖，正式提交后全员锁定", "评审：专家资格 + 赛事指派 + 队伍指派，缺一不可"].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-[#fbbf24]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-white/30">2026 赛季 · 演示环境，数据每日初始化</p>
          </div>

          <div className="px-7 py-9 lg:px-9">
            <p className="text-[12px] font-medium tracking-wide text-[#98a2b3]">SIGN IN</p>
            <h2 className="mt-1 text-[20px] font-semibold text-ink">登录竞赛平台</h2>
            <p className="mt-1 text-[12px] text-muted">所有演示账号的统一密码为 123456</p>

            <form
              className="mt-6 space-y-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <Field label="账号 / 学号 / 工号">
                <Input value={account} onChange={(event) => setAccount(event.target.value)} placeholder="例如 P-001 或 2024010101" autoComplete="username" />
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
                    disabled={demo.blocked || loading}
                    onClick={() => void submit(demo.account)}
                    className={cn(
                      "group rounded-lg border border-line px-2.5 py-2 text-left transition",
                      demo.blocked ? "cursor-not-allowed bg-[#fafbfc] opacity-70" : "bg-white hover:border-[#84adff] hover:bg-[#f8fbff]"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-medium text-ink">{demo.name}</span>
                      <Badge tone={roleTone[demo.role]} className="!text-[10px]">{ROLE_LABELS[demo.role]}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#98a2b3]">
                      {demo.account} · {demo.schoolName || demo.title}
                    </p>
                    {demo.blocked ? <p className="mt-0.5 text-[11px] text-[#b54708]">{demo.blockedReason}</p> : null}
                  </button>
                ))}
                {demos.length === 0 ? (
                  <p className="col-span-full flex items-center gap-2 py-3 text-[12px] text-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    正在读取演示账号…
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
