"use client";

import { ArrowRight, CalendarClock, ClipboardList, Flag, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtRelative } from "@/lib/format";
import { COMPETITION_STATUS_LABELS, ROLE_LABELS, STATUS_LABELS, type DashboardData } from "@/lib/types";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Progress, Stat, Th, Td, useToast, type Tone } from "@/components/ui";

const statusTone: Record<string, Tone> = {
  draft: "slate",
  registration: "blue",
  running: "green",
  closed: "amber",
  ended: "slate"
};

const teamTone: Record<string, Tone> = {
  pending_school_review: "amber",
  active: "green",
  rejected: "rose"
};

export default function DashboardPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    api<DashboardData>("/api/dashboard", { token })
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : "数据加载失败"));
  }, [token]);

  useEffect(() => {
    if (error) push("rose", "数据加载失败", error);
  }, [error, push]);

  const role = user?.role ?? "student";
  const stats = data?.stats;

  return (
    <AppShell
      title="赛事工作台"
      subtitle={user ? `${ROLE_LABELS[role]}视图 · ${user.schoolName ?? "平台中心"}` : undefined}
      actions={
        role === "super_admin" ? (
          <Button size="sm" variant="subtle" icon={Trophy} onClick={() => (window.location.href = "/competitions")}>
            配置赛事
          </Button>
        ) : role === "student" ? (
          <Button size="sm" variant="subtle" icon={Users} onClick={() => (window.location.href = "/teams")}>
            我的队伍
          </Button>
        ) : null
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="可见赛事" value={stats?.competitions ?? "—"} hint={`草稿 ${stats?.draftCompetitions ?? 0} 场`} icon={Trophy} tone="blue" />
        <Stat label={role === "student" ? "我的队伍" : "可见队伍"} value={role === "student" ? stats?.myTeams ?? 0 : stats?.teams ?? 0} hint={role === "student" ? "同赛事一人一队" : "含待校审与已冻结"} icon={Users} tone="cyan" />
        <Stat
          label={role === "expert" ? "待评队伍" : "待校审"}
          value={role === "expert" ? stats?.reviewQueue ?? 0 : stats?.pendingReview ?? 0}
          hint={role === "expert" ? "按赛事 + 队伍两级指派" : "校管本校核验，超管跨校复核"}
          icon={ClipboardList}
          tone={role === "expert" ? "green" : "amber"}
        />
        <Stat label="已评分队伍" value={stats?.graded ?? 0} hint="每队一条当前评分，保留历史" icon={Flag} tone="violet" />
      </div>

      {data?.tasks?.length ? (
        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {data.tasks.map((task) => (
            <Link
              key={`${task.title}-${task.href}`}
              href={task.href}
              className="card-shadow group flex items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 transition hover:border-[#84adff]"
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  task.tone === "amber" ? "bg-[#fffaeb] text-[#b54708]" : task.tone === "rose" ? "bg-[#fef3f2] text-[#b42318]" : task.tone === "green" ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#eff4ff] text-[#175cd3]"
                }`}
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink">{task.title}</p>
                <p className="mt-0.5 text-[12px] text-muted">{task.hint}</p>
              </div>
              <ArrowRight className="mt-1 h-3.5 w-3.5 text-[#c4cad5] transition group-hover:text-[#175cd3]" />
            </Link>
          ))}
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card title="赛事概览" desc="赛道题目、报名与提交时间窗、队伍与评审进度" flush>
          <div className="divide-y divide-[#f0f2f7]">
            {data?.competitions.map((competition) => {
              const total = Math.max(1, stats?.teams ?? 1);
              return (
                <Link key={competition.id} href={`/competitions/${competition.id}`} className="block px-5 py-3.5 transition hover:bg-[#fbfcfe]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[14px] font-semibold text-ink">{competition.title}</span>
                        <Badge tone={statusTone[competition.status]} dot>{COMPETITION_STATUS_LABELS[competition.status]}</Badge>
                        {competition.stage === "决赛" ? <Badge tone="violet">决赛</Badge> : null}
                        {competition.rankingPublished ? <Badge tone="green">已公示</Badge> : null}
                      </div>
                      <p className="mt-1 text-[12px] text-muted">
                        {competition.tracks} 个赛道 · 报名截止 {fmtDate(competition.registrationEnd)} · 提交截止 {fmtDate(competition.submissionEnd)}
                      </p>
                    </div>
                    <span className="text-[12px] text-[#667085]">
                      <b className="text-[15px] text-ink">{competition.teams}</b> 支队伍
                    </span>
                  </div>
                  <div className="mt-2 max-w-[320px]">
                    <Progress value={(competition.teams / total) * 100} label="队伍占比" tone={competition.rankingPublished ? "green" : "blue"} />
                  </div>
                </Link>
              );
            })}
            {!data?.competitions.length ? <Empty title="暂无可见赛事" desc="平台管理员发布赛事后，这里会显示报名与提交信息。" icon={Trophy} /> : null}
          </div>
        </Card>

        <div className="space-y-4">
          {(role === "super_admin" || role === "school_admin") && (
            <Card title="待校审队伍" desc="校管仅本校；平台管理员可跨校复核" action={<Link href="/teams" className="text-[12px] text-[#175cd3]">全部</Link>} flush>
              {data?.pendingReview.length ? (
                <table className="w-full">
                  <thead className="bg-[#fafbfc]">
                    <tr>
                      <Th>队伍</Th>
                      <Th>赛道</Th>
                      <Th>提交</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2f4f7]">
                    {data.pendingReview.map((team) => (
                      <tr key={team.id} className="hover:bg-[#fbfcfe]">
                        <Td>
                          <Link href={`/teams?team=${team.id}`} className="font-medium text-ink hover:text-[#175cd3]">{team.name}</Link>
                          <p className="text-[11px] text-[#98a2b3]">{team.schoolName} · {team.captainName}</p>
                        </Td>
                        <Td className="text-[12px]">{team.trackName}</Td>
                        <Td><Badge tone={teamTone[team.status]}>{STATUS_LABELS[team.status]}</Badge></Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty title="没有待校审队伍" desc="新提交的报名会出现在这里。" icon={ClipboardList} />
              )}
            </Card>
          )}

          {role === "expert" && (
            <Card title="评审任务" desc="只读已提交材料，评分后仍可修改" action={<Link href="/review" className="text-[12px] text-[#175cd3]">去评分</Link>} flush>
              {data?.reviewQueue.length ? (
                <ul className="divide-y divide-[#f2f4f7]">
                  {data.reviewQueue.map((item) => (
                    <li key={item.teamId} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-ink">{item.teamName}</p>
                        <Badge tone={item.existingGrade ? "green" : "amber"}>{item.existingGrade ? `${item.existingGrade.total} 分` : "待评分"}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">{item.competitionName} · {item.trackName} · 已提交 {item.submittedCount} 项</p>
                      {item.conflict ? <p className="mt-1 text-[11px] text-[#b42318]">冲突：{item.conflict}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="暂无指派任务" desc="平台管理员完成赛事与队伍两级指派后，任务会显示在这里。" icon={ClipboardList} />
              )}
            </Card>
          )}

          {role === "student" && (
            <Card title="入队邀请" desc="确认后加入队伍" flush>
              {data?.joinRequests.length ? (
                <ul className="divide-y divide-[#f2f4f7]">
                  {data.joinRequests.map((request) => (
                    <li key={request.id} className="px-5 py-3">
                      <p className="text-[13px] font-medium text-ink">{request.teamName}</p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">{request.direction === "invite" ? "队长邀请你加入" : "你提交的入队申请"} · {request.createdBy.name} · {fmtRelative(request.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="暂无入队邀请" desc="队长邀请或申请通过后会显示在这里。" icon={Users} />
              )}
            </Card>
          )}

          {(role === "advisor") && (
            <Card title="指导队伍" desc="关联队伍的校审与提交状态" flush>
              {data?.pendingReview.length ? (
                <ul className="divide-y divide-[#f2f4f7]">
                  {data.pendingReview.map((team) => (
                    <li key={team.id} className="flex items-center justify-between px-5 py-3">
                      <div>
                        <p className="text-[13px] font-medium text-ink">{team.name}</p>
                        <p className="text-[11px] text-[#98a2b3]">{team.trackName} · {team.schoolName}</p>
                      </div>
                      <Badge tone={teamTone[team.status]}>{STATUS_LABELS[team.status]}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="关联队伍均无需处理" desc="校审通过后可提醒队长提交材料。" icon={Users} />
              )}
            </Card>
          )}

          <Card title="最近操作" desc="按身份范围过滤" action={<Link href="/logs" className="text-[12px] text-[#175cd3]">全部记录</Link>} flush>
            {data?.logs.length ? (
              <ul className="divide-y divide-[#f2f4f7]">
                {data.logs.map((log) => (
                  <li key={log.id} className="px-5 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] text-ink">
                        <span className="font-medium">{log.actorName}</span>
                        <span className="text-muted"> {log.action} </span>
                        <span className="font-medium">{log.targetName}</span>
                      </p>
                      <span className="shrink-0 text-[11px] text-[#98a2b3]">{fmtDateTime(log.at)}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#98a2b3]">{log.detail}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="暂无操作记录" desc="关键动作会记录操作人、对象与结果。" icon={CalendarClock} />
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
