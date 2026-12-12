"use client";

import { ScrollText, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, Empty, Input, Select, Td, Th, useToast, type Tone } from "@/components/ui";
import type { LogRow } from "@/lib/types";

const resultTone: Record<string, Tone> = { 通过: "green", 驳回: "rose", 完成: "blue", 失败: "amber" };

export default function LogsPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [keyword, setKeyword] = useState("");
  const [result, setResult] = useState("all");

  useEffect(() => {
    if (!token) return;
    api<{ logs: LogRow[] }>("/api/logs", { token })
      .then((data) => setLogs(data.logs))
      .catch((err) => push("rose", "读取操作记录失败", err instanceof ApiError ? err.message : ""));
  }, [token, push]);

  const filtered = logs.filter(
    (log) =>
      (result === "all" || log.result === result) &&
      (!keyword || log.actorName.includes(keyword) || log.action.includes(keyword) || log.targetName.includes(keyword) || log.detail.includes(keyword))
  );

  return (
    <AppShell
      title="操作记录"
      subtitle="记录操作人、动作、对象、结果与时间；按身份范围过滤可见记录"
      actions={
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
            <Input className="!w-[220px] pl-8" placeholder="搜索操作人 / 动作 / 队伍" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
          </div>
          <Select className="!w-[120px]" value={result} onChange={(event) => setResult(event.target.value)}>
            <option value="all">全部结果</option>
            {Object.keys(resultTone).map((key) => <option key={key} value={key}>{key}</option>)}
          </Select>
        </>
      }
    >
      <Card flush>
        {filtered.length ? (
          <table className="w-full">
            <thead className="bg-[#fafbfc]">
              <tr>
                <Th>时间</Th>
                <Th>操作人</Th>
                <Th>动作</Th>
                <Th>对象</Th>
                <Th>说明</Th>
                <Th>结果</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f4f7]">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#fbfcfe]">
                  <Td className="whitespace-nowrap text-[12px] text-[#667085]">{fmtDateTime(log.at)}</Td>
                  <Td className="text-[12px] font-medium">{log.actorName}</Td>
                  <Td className="text-[12px]">{log.action}</Td>
                  <Td className="text-[12px]">{log.targetName}</Td>
                  <Td className="max-w-[380px] text-[12px] text-[#667085]">{log.detail || "—"}</Td>
                  <Td><Badge tone={resultTone[log.result] ?? "slate"}>{log.result}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="暂无操作记录" desc="校审、提交、评分、晋级等关键动作会自动记录。" icon={ScrollText} />
        )}
      </Card>
      <p className="mt-3 text-[11px] text-[#98a2b3]">共 {filtered.length} 条记录，仅展示当前身份可见范围。</p>
    </AppShell>
  );
}
