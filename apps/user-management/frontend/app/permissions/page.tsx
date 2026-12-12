"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/shell";
import { Badge, Card, Td, Th, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

type MatrixRow = { action: string; platform_admin: string; school_admin: string; teaching_teacher: string; competition_advisor: string; competition_expert: string; student: string };

export default function PermissionsPage() {
  const { token } = useSession();
  const toast = useToast();
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);

  useEffect(() => {
    if (!token) return;
    api<{ matrix: MatrixRow[] }>("/api/permissions", { token })
      .then((data) => setMatrix(data.matrix))
      .catch((error) => toast.push("rose", "加载失败", error instanceof Error ? error.message : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <AppShell title="权限矩阵" subtitle="管理流程不等于专家评分，教学关系也不等于账号治理">
      <Card title="操作权限矩阵" desc="按六类授权身份对照，实际执行还要叠加对象关系、资格、状态与时间条件" flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse">
            <thead className="bg-[#f8fafc]">
              <tr>
                <Th>操作</Th>
                <Th>平台管理员</Th>
                <Th>校管理员</Th>
                <Th>教学教师 / 指导老师</Th>
                <Th>竞赛专家</Th>
                <Th>学生</Th>
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr key={row.action} className="border-b border-[#f0f2f7] last:border-0">
                  <Td className="font-medium text-ink">{row.action}</Td>
                  <Td className="text-[12px] text-[#175cd3]">{row.platform_admin}</Td>
                  <Td className="text-[12px]">{row.school_admin}</Td>
                  <Td className="text-[12px]">{row.teaching_teacher}{row.competition_advisor !== row.teaching_teacher ? ` / ${row.competition_advisor}` : ""}</Td>
                  <Td className="text-[12px]">{row.competition_expert}</Td>
                  <Td className="text-[12px]">{row.student}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <Card title="统一执行的判断顺序" desc="任何入口都按同一顺序校验，界面切换不能绕过">
          <div className="space-y-2">
            {["账号是否有效", "动作所需身份是否有效", "学校 / 教学 / 队伍 / 指派关系", "资格、赛段、时间与提交状态", "涉及资源时检查配额", "执行并记录操作日志"].map((step, index) => (
              <div key={step} className="flex items-center gap-2.5 rounded-lg border border-line bg-[#fafbfe] px-3 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eff4ff] text-[11px] font-semibold text-[#175cd3]">{index + 1}</span>
                <span className="text-[12px] text-ink">{step}</span>
                {index < 5 ? <ArrowRight className="ml-auto h-3 w-3 text-[#98a2b3]" /> : <ShieldCheck className="ml-auto h-3 w-3 text-[#027a48]" />}
              </div>
            ))}
          </div>
        </Card>

        <Card title="三类容易被误解的边界" desc="角色名称不自动包含全部能力">
          <div className="space-y-3">
            {[
              { title: "校管理员 ≠ 跨校审核", text: "只绑定已核验的本校标识，没有作品代提交、竞赛评分或全局账号治理权。" },
              { title: "指导老师 ≠ 代学生提交", text: "第一、第二指导老师管理关联队伍队务，但不能代学生正式提交作品，也不能评分。" },
              { title: "专家身份 ≠ 可评任意队伍", text: "必须同时具备专家资格、赛事指派和队伍指派；关联老师或参赛者需回避。" }
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-line px-3 py-3">
                <p className="text-[12px] font-medium text-ink">{item.title}</p>
                <p className="mt-1 text-[12px] leading-5 text-muted">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="violet">平台管理员：治理与审核流程</Badge>
            <Badge tone="blue">教学：课程与批阅</Badge>
            <Badge tone="amber">竞赛：队伍与提交</Badge>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
