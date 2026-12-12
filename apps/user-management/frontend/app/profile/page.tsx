"use client";

import { BadgeCheck, Clock3, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { AppShell, GRANT_TONES, primaryGrant } from "@/components/shell";
import { Avatar, Badge, Button, Card, Progress } from "@/components/ui";
import { fmtDateTime, fmtRelative, pct } from "@/lib/format";
import { useSession } from "@/lib/session";
import { GRANT_LABELS } from "@/lib/types";

const PERMISSION_LABELS: Record<string, string> = {
  "overview:read": "查看概览",
  "user:read": "查看用户目录",
  "user:create": "创建账号",
  "user:update": "修改账号资料",
  "user:status": "启用 / 停用账号",
  "grant:write": "授予 / 撤销身份",
  "verify:school": "核验学校身份",
  "verify:qualification": "核验业务资格",
  "school:write": "维护学校配置",
  "school:read": "查看学校信息",
  "quota:write": "分配算力与存储",
  "log:read": "查看全部日志",
  "request:create": "发起账号处置申请",
  "request:decide": "审批账号处置申请",
  "profile:read": "查看本人资料"
};

export default function ProfilePage() {
  const { user, permissions, logout } = useSession();
  const router = useRouter();
  const role = user ? primaryGrant(user.grants) : null;

  if (!user) return null;

  return (
    <AppShell
      title="我的资料"
      subtitle="账号状态、学校身份与业务资格由平台统一维护"
      actions={
        <Button
          size="sm"
          variant="ghost"
          icon={LogOut}
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          切换账号
        </Button>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Card title="账号信息" desc="账号与身份证件信息仅本人与平台管理员可见">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size={56} />
            <div>
              <p className="text-[18px] font-semibold text-ink">{user.name}</p>
              <p className="mt-0.5 text-[12px] text-muted">{user.account} · {user.department} · {user.title}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {role ? <Badge tone={GRANT_TONES[role.type]}>{GRANT_LABELS[role.type]}</Badge> : null}
                <Badge tone={user.status === "active" ? "green" : user.status === "pending" ? "amber" : "rose"} dot>
                  {user.status === "active" ? "账号正常" : user.status === "pending" ? "待核验" : "已停用"}
                </Badge>
              </div>
            </div>
          </div>
          <dl className="mt-5 grid gap-2 text-[12px] sm:grid-cols-2">
            {[
              { label: "归属学校", value: user.schoolName ?? "平台中心", icon: BadgeCheck },
              { label: "学校身份", value: user.schoolVerified ? "已核验" : "待核验", icon: ShieldCheck },
              { label: "最近登录", value: fmtRelative(user.lastLoginAt), icon: Clock3 },
              { label: "账号标识", value: user.id, icon: KeyRound }
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-lg border border-line bg-[#fafbfe] px-3 py-2">
                <span className="flex items-center gap-1.5 text-muted">
                  <item.icon className="h-3.5 w-3.5" /> {item.label}
                </span>
                <span className="font-medium text-ink">{item.value}</span>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[11px] leading-5 text-[#98a2b3]">
            学校身份由平台管理员依据学号/工号与学校名册核验，不依据用户自行填写的学校名称直接授权。
          </p>
        </Card>

        <Card title="授权身份" desc="同一账号可持有多类身份，教学教师与竞赛指导老师分别授权">
          <div className="space-y-2">
            {user.grants.map((grant) => (
              <div key={grant.type} className="rounded-lg border border-line px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <Badge tone={GRANT_TONES[grant.type]}>{GRANT_LABELS[grant.type]}</Badge>
                  <Badge tone={grant.qualification === "valid" ? "green" : grant.qualification === "pending" ? "amber" : "rose"}>
                    {grant.qualification === "valid" ? "已核验生效" : grant.qualification === "pending" ? "待核验" : "已失效"}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-muted">
                  {grant.note || "无授权备注"}
                  <br />
                  授予：{grant.grantedBy} · {fmtDateTime(grant.grantedAt)}
                  {grant.verifiedAt ? ` · 核验：${grant.verifiedBy} · ${fmtDateTime(grant.verifiedAt)}` : ""}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="算力与存储配额" desc="个人模型与文件保持用户隔离，不因同校、同班、同队自动开放">
          <div className="space-y-5">
            <div>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-muted">算力（小时）</span>
                <span className="font-medium text-ink">{user.quota.usedComputeHours} / {user.quota.computeHours}</span>
              </div>
              <Progress value={pct(user.quota.usedComputeHours, user.quota.computeHours)} />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-muted">存储（GB）</span>
                <span className="font-medium text-ink">{user.quota.usedStorageGb} / {user.quota.storageGb}</span>
              </div>
              <Progress value={pct(user.quota.usedStorageGb, user.quota.storageGb)} tone="green" />
            </div>
            <div className="rounded-lg bg-[#f8fafc] px-3 py-2 text-[11px] leading-5 text-muted">
              配额由平台管理员分配。参赛资格、评审指派都不会自动提升额度。
            </div>
          </div>
        </Card>

        <Card title="当前可执行的操作" desc="由已核验生效的身份计算得出">
          {permissions.length === 0 ? (
            <p className="text-[12px] text-muted">当前没有业务权限，仅可查看本人资料。请联系平台管理员完成身份核验。</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {permissions.map((permission) => (
                <Badge key={permission} tone="blue">{PERMISSION_LABELS[permission] ?? permission}</Badge>
              ))}
            </div>
          )}
          <p className="mt-4 border-t border-[#f0f2f7] pt-3 text-[11px] leading-5 text-[#98a2b3]">
            权限随身份核验状态变化，刷新页面即可同步最新结果。退出登录会结束演示会话。
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
