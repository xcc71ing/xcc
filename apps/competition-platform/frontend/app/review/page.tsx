"use client";

import { AlertTriangle, CheckCircle2, ClipboardCheck, FileText, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Textarea, useToast } from "@/components/ui";
import type { QueueItem } from "@/lib/types";

export default function ReviewPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [scores, setScores] = useState<Record<string, Record<number, string>>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    if (!token) return;
    try {
      const data = await api<{ queue: QueueItem[] }>("/api/review/queue", { token });
      setQueue(data.queue);
      const initial: Record<string, Record<number, string>> = {};
      const initialComments: Record<string, string> = {};
      data.queue.forEach((item) => {
        initial[item.teamId] = {};
        item.questions.forEach((question) => {
          const existing = item.existingGrade?.items.find((grade) => grade.no === question.no)?.score;
          initial[item.teamId][question.no] = existing !== undefined ? String(existing) : "";
        });
        initialComments[item.teamId] = item.existingGrade?.comment ?? "";
      });
      setScores(initial);
      setComments(initialComments);
    } catch (err) {
      push("rose", "读取评审任务失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const submitGrade = async (item: QueueItem) => {
    if (!token) return;
    const items = item.questions.map((question) => ({
      no: question.no,
      score: Number(scores[item.teamId]?.[question.no] ?? "")
    }));
    if (items.some((entry) => Number.isNaN(entry.score) || entry.score < 0)) {
      push("amber", "请填写完整分数", "每道题都需要 0 到满分之间的分数。");
      return;
    }
    const invalid = items.find((entry) => {
      const question = item.questions.find((row) => row.no === entry.no);
      return question && entry.score > question.maxScore;
    });
    if (invalid) {
      push("amber", "分数超出满分", "请核对每题分值后重新提交。");
      return;
    }
    if (!(comments[item.teamId] ?? "").trim()) {
      push("amber", "请填写评语", "评审记录必须写明得分依据与改进建议。");
      return;
    }
    setSavingId(item.teamId);
    try {
      const result = await api<{ total: number }>("/api/grades", {
        method: "POST",
        token,
        body: { teamId: item.teamId, items, comment: comments[item.teamId] ?? "" }
      });
      push("green", "评分已保存", `${item.teamName} 合计 ${result.total} 分；修改会保留历史记录。`);
      await load();
    } catch (err) {
      push("rose", "评分被拒绝", err instanceof ApiError ? err.message : "");
    } finally {
      setSavingId(null);
    }
  };

  const total = (item: QueueItem) =>
    item.questions.reduce((sum, question) => sum + (Number(scores[item.teamId]?.[question.no]) || 0), 0);

  return (
    <AppShell
      title="评审任务"
      subtitle={`${user?.name ?? ""} · 只读已提交材料，评分记录会写入操作日志`}
      actions={<Badge tone="green" dot>资格有效</Badge>}
    >
      {!queue.length ? (
        <Card><Empty title="暂无指派任务" desc="专家评分需要「资格有效 + 赛事指派 + 队伍指派」三项同时满足；未满足时会在这里提示。" icon={ClipboardCheck} /></Card>
      ) : null}

      <div className="space-y-4">
        {queue.map((item) => (
          <Card
            key={item.teamId}
            title={
              <div className="flex flex-wrap items-center gap-1.5">
                <span>{item.teamName}</span>
                <Badge tone="blue">{item.competitionName}</Badge>
                <Badge tone="slate">{item.trackName}</Badge>
                {item.existingGrade ? <Badge tone="green">已评分 {item.existingGrade.total}</Badge> : <Badge tone="amber">待评分</Badge>}
              </div>
            }
            desc={`${item.schoolName} · 已提交 ${item.submittedCount} 项材料`}
            action={
              <div className="text-right">
                <p className="text-[11px] text-[#98a2b3]">合计</p>
                <p className="text-[18px] font-semibold text-ink">{total(item)}</p>
              </div>
            }
          >
            {item.conflict ? (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#fee4e2] bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
                <span>存在利益冲突：{item.conflict}。该队伍不能评分。</span>
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#475467]">提交材料</p>
                <ul className="space-y-1.5">
                  {item.submissions.map((file) => (
                    <li key={file.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[12px] text-ink">
                          <FileText className="h-3.5 w-3.5 text-[#667085]" />
                          {file.kind === "answer" ? `第 ${file.questionNo} 题 · ` : "作品包 · "}
                          {file.fileName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#98a2b3]">{file.fileSizeMb}MB · {fmtDateTime(file.submittedAt)}</p>
                      </div>
                      <Badge tone="green">已提交</Badge>
                    </li>
                  ))}
                  {!item.submissions.length ? <p className="text-[12px] text-[#98a2b3]">尚未正式提交材料</p> : null}
                </ul>
                {item.existingGrade ? (
                  <p className="mt-2 text-[11px] text-[#667085]">
                    上次评分：{item.existingGrade.total} 分 · {item.existingGrade.reviewerName} · {fmtDateTime(item.existingGrade.updatedAt)}
                  </p>
                ) : null}
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#475467]">逐题评分</p>
                <div className="space-y-2">
                  {item.questions.map((question) => (
                    <div key={question.no} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] text-ink">{question.no}. {question.title}</p>
                        <p className="text-[11px] text-[#98a2b3]">满分 {question.maxScore}</p>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={question.maxScore}
                        value={scores[item.teamId]?.[question.no] ?? ""}
                        disabled={Boolean(item.conflict)}
                        onChange={(event) =>
                          setScores((prev) => ({
                            ...prev,
                            [item.teamId]: { ...prev[item.teamId], [question.no]: event.target.value }
                          }))
                        }
                        className="h-8 w-[76px] rounded-lg border border-line px-2 text-right text-[13px] outline-none focus:border-[#84adff] focus:ring-2 focus:ring-[#dbe6ff]"
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
                <Field label="评语（可选）" className="mt-2">
                  <Textarea
                    className="min-h-[64px]"
                    value={comments[item.teamId] ?? ""}
                    onChange={(event) => setComments((prev) => ({ ...prev, [item.teamId]: event.target.value }))}
                    placeholder="方案亮点、扣分原因、改进建议"
                  />
                </Field>
                <Button
                  className="mt-2 w-full"
                  variant="primary"
                  icon={Send}
                  loading={savingId === item.teamId}
                  disabled={Boolean(item.conflict) || item.submissions.length === 0}
                  onClick={() => void submitGrade(item)}
                >
                  保存评分
                </Button>
                {item.submissions.length === 0 ? <p className="mt-1 text-[11px] text-[#b54708]">队伍尚未正式提交，暂不能评分</p> : null}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <p className="mt-4 flex items-start gap-2 text-[12px] text-[#667085]">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-[#027a48]" />
        每竞赛每队仅保留一条当前评分，修改会追加历史记录，不代表多专家独立打分汇总。
      </p>
    </AppShell>
  );
}
