"use client";

import { ScrollText, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/shell";
import { Badge, Card, Empty, Input, Select, Td, Th, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { OperationLog } from "@/lib/types";

const RESULT_TONES = { 通过: "green", 驳回: "rose", 完成: "blue", 失败: "rose" } as const;

export default function LogsPage() {
  const { token, has } = useSession();
  const toast = useToast();
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("all");

  useEffect(() => {
    if (!token) return;
    api<{ logs: OperationLog[] }>("/api/logs?limit=120", { token })
      .then((data) => setLogs(data.logs))
      .catch((error) => toast.push("rose", "加载失败", error instanceof Error ? error.message : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const rows = useMemo(
    () =>
      logs.filter((log) => {
        const text = [log.actorName, log.action, log.targetName, log.reason].filter(Boolean).join(" ").toLowerCase();
        return (!query || text.includes(query.toLowerCase())) && (result === "all" || log.result === result);
      }),
    [logs, query, result]
  );

  return (
    <AppShell
      title="操作日志"
      subtitle={has("log:read") ? "授权、核验、停用、审批的记录与依据" : "仅显示与本人相关的操作记录"}
      actions={<Badge tone="blue">{rows.length} 条记录</Badge>}
    >
      <Card
        title="操作留痕"
        desc="记录操作人、对象、时间、结果与必要原因，日志只读不可编辑"
        action={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
              <Input className="h-8 w-[220px] pl-8 text-[12px]" placeholder="搜索操作人 / 对象 / 原因" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <Select className="h-8 w-[120px] text-[12px]" value={result} onChange={(event) => setResult(event.target.value)}>
              <option value="all">全部结果</option>
              <option value="通过">通过</option>
              <option value="完成">完成</option>
              <option value="驳回">驳回</option>
            </Select>
          </div>
        }
        flush
      >
        {rows.length === 0 ? (
          <Empty title="没有匹配的日志" desc="调整筛选条件后重试。" icon={ScrollText} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead className="bg-[#f8fafc]">
                <tr>
                  <Th>时间</Th>
                  <Th>操作人</Th>
                  <Th>动作</Th>
                  <Th>对象</Th>
                  <Th>结果</Th>
                  <Th>原因 / 依据</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((log) => (
                  <tr key={log.id} className="border-b border-[#f0f2f7] last:border-0">
                    <Td className="whitespace-nowrap text-[12px] text-muted">{fmtDateTime(log.at)}</Td>
                    <Td>
                      <span className="font-medium text-ink">{log.actorName}</span>
                    </Td>
                    <Td>{log.action}</Td>
                    <Td>{log.targetName ?? "—"}</Td>
                    <Td>
                      <Badge tone={RESULT_TONES[log.result]}>{log.result}</Badge>
                    </Td>
                    <Td className="max-w-[320px] text-[12px] text-muted">{log.reason || "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-5" title="日志的作用" desc="权限判断依赖四层条件，事后追溯同样需要完整记录">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { title: "可追溯", text: "每条记录保留操作人、对象、时间与结果，异常授权能找到依据。" },
            { title: "可解释", text: "驳回与停用必须填写原因，避免只有结果没有理由。" },
            { title: "不替代审批", text: "日志记录操作结果，不改变资格、赛段与冻结等业务校验。" },
            { title: "范围受限", text: "校管理员只看到本校相关记录，教师只看到本人相关记录。" }
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-line bg-[#fafbfe] px-3 py-3">
              <p className="text-[12px] font-medium text-ink">{item.title}</p>
              <p className="mt-1 text-[12px] leading-5 text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
