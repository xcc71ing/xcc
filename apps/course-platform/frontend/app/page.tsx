"use client";

import { ArrowRight, BookOpen, ClipboardCheck, GraduationCap, LayoutGrid, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { fmtDateTime } from "@/lib/format";
import { AppShell } from "@/components/shell";
import { Badge, Card, Empty, Progress, Stat, Td, Th, useToast, type Tone } from "@/components/ui";
import { COURSE_STATUS_LABELS, KIND_LABELS, ROLE_LABELS, type DashboardData } from "@/lib/types";

const kindTone: Record<string, Tone> = { general: "cyan", vocational: "green", undergraduate: "violet" };
const statusTone: Record<string, Tone> = { draft: "slate", published: "green", archived: "amber" };

export default function DashboardPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (!token) return;
    api<DashboardData>("/api/dashboard", { token })
      .then(setData)
      .catch((err) => push("rose", "读取工作台失败", err instanceof ApiError ? err.message : ""));
  }, [token, push]);

  const stats = data?.stats;

  return (
    <AppShell
      title="教学工作台"
      subtitle={user ? `${ROLE_LABELS[user.role]} · ${user.department}` : undefined}
      actions={
        <Link href="/courses" className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-3 py-1.5 text-[12px] text-ink hover:bg-[#f9fafb]">
          <BookOpen className="h-3.5 w-3.5" />课程目录
        </Link>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={user?.role === "student" ? "在学课程" : "可见课程"} value={stats?.courses ?? "—"} hint={`已发布 ${stats?.published ?? 0} · 草稿 ${stats?.draft ?? 0}`} icon={BookOpen} tone="cyan" />
        <Stat
          label={user?.role === "student" ? "所在班级" : "在管班级"}
          value={stats?.classes ?? "—"}
          hint={user?.role === "student" ? "入班后才能记进度、交作业" : `覆盖学生 ${stats?.students ?? 0} 人`}
          icon={Users}
          tone="blue"
        />
        <Stat label={user?.role === "student" ? "待交作业" : "待批阅"} value={stats?.pendingGrade ?? 0} hint={user?.role === "student" ? "截止前可覆盖提交" : "批阅后学生可查看评语"} icon={ClipboardCheck} tone="amber" />
        <Stat label={user?.role === "student" ? "我的均分" : "已批均分"} value={stats?.avgScore ?? "—"} hint={user?.role === "student" ? "仅本人作业" : "含报告与代码"} icon={GraduationCap} tone="violet" />
      </div>

      {data?.tasks.length ? (
        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {data.tasks.map((task) => (
            <Link
              key={`${task.title}-${task.href}`}
              href={task.href}
              className="card-shadow group flex items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 transition hover:border-[#5eead4]"
            >
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${task.tone === "amber" ? "bg-[#fffaeb] text-[#b54708]" : task.tone === "rose" ? "bg-[#fef3f2] text-[#b42318]" : task.tone === "green" ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#eff4ff] text-[#175cd3]"}`}>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink">{task.title}</p>
                <p className="mt-0.5 text-[12px] text-muted">{task.hint}</p>
              </div>
              <ArrowRight className="mt-1 h-3.5 w-3.5 text-[#c4cad5] transition group-hover:text-[#0f766e]" />
            </Link>
          ))}
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card title="课程概览" desc="按通识、高职、本科分类建设，章节内可放视频、讲义与实训手册" flush>
          <div className="divide-y divide-[#f0f2f7]">
            {data?.courses.map((course) => (
              <Link key={course.id} href={`/courses/${course.id}`} className="block px-5 py-3.5 transition hover:bg-[#fbfcfe]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[14px] font-semibold text-ink">{course.title}</span>
                      <Badge tone={kindTone[course.kind]}>{KIND_LABELS[course.kind]}</Badge>
                      <Badge tone={statusTone[course.status]} dot>{COURSE_STATUS_LABELS[course.status]}</Badge>
                    </div>
                    <p className="mt-1 text-[12px] text-muted">
                      {course.code} · {course.teacherName} · {course.chapters} 章 / {course.lessons} 节 · {course.hours} 学时
                    </p>
                  </div>
                  <span className="text-[12px] text-[#667085]"><b className="text-[15px] text-ink">{course.students}</b> 名学生</span>
                </div>
                {course.myProgress ? (
                  <div className="mt-2 max-w-[320px]">
                    <Progress value={course.myProgress.percent} label={`学习进度 ${course.myProgress.completed}/${course.myProgress.total}`} tone={course.myProgress.percent >= 80 ? "green" : "blue"} />
                  </div>
                ) : null}
              </Link>
            ))}
            {!data?.courses.length ? <Empty title="暂无可见课程" desc="教师创建课程并发布后，学生可入班学习。" icon={BookOpen} /> : null}
          </div>
        </Card>

        <div className="space-y-4">
          <Card
            title={user?.role === "student" ? "我的近期提交" : "待批阅作业"}
            desc={user?.role === "student" ? "已提交内容可在截止前覆盖" : "批阅后评分与评语同步给学生"}
            action={<Link href="/assignments" className="text-[12px] text-[#0f766e]">全部</Link>}
            flush
          >
            {data?.submissions.length ? (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="bg-[#fafbfc]"><tr><Th>{user?.role === "student" ? "课程" : "学生"}</Th><Th>作业</Th><Th>时间</Th></tr></thead>
                <tbody className="divide-y divide-[#f2f4f7]">
                  {data.submissions.map((item) => (
                    <tr key={item.id} className="hover:bg-[#fbfcfe]">
                      <Td>
                        <p className="text-[12px] font-medium text-ink">{user?.role === "student" ? item.courseTitle : item.studentName}</p>
                        <p className="text-[11px] text-[#98a2b3]">{user?.role === "student" ? "已提交 · 截止前可覆盖" : item.courseTitle}</p>
                      </Td>
                      <Td className="text-[12px]">{item.assignmentTitle}</Td>
                      <Td className="whitespace-nowrap text-[11px] text-[#98a2b3]">{fmtDateTime(item.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            ) : (
              <Empty title="暂无待处理提交" desc="学生提交后会出现在这里。" icon={ClipboardCheck} />
            )}
          </Card>

          <Card title="最近操作" desc="发布、分发、提交与批阅均留痕" flush>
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
              <Empty title="暂无操作记录" icon={LayoutGrid} />
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
