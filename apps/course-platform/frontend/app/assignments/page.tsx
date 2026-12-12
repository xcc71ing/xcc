"use client";

import { CheckCircle2, ClipboardCheck, FileText, Send, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Drawer, Empty, Field, Input, Modal, Select, Tabs, Td, Th, Textarea, useToast, type Tone } from "@/components/ui";
import { KIND_LABELS, type AssignmentRow, type Assignment, type SubmissionRow } from "@/lib/types";

const statusTone: Record<string, Tone> = { submitted: "amber", graded: "green" };

export default function AssignmentsPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [tab, setTab] = useState("submitted");
  const [courseId, setCourseId] = useState("all");
  const [detail, setDetail] = useState<SubmissionRow | null>(null);
  const [grade, setGrade] = useState({ score: "", comment: "" });
  const [target, setTarget] = useState<Assignment | null>(null);
  const [work, setWork] = useState({ fileName: "", fileUrl: "", note: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token) return;
    try {
      const [assignmentData, submissionData] = await Promise.all([
        api<{ assignments: AssignmentRow[] }>(`/api/assignments${courseId === "all" ? "" : `?courseId=${courseId}`}`, { token }),
        user?.role === "student"
          ? Promise.resolve({ submissions: [] as SubmissionRow[] })
          : api<{ submissions: SubmissionRow[] }>("/api/submissions", { token })
      ]);
      setAssignments(assignmentData.assignments);
      setSubmissions(submissionData.submissions);
    } catch (err) {
      push("rose", "读取作业失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, courseId]);

  const filteredSubs = submissions.filter((item) => (tab === "all" || item.status === tab) && (courseId === "all" || item.courseId === courseId));

  const openGrade = (submission: SubmissionRow) => {
    setDetail(submission);
    setGrade({ score: submission.score !== null ? String(submission.score) : "", comment: submission.comment || "" });
  };

  const submitGrade = async () => {
    if (!token || !detail) return;
    if (!grade.comment.trim()) {
      push("amber", "请填写评语", "评语会同步给学生。");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/submissions/${detail.id}/grade`, { method: "POST", token, body: { score: Number(grade.score), comment: grade.comment } });
      push("green", "批阅完成", `${detail.studentName} · ${grade.score} 分`);
      setDetail(null);
      await load();
    } catch (err) {
      push("rose", "批阅失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const submitWork = async () => {
    if (!token || !target) return;
    if (!work.fileName.trim()) {
      push("amber", "请填写文件名");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/assignments/${target.id}/submit`, { method: "POST", token, body: work });
      push("green", "作业已提交");
      setTarget(null);
      setWork({ fileName: "", fileUrl: "", note: "" });
      await load();
    } catch (err) {
      push("rose", "提交失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title={user?.role === "student" ? "我的作业" : "作业与批阅"}
      subtitle={user?.role === "student" ? "截止前可覆盖提交；批阅后不能修改" : "只批阅本人课程；评分与评语会记录并同步"}
      actions={
        <Select className="!w-[220px]" value={courseId} onChange={(event) => setCourseId(event.target.value)}>
          <option value="all">全部课程</option>
          {assignments.length ? [...new Map(assignments.map((item) => [item.courseId, item.courseTitle])).entries()].map(([id, title]) => (
            <option key={id} value={id}>{title}</option>
          )) : null}
        </Select>
      }
    >
      {user?.role === "student" ? (
        <div className="grid gap-3.5 xl:grid-cols-2">
          {assignments.map((assignment) => {
            const submission = assignment.mySubmission;
            return (
              <Card
                key={assignment.id}
                title={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>{assignment.title}</span>
                    <Badge tone={assignment.kind === "code" ? "violet" : "blue"}>{assignment.kind === "code" ? "代码" : "报告"}</Badge>
                  </div>
                }
                desc={`${assignment.courseTitle} · ${KIND_LABELS[assignment.courseKind]} · 满分 ${assignment.maxScore}`}
              >
                <p className="text-[12px] leading-5 text-[#475467]">{assignment.description}</p>
                <p className="mt-1.5 text-[11px] text-[#98a2b3]">截止 {fmtDateTime(assignment.dueAt)}</p>
                {submission ? (
                  <div className="mt-2.5 rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
                    <div className="flex items-center justify-between">
                      <span className="truncate text-[12px] text-ink">{submission.fileName}</span>
                      {submission.status === "graded" ? <Badge tone="green">{submission.score} 分</Badge> : <Badge tone="amber">待批阅</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#98a2b3]">提交于 {fmtDateTime(submission.createdAt)}</p>
                    {submission.comment ? <p className="mt-1 text-[11px] text-[#475467]">评语：{submission.comment}</p> : null}
                    {submission.status !== "graded" ? (
                      <Button size="sm" variant="ghost" className="mt-1 !h-7 !px-2" onClick={() => { setTarget(assignment); setWork({ fileName: submission.fileName, fileUrl: submission.fileUrl, note: submission.note }); }}>重新提交</Button>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] text-[#98a2b3]">尚未提交</span>
                    <Button size="sm" variant="subtle" icon={Upload} onClick={() => { setTarget(assignment); setWork({ fileName: "", fileUrl: "", note: "" }); }}>提交作业</Button>
                  </div>
                )}
              </Card>
            );
          })}
          {!assignments.length ? <div className="xl:col-span-2"><Card><Empty title="暂无作业" desc="加入课程班级后，教师布置的作业会显示在这里。" icon={ClipboardCheck} /></Card></div> : null}
        </div>
      ) : (
        <>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "submitted", label: "待批阅", count: submissions.filter((item) => item.status === "submitted" && (courseId === "all" || item.courseId === courseId)).length },
              { value: "graded", label: "已批阅", count: submissions.filter((item) => item.status === "graded" && (courseId === "all" || item.courseId === courseId)).length },
              { value: "all", label: "全部", count: submissions.filter((item) => courseId === "all" || item.courseId === courseId).length }
            ]}
          />
          <Card className="mt-4" title="提交记录" desc="报告与代码统一排期；点击行查看并批阅" flush>
            {filteredSubs.length ? (
              <table className="w-full">
                <thead className="bg-[#fafbfc]">
                  <tr><Th>学生</Th><Th>课程 / 作业</Th><Th>文件</Th><Th>提交时间</Th><Th>状态</Th><Th>分数</Th><Th /></tr>
                </thead>
                <tbody className="divide-y divide-[#f2f4f7]">
                  {filteredSubs.map((submission) => (
                    <tr key={submission.id} className="hover:bg-[#fbfcfe]">
                      <Td>
                        <p className="text-[12px] font-medium text-ink">{submission.studentName}</p>
                        <p className="text-[11px] text-[#98a2b3]">{submission.kind === "code" ? "代码" : "报告"}</p>
                      </Td>
                      <Td className="text-[12px]">{submission.courseTitle}<p className="text-[11px] text-[#98a2b3]">{submission.assignmentTitle}</p></Td>
                      <Td className="max-w-[240px] truncate text-[12px]"><FileText className="mr-1 inline h-3.5 w-3.5 text-[#667085]" />{submission.fileName}</Td>
                      <Td className="whitespace-nowrap text-[12px] text-[#667085]">{fmtDateTime(submission.createdAt)}</Td>
                      <Td><Badge tone={statusTone[submission.status]}>{submission.status === "graded" ? "已批阅" : "待批阅"}</Badge></Td>
                      <Td className="text-[12px] font-semibold">{submission.score ?? "—"}</Td>
                      <Td>
                        <button className="text-[12px] font-medium text-[#0f766e] hover:underline" onClick={() => openGrade(submission)}>
                          {submission.status === "graded" ? "查看" : "批阅"}
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty title="没有符合条件的提交" desc="学生提交作业后会出现在这里。" icon={ClipboardCheck} />
            )}
          </Card>
        </>
      )}

      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.studentName} · ${detail.assignmentTitle}` : ""}
        desc={detail ? `${detail.courseTitle} · 满分 ${detail.maxScore} · 提交于 ${fmtDateTime(detail.createdAt)}` : undefined}
        width="w-[520px]"
        footer={
          detail ? (
            <>
              {detail.status === "graded" ? <Badge tone="green">已批阅 {detail.score} 分</Badge> : null}
              <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>关闭</Button>
              <Button size="sm" variant="primary" loading={saving} disabled={user?.role === "teacher" && detail.status === "graded"} onClick={() => void submitGrade()}>
                {detail.status === "graded" ? "保存修改" : "确认批阅"}
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-line bg-[#fbfcfe] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[12px] text-ink"><FileText className="h-3.5 w-3.5" />{detail.fileName}</p>
              <p className="mt-1 truncate text-[11px] text-[#98a2b3]">{detail.fileUrl}</p>
              {detail.note ? <p className="mt-1.5 text-[12px] leading-5 text-[#475467]">提交说明：{detail.note}</p> : null}
            </div>
            {detail.status === "graded" ? (
              <div className="rounded-lg border border-[#d1fadf] bg-[#f6fef9] px-3.5 py-3 text-[12px] text-[#027a48]">
                评分 {detail.score} · {detail.gradedByName} · {fmtDateTime(detail.gradedAt)}
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-[110px_1fr]">
              <Field label="分数"><Input type="number" min={0} max={detail.maxScore} value={grade.score} onChange={(event) => setGrade({ ...grade, score: event.target.value })} disabled={user?.role === "teacher" && detail.status === "graded"} /></Field>
              <Field label="评语（必填）"><Textarea className="min-h-[90px]" value={grade.comment} onChange={(event) => setGrade({ ...grade, comment: event.target.value })} placeholder="得分依据、扣分点与改进建议" disabled={user?.role === "teacher" && detail.status === "graded"} /></Field>
            </div>
            {user?.role === "teacher" && detail.status === "graded" ? <p className="text-[11px] text-[#98a2b3]">教师不能二次改分；如需调整，由平台管理员处理并记录日志。</p> : null}
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`提交作业 · ${target?.title ?? ""}`}
        desc={target ? `截止 ${fmtDateTime(target.dueAt)} · 满分 ${target.maxScore}` : undefined}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setTarget(null)}>取消</Button>
            <Button size="sm" variant="primary" icon={Send} loading={saving} onClick={() => void submitWork()}>提交</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="文件名" hint="报告用 PDF，代码用 .ipynb 或 .py"><Input value={work.fileName} onChange={(event) => setWork({ ...work, fileName: event.target.value })} placeholder="如 赵清禾-实验报告.pdf" /></Field>
          <Field label="文件地址"><Input value={work.fileUrl} onChange={(event) => setWork({ ...work, fileUrl: event.target.value })} placeholder="oss://course/..." /></Field>
          <Field label="提交说明"><Textarea value={work.note} onChange={(event) => setWork({ ...work, note: event.target.value })} placeholder="数据来源、运行方式、结论摘要" /></Field>
          {target ? <p className="flex items-center gap-1.5 text-[11px] text-[#027a48]"><CheckCircle2 className="h-3.5 w-3.5" />课程 {target.courseId} · 仅本人作业，可覆盖至截止时间</p> : null}
        </div>
      </Modal>
    </AppShell>
  );
}
