"use client";

import { Info, Lock, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Card, Td, Th, useToast } from "@/components/ui";
import { ROLE_LABELS, type Role } from "@/lib/types";

type MatrixRow = { action: string; super_admin: string; school_admin: string; advisor: string; expert: string; student: string };

const columns: { key: Role; width: string }[] = [
  { key: "super_admin", width: "12%" },
  { key: "school_admin", width: "15%" },
  { key: "advisor", width: "15%" },
  { key: "expert", width: "15%" },
  { key: "student", width: "15%" }
];

const positive = (value: string) => !["无", "—", ""].includes(value);

export default function MatrixPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [boundaries, setBoundaries] = useState<string[]>([]);

  useEffect(() => {
    api<{ matrix: MatrixRow[]; boundaries: string[] }>("/api/matrix")
      .then((data) => {
        setMatrix(data.matrix);
        setBoundaries(data.boundaries);
      })
      .catch((err) => push("rose", "读取权限矩阵失败", err instanceof ApiError ? err.message : ""));
  }, [push]);

  return (
    <AppShell title="角色与边界" subtitle="六类身份的动作边界，以及必须显式说明的限制" actions={<Badge tone="green" dot>演示口径</Badge>}>
      <Card title="动作边界矩阵" desc="此表为评审口径：越权动作在前端不展示，后端仍逐条校验" flush>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead className="bg-[#fafbfc]">
              <tr>
                <Th className="w-[22%]">动作</Th>
                {columns.map((column) => (
                  <Th key={column.key} className={column.width}>{ROLE_LABELS[column.key]}</Th>
                ))}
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
              {!matrix.length ? (
                <tr><Td className="py-8 text-center text-[12px] text-muted" >正在读取…</Td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card title="必须写明的边界" desc="对外说明与验收时逐条核对">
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

        <Card title="身份一致性" desc="与用户管理系统的资格核验保持同一口径">
          <ul className="space-y-2.5 text-[12px] leading-5 text-[#475467]">
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-[#027a48]" />专家资格未核验时不能登录评审，也不允许被指派。</li>
            <li className="flex items-start gap-2"><Users className="mt-0.5 h-3.5 w-3.5 text-[#175cd3]" />校审与代建都属于学校身份动作，需要学校关系已核验。</li>
            <li className="flex items-start gap-2"><Info className="mt-0.5 h-3.5 w-3.5 text-[#b54708]" />竞赛平台使用独立会话，不复用用户管理系统的登录态。</li>
            <li className="flex items-start gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 text-[#5925dc]" />平台管理员不参与评分，只负责配置、指派、晋级与公示。</li>
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
