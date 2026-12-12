"use client";

import { BookOpen, ChevronRight, GraduationCap, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Input, Modal, Progress, Select, Textarea, useToast, type Tone } from "@/components/ui";
import { COURSE_STATUS_LABELS, KIND_LABELS, type CourseSummary } from "@/lib/types";

const kindTone: Record<string, Tone> = { general: "cyan", vocational: "green", undergraduate: "violet" };
const statusTone: Record<string, Tone> = { draft: "slate", published: "green", archived: "amber" };

export default function CoursesPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [rows, setRows] = useState<CourseSummary[]>([]);
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", kind: "undergraduate", code: "", description: "", objectives: "", credit: "3", hours: "48" });

  const load = async () => {
    if (!token) return;
    try {
      const data = await api<{ courses: CourseSummary[] }>("/api/courses", { token });
      setRows(data.courses);
    } catch (err) {
      push("rose", "读取课程失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const canCreate = user?.role === "teacher" || user?.role === "admin";
  const filtered = rows.filter((row) => (kind === "all" || row.kind === kind) && (status === "all" || row.status === status));

  const create = async () => {
    if (!token) return;
    setSaving(true);
    try {
      await api("/api/courses", {
        method: "POST",
        token,
        body: {
          ...form,
          credit: Number(form.credit),
          hours: Number(form.hours),
          objectives: form.objectives.split(/\n|；|;/).map((item) => item.trim()).filter(Boolean)
        }
      });
      push("green", "课程草稿已创建", "补齐章节与课件后，在课程页发布。");
      setOpen(false);
      await load();
    } catch (err) {
      push("rose", "创建失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="课程与章节"
      subtitle="通识课 / 高职专业课 / 本科专业课分级建设；视频与课件只保存 URL"
      actions={canCreate ? <Button size="sm" variant="primary" icon={Plus} onClick={() => setOpen(true)}>新建课程</Button> : null}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select className="!w-[170px]" value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="all">全部类别</option>
          <option value="general">通识课</option>
          <option value="vocational">高职专业课</option>
          <option value="undergraduate">本科专业课</option>
        </Select>
        <Select className="!w-[140px]" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">全部状态</option>
          <option value="published">已发布</option>
          <option value="draft">草稿</option>
          <option value="archived">已归档</option>
        </Select>
        <span className="ml-auto text-[12px] text-[#98a2b3]">共 {filtered.length} 门课程</span>
      </div>

      <div className="grid gap-3.5 xl:grid-cols-2">
        {filtered.map((course) => (
          <Card key={course.id} className="transition hover:border-[#5eead4]" bodyClassName="!p-0">
            <div className={`h-1.5 w-full rounded-t-xl bg-gradient-to-r ${course.coverTone}`} />
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[15px] font-semibold text-ink">{course.title}</span>
                    <Badge tone={kindTone[course.kind]}>{KIND_LABELS[course.kind]}</Badge>
                    <Badge tone={statusTone[course.status]} dot>{COURSE_STATUS_LABELS[course.status]}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[#98a2b3]">{course.code} · {course.teacherName} · 创建于 {fmtDate(course.createdAt)}</p>
                </div>
                <div className="text-right text-[11px] text-[#98a2b3]">
                  <p>{course.credit} 学分</p>
                  <p>{course.hours} 学时</p>
                </div>
              </div>

              <p className="mt-2 line-clamp-2 min-h-[34px] text-[12px] leading-5 text-muted">{course.description || "暂无课程简介"}</p>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["章节", course.chapters], ["课时", course.lessons], ["作业", course.assignments]].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] py-2">
                    <p className="text-[15px] font-semibold text-ink">{value as number}</p>
                    <p className="text-[11px] text-[#98a2b3]">{label as string}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#f0f2f7] pt-3">
                <div className="flex items-center gap-3 text-[11px] text-[#667085]">
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{course.students} 名学生</span>
                  <span className="inline-flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" />{course.classes} 个班级</span>
                </div>
                <Link href={`/courses/${course.id}`} className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0f766e] hover:underline">
                  {user?.role === "student" ? "进入学习" : "课程管理"} <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {course.myProgress ? (
                <div className="mt-2">
                  <Progress value={course.myProgress.percent} label={`学习进度 ${course.myProgress.completed}/${course.myProgress.total}`} tone={course.myProgress.percent >= 80 ? "green" : "blue"} />
                </div>
              ) : null}
            </div>
          </Card>
        ))}
        {!filtered.length ? (
          <div className="xl:col-span-2"><Card><Empty title="没有符合条件的课程" desc="切换筛选，或新建课程草稿。" icon={BookOpen} /></Card></div>
        ) : null}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新建课程"
        desc="先保存为草稿；补齐章节与课件后再发布"
        width="max-w-[640px]"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void create()}>保存草稿</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="课程名称" className="sm:col-span-2"><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="例如 机器学习基础" /></Field>
          <Field label="课程类别">
            <Select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
              <option value="general">通识课</option>
              <option value="vocational">高职专业课</option>
              <option value="undergraduate">本科专业课</option>
            </Select>
          </Field>
          <Field label="课程代码"><Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="如 UG-301" /></Field>
          <Field label="学分"><Input type="number" value={form.credit} onChange={(event) => setForm({ ...form, credit: event.target.value })} /></Field>
          <Field label="学时"><Input type="number" value={form.hours} onChange={(event) => setForm({ ...form, hours: event.target.value })} /></Field>
          <Field label="课程简介" className="sm:col-span-2"><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="面向对象、主要内容与考核方式" /></Field>
          <Field label="学习目标（每行一条）" className="sm:col-span-2">
            <Textarea value={form.objectives} onChange={(event) => setForm({ ...form, objectives: event.target.value })} placeholder={"独立完成数据探索\n解释常见模型的偏差方差\n把模型封装成可调用服务"} />
          </Field>
        </div>
      </Modal>
    </AppShell>
  );
}
