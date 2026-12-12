"use client";

import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Cpu,
  Database,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
  UserCheck,
  Users
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell, GRANT_TONES, primaryGrant } from "@/components/shell";
import { Badge, Button, Card, Empty, Progress, Stat, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtRelative, pct } from "@/lib/format";
import { useSession } from "@/lib/session";
import { GRANT_LABELS, type OverviewData } from "@/lib/types";

export default function DashboardPage() {
  const { token, user, has } = useSession();
  const toast = useToast();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    async function load() {
      try {
        const result = await api<OverviewData>("/api/overview", { token });
        if (alive) setData(result);
      } catch (error) {
        if (alive) toast.push("rose", "加载失败", error instanceof Error ? error.message : "请稍后重试");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [token, toast]);

  if (!user) return null;
  const role = primaryGrant(user.grants);
  const isManager = has("user:status") || has("user:read");

  return (
    <AppShell
      title={isManager ? "账号与权限工作台" : "我的账号"}
      subtitle={data ? `数据范围：${data.scopeLabel}` : "正在汇总账号、核验与资源配额"}
      actions={
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => location.reload()}>
          刷新
        </Button>
      }
    >
      {loading || !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-[104px] animate-pulse rounded-xl border border-line bg-white" />
          ))}
        </div>
      ) : !isManager ? (
        <PersonalView data={data} />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={`账号总数 · ${data.scopeLabel}`} value={data.stats.total} hint={`覆盖 ${data.stats.schools} 所学校`} icon={Users} tone="blue" />
            <Stat label="正常账号" value={data.stats.active} hint={`24 小时内登录 ${data.stats.online} 人`} icon={UserCheck} tone="green" />
            <Stat label="待核验" value={data.stats.pending} hint="学校身份或业务资格未完成" icon={Clock3} tone="amber" />
            <Stat label="已停用" value={data.stats.disabled} hint="停用即阻止新的业务操作" icon={ShieldCheck} tone="slate" />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
            <Card
              title="系统健康监控"
              desc="GPU、存储与关键服务实时状态（演示指标）"
              action={<Badge tone="green" dot>运行正常</Badge>}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {data.health.gpus.map((gpu) => (
                  <div key={gpu.name} className="rounded-lg border border-line bg-[#fafbfe] px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium text-[#344054]">
                        <Cpu className="h-3.5 w-3.5 text-[#175cd3]" />
                        {gpu.name}
                      </span>
                      <span className="text-muted">显存 {gpu.memory}%</span>
                    </div>
                    <Progress value={gpu.util} tone={gpu.util > 85 ? "amber" : "blue"} />
                    <p className="mt-1 text-[11px] text-[#98a2b3]">算力利用率 {gpu.util}%</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-line px-3 py-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-1.5 text-[#344054]">
                      <HardDrive className="h-3.5 w-3.5 text-[#027a48]" />
                      存储空间
                    </span>
                    <span className="font-medium text-ink">
                      {data.health.storage.used} / {data.health.storage.total} GB
                    </span>
                  </div>
                  <div className="mt-2">
                    <Progress value={pct(data.health.storage.used, data.health.storage.total)} tone="green" />
                  </div>
                </div>
                <div className="rounded-lg border border-line px-3 py-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-1.5 text-[#344054]">
                      <Database className="h-3.5 w-3.5 text-[#b54708]" />
                      算力配额
                    </span>
                    <span className="font-medium text-ink">
                      {data.health.compute.used} / {data.health.compute.total} 小时
                    </span>
                  </div>
                  <div className="mt-2">
                    <Progress value={pct(data.health.compute.used, data.health.compute.total)} tone="amber" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {data.health.services.map((service) => (
                  <span key={service.name} className="inline-flex items-center gap-1.5 rounded-md border border-[#d1fadf] bg-[#ecfdf3] px-2 py-1 text-[11px] text-[#027a48]">
                    <Server className="h-3 w-3" />
                    {service.name}
                    <span className="text-[#027a48]/60">{service.latency}</span>
                  </span>
                ))}
              </div>
            </Card>

            <Card title="授权身份分布" desc="按六类授权身份统计当前范围内账号（一人可持有多类）">
              <div className="space-y-3.5">
                {data.byGrant.map((item) => {
                  const max = Math.max(...data.byGrant.map((row) => row.count), 1);
                  return (
                    <div key={item.type}>
                      <div className="mb-1 flex items-center justify-between text-[12px]">
                        <span className="text-[#344054]">{item.label}</span>
                        <span className="font-medium text-ink">{item.count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#f2f4f7]">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#60a5fa] to-[#1d4ed8]" style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 border-t border-[#f0f2f7] pt-3 text-[11px] leading-5 text-[#98a2b3]">
                教学教师与竞赛指导老师分别授权；校管理员、竞赛专家需要额外资格核验。
              </p>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card
              title="待核验队列"
              desc="先核验学校身份，再核验业务资格"
              action={has("verify:school") ? <Badge tone="amber">{data.pendingVerification.length} 项</Badge> : <Badge tone="slate">只读</Badge>}
              flush
            >
              {data.pendingVerification.length === 0 ? (
                <Empty title="没有待核验账号" desc="学校身份与业务资格都已核验完成。" icon={CheckCircle2} />
              ) : (
                <ul className="divide-y divide-[#f0f2f7]">
                  {data.pendingVerification.map((item) => (
                    <li key={item.id}>
                      <Link href={`/users?q=${encodeURIComponent(item.account)}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-[#fafbff]">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fffaeb] text-[12px] font-semibold text-[#b54708]">
                          {item.name.slice(-1)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-ink">
                            {item.name}
                            <span className="ml-2 text-[11px] font-normal text-muted">{item.account}</span>
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {item.schoolName ?? "平台中心"} · 待核验 {item.grants.map((grant) => GRANT_LABELS[grant]).join("、") || "学校身份"}
                          </p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#98a2b3]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="最近操作" desc="授权、核验、停用等动作都会留痕" action={<Link href="/logs" className="text-[12px] text-[#175cd3]">全部记录</Link>} flush>
              <ul className="divide-y divide-[#f0f2f7]">
                {data.logs.map((log) => (
                  <li key={log.id} className="flex items-start gap-3 px-5 py-3">
                    <span className="mt-1 flex h-6 w-6 items-center justify-center rounded-md bg-[#eff4ff] text-[#175cd3]">
                      <Activity className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] text-ink">
                        {log.actorName} <span className="text-muted">{log.action}</span> {log.targetName ?? ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                        {fmtRelative(log.at)} · {log.result}
                        {log.reason ? ` · ${log.reason}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {role ? (
            <Card title="当前身份边界" desc="界面展示的范围与后端校验一致">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={GRANT_TONES[role.type]}>{GRANT_LABELS[role.type]}</Badge>
                {user.grants.map((grant) => (
                  <Badge key={grant.type} tone={grant.qualification === "valid" ? "green" : "amber"}>
                    {GRANT_LABELS[grant.type]} · {grant.qualification === "valid" ? "已生效" : "待核验"}
                  </Badge>
                ))}
              </div>
              <p className="mt-3 text-[12px] leading-6 text-muted">
                账号状态有效的用户，仍需通过动作所需身份、学校/教学/队伍关系、资格与时间状态四层检查；管理员不能凭管理流程直接进入专家评分或个人资源内容。
              </p>
            </Card>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}

function PersonalView({ data }: { data: OverviewData }) {
  const { user } = useSession();
  if (!user) return null;
  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
      <Card title="我的身份与账号状态" desc="业务身份由平台管理员授权，学校身份由学校名册核验">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8] text-[16px] font-semibold text-white">
            {user.name.slice(-1)}
          </span>
          <div>
            <p className="text-[15px] font-semibold text-ink">{user.name}</p>
            <p className="text-[12px] text-muted">
              {user.account} · {user.schoolName ?? "平台中心"} · {user.department}
            </p>
          </div>
          <Badge tone={user.status === "active" ? "green" : "amber"} className="ml-auto" dot>
            {user.status === "active" ? "正常" : user.status === "pending" ? "待核验" : "已停用"}
          </Badge>
        </div>
        <div className="mt-4 space-y-2">
          {user.grants.map((grant) => (
            <div key={grant.type} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge tone={GRANT_TONES[grant.type]}>{GRANT_LABELS[grant.type]}</Badge>
                {grant.note ? <span className="text-[11px] text-muted">{grant.note}</span> : null}
              </div>
              <Badge tone={grant.qualification === "valid" ? "green" : "amber"}>
                {grant.qualification === "valid" ? "已核验" : grant.qualification === "pending" ? "待核验" : "已失效"}
              </Badge>
            </div>
          ))}
        </div>
        {!user.schoolVerified ? (
          <p className="mt-4 rounded-lg bg-[#fffaeb] px-3 py-2 text-[12px] text-[#b54708]">
            学校身份尚未核验，账号处于待核验状态，暂时不能提交课程作业或竞赛材料。
          </p>
        ) : null}
      </Card>

      <Card title="我的算力与存储配额" desc="参赛资格不等于额外算力，训练与推理仍受配额约束">
        <div className="space-y-5">
          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="text-muted">算力（小时）</span>
              <span className="font-medium text-ink">
                {user.quota.usedComputeHours} / {user.quota.computeHours}
              </span>
            </div>
            <Progress value={pct(user.quota.usedComputeHours, user.quota.computeHours)} />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="text-muted">存储（GB）</span>
              <span className="font-medium text-ink">
                {user.quota.usedStorageGb} / {user.quota.storageGb}
              </span>
            </div>
            <Progress value={pct(user.quota.usedStorageGb, user.quota.storageGb)} tone="green" />
          </div>
          <div className="rounded-lg border border-line bg-[#fafbfe] px-3 py-3 text-[12px] leading-6 text-muted">
            个人模型与文件保持用户隔离。同校、同班、同队不会自动开放个人空间；评审只读明确提交的材料副本。
          </div>
        </div>
      </Card>
    </div>
  );
}
