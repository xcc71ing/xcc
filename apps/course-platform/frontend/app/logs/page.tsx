"use client";

import { ScrollText, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, Empty, Input, useToast, type Tone } from "@/components/ui";
import type { LogRow } from "@/lib/types";

const resultTone: Record<string, Tone> = { 通过: "green", 完成: "blue", 驳回: "rose", 失败: "amber" };

export default function LogsPage() {
  const { token } = useSession();
  const { push } = useToast();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    if (!token) return;
    api<{ logs: LogRow[] }>("/api/logs", { token })
      .then((data) => setLogs(data.logs))
      .catch((err) => push("rose", "读取记录失败", err instanceof ApiError ? err.message : ""));
  }, [token, push]);

  const filtered = logs.filter((log) => !keyword || log.actorName.includes(keyword) || log.action.includes(keyword) || log.targetName.includes(keyword));

  return (
    <AppShell
      title="操作记录"
      subtitle="课程发布、资料分发、作业提交与批阅均记录操作人与时间"
      actions={
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
          <Input className="!w-[220px] pl-8" placeholder="搜索操作人 / 动作 / 对象" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </div>
      }
    >
      <Card flush>
        {filtered.length ? (
          <div className="divide-y divide-[#f2f4f7]">
            {filtered.map((log) => (
              <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] text-ink">
                    <span className="font-medium">{log.actorName}</span>
                    <Badge tone="slate" className="mx-1.5">{log.actorRole === "teacher" ? "教师" : log.actorRole === "admin" ? "管理员" : "学生"}</Badge>
                    <span className="text-muted">{log.action}</span>
                    <span className="font-medium"> {log.targetName}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#98a2b3]">{log.detail || "—"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={resultTone[log.result] ?? "slate"}>{log.result}</Badge>
                  <span className="text-[11px] text-[#98a2b3]">{fmtDateTime(log.at)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="暂无操作记录" desc="关键动作会自动留痕。" icon={ScrollText} />
        )}
      </Card>
      <p className="mt-3 text-[11px] text-[#98a2b3]">共 {filtered.length} 条记录；平台管理员的操作只对管理员可见。</p>
    </AppShell>
  );
}
