"use client";

import { Info, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AppShell } from "@/components/shell";
import { Badge, Card, Td, Th } from "@/components/ui";

type MatrixRow = { action: string; admin: string; teacher: string; student: string };

const columns: { key: "admin" | "teacher" | "student"; label: string }[] = [
  { key: "admin", label: "平台管理员" },
  { key: "teacher", label: "教师" },
  { key: "student", label: "学生" }
];

const positive = (value: string) => !["无", "—", ""].includes(value);

export default function MatrixPage() {
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [boundaries, setBoundaries] = useState<string[]>([]);

  useEffect(() => {
    api<{ matrix: MatrixRow[]; boundaries: string[] }>("/api/matrix")
      .then((data) => {
        setMatrix(data.matrix);
        setBoundaries(data.boundaries);
      })
      .catch(() => {
        setMatrix([]);
        setBoundaries([]);
      });
  }, []);

  return (
    <AppShell title="角色与边界" subtitle="课程平台三类身份的动作范围与必须写明的限制" actions={<Badge tone="green" dot>演示口径</Badge>}>
      <Card title="动作边界矩阵" desc="越权动作前端不展示，后端仍逐条校验" flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-[#fafbfc]">
              <tr>
                <Th className="w-[34%]">动作</Th>
                {columns.map((column) => <Th key={column.key}>{column.label}</Th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {matrix.map((row) => (
                <tr key={row.action} className="hover:bg-[#fbfcfe]">
                  <Td className="text-[12px] font-medium text-ink">{row.action}</Td>
                  {columns.map((column) => (
                    <Td key={column.key}>
                      <span className={`text-[12px] ${positive(row[column.key]) ? "text-[#344054]" : "text-[#b0b7c3]"}`}>{row[column.key]}</span>
                    </Td>
                  ))}
                </tr>
              ))}
              {!matrix.length ? <tr><Td className="py-8 text-center text-[12px] text-muted">正在读取…</Td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card title="必须写明的边界" desc="验收时逐条核对">
          <ul className="space-y-2.5">
            {boundaries.map((item) => (
              <li key={item} className="flex items-start gap-2 rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2.5 text-[12px] leading-5 text-[#475467]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b54708]" />
                {item}
              </li>
            ))}
            {!boundaries.length ? <li className="text-[12px] text-muted">正在读取…</li> : null}
          </ul>
        </Card>
        <Card title="与竞赛 / 用户系统的关系" desc="三套系统独立运行，不合并">
          <ul className="space-y-2.5 text-[12px] leading-5 text-[#475467]">
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-[#027a48]" />课程平台使用独立会话，不复用其他系统登录态。</li>
            <li className="flex items-start gap-2"><Info className="mt-0.5 h-3.5 w-3.5 text-[#b54708]" />通识课也需入班才能记进度，避免匿名刷数据。</li>
            <li className="flex items-start gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 text-[#5925dc]" />教师不能二次改分；管理员改分必须留日志。</li>
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
