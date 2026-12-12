"use client";

import { Copy, Plus, Search, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import { Badge, Button, Card, Drawer, Empty, Field, Input, Modal, Progress, Select, Td, Th, useToast } from "@/components/ui";
import { KIND_LABELS, type ClassRow, type CourseSummary } from "@/lib/types";

type StudentBasic = { id: string; name: string; studentNo: string; department: string; schoolName: string };

export default function ClassesPage() {
  const { user, token } = useSession();
  const { push } = useToast();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [students, setStudents] = useState<StudentBasic[]>([]);
  const [keyword, setKeyword] = useState("");
  const [detail, setDetail] = useState<ClassRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ courseId: "", name: "", term: "2026 秋" });
  const [importOpen, setImportOpen] = useState(false);
  const [importId, setImportId] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!token) return;
    try {
      const [classData, courseData] = await Promise.all([
        api<{ classes: ClassRow[] }>("/api/classes", { token }),
        api<{ courses: CourseSummary[] }>("/api/courses", { token })
      ]);
      setClasses(classData.classes);
      setCourses(courseData.courses);
      if (user?.role !== "student") {
        const roster = await api<{ students: StudentBasic[] }>("/api/students", { token });
        setStudents(roster.students);
      }
    } catch (err) {
      push("rose", "读取班级失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const canManage = user?.role === "teacher" || user?.role === "admin";
  const filtered = classes.filter((klass) => !keyword || klass.name.includes(keyword) || klass.courseTitle.includes(keyword) || klass.teacherName.includes(keyword));

  const create = async () => {
    if (!token) return;
    if (!createForm.courseId) {
      push("amber", "请选择课程");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ id: string; inviteCode: string }>("/api/classes", { method: "POST", token, body: createForm });
      push("green", "班级已创建", `邀请码 ${result.inviteCode}，发给学生即可加入。`);
      setCreateOpen(false);
      await load();
    } catch (err) {
      push("rose", "创建失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const importStudent = async () => {
    if (!token || !detail || !importId) {
      push("amber", "请选择学生");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/classes/${detail.id}/enroll`, { method: "POST", token, body: { studentId: importId } });
      push("green", "已导入名单");
      setImportOpen(false);
      setImportId("");
      await load();
      const refreshed = await api<{ classes: ClassRow[] }>("/api/classes", { token });
      setDetail(refreshed.classes.find((item) => item.id === detail.id) ?? null);
    } catch (err) {
      push("rose", "导入失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      push("green", "邀请码已复制", code);
    } catch {
      push("amber", "复制失败", `请手动复制邀请码：${code}`);
    }
  };

  return (
    <AppShell
      title="班级与名单"
      subtitle="教师建班后导入名单或发邀请码；学生入班后才能记进度、交作业"
      actions={
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
            <Input className="!w-[220px] pl-8" placeholder="搜索班级 / 课程 / 教师" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
          </div>
          {canManage ? <Button size="sm" variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>新建班级</Button> : null}
        </>
      }
    >
      <div className="grid gap-3.5 xl:grid-cols-2">
        {filtered.map((klass) => (
          <Card
            key={klass.id}
            title={
              <div className="flex flex-wrap items-center gap-1.5">
                <span>{klass.name}</span>
                <Badge tone="green">{klass.term}</Badge>
              </div>
            }
            desc={`${klass.courseTitle} · ${KIND_LABELS[klass.courseKind]} · ${klass.teacherName}`}
            action={<Button size="sm" variant="ghost" onClick={() => setDetail(klass)}>名单与进度</Button>}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["学生", klass.studentCount], ["待批阅", klass.pendingGrade], ["邀请码", canManage ? klass.inviteCode : "—"]].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] py-2">
                  <p className="truncate text-[14px] font-semibold text-ink">{value}</p>
                  <p className="text-[11px] text-[#98a2b3]">{label as string}</p>
                </div>
              ))}
            </div>
            {canManage ? (
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-[#98a2b3]">邀请码用于学生自助加入</span>
                <button className="inline-flex items-center gap-1 text-[12px] text-[#0f766e] hover:underline" onClick={() => void copyCode(klass.inviteCode)}>
                  <Copy className="h-3.5 w-3.5" />复制
                </button>
              </div>
            ) : null}
          </Card>
        ))}
        {!filtered.length ? (
          <div className="xl:col-span-2"><Card><Empty title="暂无班级" desc={canManage ? "为课程新建班级，并导入学生名单。" : "教师建班后会显示在这里。"} icon={Users} /></Card></div>
        ) : null}
      </div>

      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ""}
        desc={detail ? `${detail.courseTitle} · ${detail.teacherName} · ${detail.term}` : undefined}
        width="w-[560px]"
        footer={
          canManage ? (
            <>
              <Button size="sm" variant="subtle" icon={UserPlus} onClick={() => setImportOpen(true)}>导入学生</Button>
              <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>关闭</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>关闭</Button>
          )
        }
      >
        {detail ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["学生", detail.studentCount], ["待批阅", detail.pendingGrade], ["课程", detail.courseTitle]].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-line px-2 py-2">
                  <p className="truncate text-[13px] font-semibold text-ink">{value}</p>
                  <p className="text-[11px] text-[#98a2b3]">{label as string}</p>
                </div>
              ))}
            </div>
            {canManage ? <p className="rounded-lg border border-[#d1fadf] bg-[#f6fef9] px-3 py-2 text-[12px] text-[#027a48]">邀请码：{detail.inviteCode}</p> : null}
            <table className="w-full">
              <thead className="bg-[#fafbfc]"><tr><Th>学生</Th><Th>学号</Th><Th>进度</Th></tr></thead>
              <tbody className="divide-y divide-[#f2f4f7]">
                {detail.students.map((student) => (
                  <tr key={student.id}>
                    <Td>
                      <p className="text-[12px] font-medium text-ink">{student.name}</p>
                      <p className="text-[11px] text-[#98a2b3]">{student.department}</p>
                    </Td>
                    <Td className="text-[12px]">{student.studentNo}</Td>
                    <Td>
                      <div className="w-[140px]"><Progress value={student.percent} label={`${student.completed}/${student.total}`} tone={student.percent >= 100 ? "green" : "blue"} /></div>
                    </Td>
                  </tr>
                ))}
                {!detail.students.length ? <tr><Td className="py-6 text-center text-[12px] text-muted">名单为空</Td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="新建班级"
        desc="班级归属课程；学生凭邀请码加入或由教师导入"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void create()}>创建</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="课程">
            <Select value={createForm.courseId} onChange={(event) => setCreateForm({ ...createForm, courseId: event.target.value })}>
              <option value="">请选择课程</option>
              {courses.filter((course) => course.status !== "archived").map((course) => (
                <option key={course.id} value={course.id}>{course.title}（{KIND_LABELS[course.kind]}）</option>
              ))}
            </Select>
          </Field>
          <Field label="班级名称"><Input value={createForm.name} onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })} placeholder="如 计科2302班" /></Field>
          <Field label="学期"><Input value={createForm.term} onChange={(event) => setCreateForm({ ...createForm, term: event.target.value })} /></Field>
        </div>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="导入学生"
        desc="教师手动加入名单；已在班级中的学生不会重复导入"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setImportOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void importStudent()}>加入</Button>
          </>
        }
      >
        <Field label="学生">
          <Select value={importId} onChange={(event) => setImportId(event.target.value)}>
            <option value="">请选择学生</option>
            {students.filter((student) => !detail?.students.some((row) => row.id === student.id)).map((student) => (
              <option key={student.id} value={student.id}>{student.name} · {student.studentNo} · {student.department}</option>
            ))}
          </Select>
        </Field>
      </Modal>
    </AppShell>
  );
}
