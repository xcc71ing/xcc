"use client";

import { Activity, BarChart3, BookOpen, ClipboardCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Card, Empty, Progress, Stat, Td, Th, useToast } from "@/components/ui";
import { KIND_LABELS, type CourseKind } from "@/lib/types";

type StatsData = {
  summary: { courses: number; classes: number; students: number; lessons: number; completions: number; completionRate: number; submissions: number; pending: number; avgScore: number | null };
  courseRows: { id: string; title: string; kind: CourseKind; status: string; students: number; lessons: number; completionRate: number; submissions: number; pending: number; avgScore: number | null }[];
  activityRows: { id: string; name: string; studentNo: string; completed: number; submissions: number; avgScore: number | null }[];
};

export default function StatsPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [data, setData] = useState<StatsData | null>(null);

  useEffect(() => {
    if (!token) return;
    api<StatsData>("/api/stats", { token })
      .then(setData)
      .catch((err) => push("rose", "读取教学统计失败", err instanceof ApiError ? err.message : ""));
  }, [token, push]);

  return (
    <AppShell title="教学统计" subtitle="课程完成率、作业提交与批阅进度；统计口径按本课程班级名单">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="在管课程" value={data?.summary.courses ?? "—"} hint={`${data?.summary.classes ?? 0} 个班级 · ${data?.summary.students ?? 0} 名学生`} icon={BookOpen} tone="cyan" />
        <Stat label="课程完成率" value={`${data?.summary.completionRate ?? 0}%`} hint={`已完成 ${data?.summary.completions ?? 0} 节 / 共 ${data?.summary.lessons ?? 0} 节`} icon={BarChart3} tone="blue" />
        <Stat label="作业提交" value={data?.summary.submissions ?? 0} hint={`待批阅 ${data?.summary.pending ?? 0} 份`} icon={ClipboardCheck} tone="amber" />
        <Stat label="均分" value={data?.summary.avgScore ?? "—"} hint="仅统计已批阅作业" icon={Activity} tone="violet" />
      </div>

      <Card className="mt-4" title="课程维度" desc="完成率按「班级学生数 × 课时数」计算" flush>
        {data?.courseRows.length ? (
          <table className="w-full">
            <thead className="bg-[#fafbfc]"><tr><Th>课程</Th><Th>类别</Th><Th>学生</Th><Th>课时</Th><Th>完成率</Th><Th>提交 / 待批</Th><Th>均分</Th></tr></thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {data.courseRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#fbfcfe]">
                  <Td className="text-[12px] font-medium">{row.title}<p className="text-[11px] text-[#98a2b3]">{row.status === "published" ? "已发布" : row.status === "draft" ? "草稿" : "已归档"}</p></Td>
                  <Td><Badge tone={row.kind === "general" ? "cyan" : row.kind === "vocational" ? "green" : "violet"}>{KIND_LABELS[row.kind]}</Badge></Td>
                  <Td className="text-[12px]">{row.students}</Td>
                  <Td className="text-[12px]">{row.lessons}</Td>
                  <Td><div className="w-[150px]"><Progress value={row.completionRate} label={`${row.completionRate}%`} tone={row.completionRate >= 60 ? "green" : "amber"} /></div></Td>
                  <Td className="text-[12px]">{row.submissions} / <span className={row.pending ? "text-[#b54708]" : ""}>{row.pending}</span></Td>
                  <Td className="text-[12px] font-semibold">{row.avgScore ?? "—"}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="暂无课程数据" desc="发布课程并建班后开始统计。" icon={BarChart3} />
        )}
      </Card>

      <Card className="mt-4" title="学生活跃度" desc="完成节数与作业均分，用于学情观察而非考核排名" flush>
        {data?.activityRows.length ? (
          <table className="w-full">
            <thead className="bg-[#fafbfc]"><tr><Th>学生</Th><Th>学号</Th><Th>完成节数</Th><Th>提交次数</Th><Th>作业均分</Th></tr></thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {data.activityRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#fbfcfe]">
                  <Td className="text-[12px] font-medium">{row.name}</Td>
                  <Td className="text-[12px]">{row.studentNo}</Td>
                  <Td className="text-[12px]">{row.completed}</Td>
                  <Td className="text-[12px]">{row.submissions}</Td>
                  <Td className="text-[12px] font-semibold">{row.avgScore ?? "—"}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="暂无学生数据" icon={Users} />
        )}
      </Card>

      <p className="mt-3 text-[11px] text-[#98a2b3]">统计只用于教学观察：完成率低不等于学生不努力，需结合班级与设备条件判断。</p>
    </AppShell>
  );
}
