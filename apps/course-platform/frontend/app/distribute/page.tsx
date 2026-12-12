"use client";

import { Download, Send, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Empty, Field, Select, Tabs, Textarea, useToast } from "@/components/ui";
import { KIND_LABELS, type CourseDetail, type CourseSummary, type DistributionRow } from "@/lib/types";

export default function DistributePage() {
  const { token } = useSession();
  const { push } = useToast();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [courseId, setCourseId] = useState("");
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [targetType, setTargetType] = useState<"class" | "students">("class");
  const [classId, setClassId] = useState("");
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [lessonId, setLessonId] = useState("");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<DistributionRow[]>([]);
  const [saving, setSaving] = useState(false);

  const loadDistributions = async () => {
    if (!token) return;
    const data = await api<{ distributions: DistributionRow[] }>("/api/distributions", { token });
    setRows(data.distributions);
  };

  useEffect(() => {
    if (!token) return;
    api<{ courses: CourseSummary[] }>("/api/courses", { token })
      .then((data) => {
        const visible = data.courses.filter((course) => course.status === "published");
        setCourses(visible);
        if (visible[0]) setCourseId(visible[0].id);
      })
      .catch((err) => push("rose", "读取课程失败", err instanceof ApiError ? err.message : ""));
    void loadDistributions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token || !courseId) return;
    api<CourseDetail>(`/api/courses/${courseId}`, { token })
      .then((data) => {
        setDetail(data);
        setClassId(data.course.classes[0]?.id ?? "");
        setStudentIds([]);
        setLessonId(data.course.chapters[0]?.lessons[0]?.id ?? "");
      })
      .catch((err) => push("rose", "读取课程详情失败", err instanceof ApiError ? err.message : ""));
  }, [courseId, token, push]);

  const lessons = detail?.course.chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ ...lesson, chapterTitle: chapter.title }))) ?? [];
  const roster = detail?.roster ?? [];

  const submit = async () => {
    if (!token || !courseId) return;
    if (!lessonId) {
      push("amber", "请选择要分发的资料");
      return;
    }
    if (targetType === "class" && !classId) {
      push("amber", "请选择班级");
      return;
    }
    if (targetType === "students" && studentIds.length === 0) {
      push("amber", "请至少选择一名学生");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ students: number }>("/api/distribute", {
        method: "POST",
        token,
        body: { courseId, classId: targetType === "class" ? classId : "", studentIds: targetType === "students" ? studentIds : [], lessonId, note }
      });
      push("green", "资料已送达", `${result.students} 名学生收到《${lessons.find((lesson) => lesson.id === lessonId)?.title ?? ""}》`);
      setNote("");
      await loadDistributions();
    } catch (err) {
      push("rose", "分发失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="资料分发" subtitle="按班级批次分发或针对个人补发；只记录送达范围，不声称已读">
      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <Card title="发起分发" desc="选择课程、资料与目标范围">
          <div className="space-y-3">
            <Field label="课程">
              <Select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.title}（{KIND_LABELS[course.kind]}）</option>)}
              </Select>
            </Field>
            <Field label="资料" hint="视频、讲义或实训手册">
              <Select value={lessonId} onChange={(event) => setLessonId(event.target.value)}>
                <option value="">请选择资料</option>
                {lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.chapterTitle} · {lesson.title}</option>)}
              </Select>
            </Field>
            <Tabs value={targetType} onChange={setTargetType} items={[{ value: "class", label: "按班级" }, { value: "students", label: "按个人" }]} />
            {targetType === "class" ? (
              <Field label="班级">
                <Select value={classId} onChange={(event) => setClassId(event.target.value)}>
                  <option value="">请选择班级</option>
                  {(detail?.course.classes ?? []).map((klass) => <option key={klass.id} value={klass.id}>{klass.name} · {klass.studentIds.length} 人</option>)}
                </Select>
              </Field>
            ) : (
              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[#475467]">学生（可多选）</p>
                <div className="max-h-[200px] space-y-1 overflow-y-auto rounded-lg border border-line p-2">
                  {roster.map((student) => (
                    <label key={student.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12px] hover:bg-[#f7f9fc]">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-[#0f766e]"
                        checked={studentIds.includes(student.id)}
                        onChange={(event) => setStudentIds(event.target.checked ? [...studentIds, student.id] : studentIds.filter((id) => id !== student.id))}
                      />
                      <span className="text-ink">{student.name}</span>
                      <span className="text-[#98a2b3]">{student.studentNo} · {student.className}</span>
                    </label>
                  ))}
                  {!roster.length ? <p className="px-2 py-2 text-[12px] text-muted">该课程暂无学生名单</p> : null}
                </div>
              </div>
            )}
            <Field label="分发说明" hint="例如 课前阅读、补发任务书、截止时间调整">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="课堂讨论按材料中的三个问题展开。" />
            </Field>
            <Button className="w-full" variant="primary" icon={Send} loading={saving} onClick={() => void submit()}>确认分发</Button>
            {detail?.distributions.length ? (
              <p className="text-[11px] text-[#98a2b3]">本课程已分发 {detail.distributions.length} 次，最近一次 {fmtDateTime(detail.distributions[0].createdAt)}</p>
            ) : null}
          </div>
        </Card>

        <Card title="分发记录" desc="谁、向谁、发了什么、什么时候" flush>
          {rows.length ? (
            <ul className="divide-y divide-[#f2f4f7]">
              {rows.map((row) => (
                <li key={row.id} className="px-5 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                        <Download className="h-3.5 w-3.5 text-[#0f766e]" />{row.lessonTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                        {row.teacherName} → {row.targetType === "class" ? row.className : row.studentNames.join("、")}
                        {row.studentNames.length ? `（${row.studentNames.length} 人）` : ""}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#98a2b3]">{fmtDateTime(row.createdAt)}</span>
                  </div>
                  {row.note ? <p className="mt-1 text-[12px] leading-5 text-[#475467]">{row.note}</p> : null}
                  <div className="mt-1.5 flex gap-1.5">
                    <Badge tone={row.targetType === "class" ? "blue" : "amber"}>
                      <Users className="h-3 w-3" />{row.targetType === "class" ? "班级批次" : "个人补发"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="暂无分发记录" desc="确认分发后，记录会显示在这里。" icon={Send} />
          )}
        </Card>
      </div>
    </AppShell>
  );
}
