"use client";

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CirclePlay,
  Clock3,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  Loader2,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  NotebookPen,
  Play,
  Plus,
  Search,
  Sparkles,
  Users,
  Video,
  X
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4103";

type Role = "teacher" | "student";
type Lesson = { id: string; title: string; duration: number; videoUrl: string; description: string; completed?: boolean };
type Course = {
  id: string;
  title: string;
  code: string;
  description: string;
  teacher: string;
  school: string;
  term: string;
  students: number;
  color: string;
  progress?: number;
  coverTag: string;
  modules: Array<{ id: string; title: string; lessons: Lesson[] }>;
};
type Assignment = { id: string; courseId: string; title: string; dueAt: string; points: number; submissionCount: number; totalStudents: number; status: string; description: string };
type Submission = { id: string; assignmentId: string; student: string; fileName: string; submittedAt: string; score?: number; feedback?: string; status: string };
type Dashboard = {
  role: Role;
  user: { name: string; title: string };
  stats: { courses: number; students: number; pending: number; completion: number };
  courses: Course[];
  assignments: Assignment[];
  submissions: Submission[];
  activity: Array<{ title: string; meta: string; type: string }>;
};

export default function Page() {
  const [role, setRole] = useState<Role>("teacher");
  const [data, setData] = useState<Dashboard | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [gradeTarget, setGradeTarget] = useState<Submission | null>(null);
  const [submitTarget, setSubmitTarget] = useState<Assignment | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [embedded, setEmbedded] = useState(false);

  async function load(nextRole = role) {
    setLoading(true);
    const response = await fetch(`${API}/api/dashboard`, { headers: { "x-demo-role": nextRole } });
    if (!response.ok) throw new Error("无法读取课程数据");
    const dashboard = await response.json();
    setData(dashboard);
    const currentCourse = dashboard.courses.find((course: Course) => course.id === selectedCourseId) || dashboard.courses[0];
    setSelectedCourseId(currentCourse.id);
    const allLessons = currentCourse.modules.flatMap((module: Course["modules"][number]) => module.lessons);
    setSelectedLessonId((current) => allLessons.some((lesson: Lesson) => lesson.id === current) ? current : allLessons[0]?.id || "");
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => setNotice("后端未启动，请运行 npm run dev:course"));
    setEmbedded(new URLSearchParams(window.location.search).get("embedded") === "1");
  }, [role]);

  // 课程、章节与作业都从同一个 dashboard 快照派生，避免多块组件显示不同状态。
  const selectedCourse = data?.courses.find((course) => course.id === selectedCourseId) || data?.courses[0];
  const lessons = selectedCourse?.modules.flatMap((module) => module.lessons) || [];
  const selectedLesson = lessons.find((lesson) => lesson.id === selectedLessonId) || lessons[0];
  const courseAssignments = data?.assignments.filter((assignment) => assignment.courseId === selectedCourse?.id) || [];
  const selectedAssignmentIds = new Set(courseAssignments.map((assignment) => assignment.id));
  const courseSubmissions = data?.submissions.filter((submission) => selectedAssignmentIds.has(submission.assignmentId)) || [];

  function chooseCourse(course: Course) {
    setSelectedCourseId(course.id);
    setSelectedLessonId(course.modules[0]?.lessons[0]?.id || "");
    setSidebarOpen(false);
  }

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!submitTarget) return;
    const form = new FormData(event.currentTarget);
    // 首版仅传递文件名用于流程验收，后续可替换为 OSS 上传后的对象 URL。
    const response = await fetch(`${API}/api/assignments/${submitTarget.id}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-role": role },
      body: JSON.stringify({ fileName: form.get("fileName") })
    });
    if (!response.ok) return setNotice((await response.json()).error || "提交失败");
    setSubmitTarget(null);
    setNotice("作业已提交，等待教师批阅");
    await load();
  }

  async function gradeSubmission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!gradeTarget) return;
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${API}/api/submissions/${gradeTarget.id}/grade`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-demo-role": role },
      body: JSON.stringify({ score: Number(form.get("score")), feedback: form.get("feedback") })
    });
    if (!response.ok) return setNotice((await response.json()).error || "批阅失败");
    setGradeTarget(null);
    setNotice(`${gradeTarget.student} 的作业已批阅`);
    await load();
  }

  return (
    <main className="min-h-screen">
      <div className={`mx-auto flex min-h-screen max-w-[1760px] ${embedded ? "is-embedded" : ""}`}>
        <aside className={`module-sidebar fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-[#dfe5dc] bg-[#f9f7f1]/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-[86px] items-center gap-3 border-b border-[#e3e7df] px-5">
            <div className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#173f35] text-[#f4d58c] shadow-lg shadow-emerald-950/15"><Leaf size={21} /></div>
            <div><div className="text-[16px] font-semibold tracking-tight">青禾课堂</div><div className="text-[8px] tracking-[0.2em] text-[#8a978f]">QINGHE LEARNING</div></div>
            <button onClick={() => setSidebarOpen(false)} className="ml-auto text-[#738078] lg:hidden"><X size={18} /></button>
          </div>
          <nav className="px-3 py-5">
            <Nav icon={<LayoutDashboard size={18} />} label="学习概览" />
            <Nav icon={<BookOpen size={18} />} label="我的课程" active />
            <Nav icon={<NotebookPen size={18} />} label="作业与任务" />
            <Nav icon={<MessageSquareText size={18} />} label="讨论与答疑" />
            <Nav icon={<FileCheck2 size={18} />} label="成绩与反馈" />
          </nav>
          <div className="mx-3 mt-2">
            <div className="mb-3 flex items-center justify-between px-2"><span className="text-[9px] font-semibold tracking-[0.12em] text-[#87938c]">进行中的课程</span><span className="text-[9px] text-[#9aa59f]">{data?.courses.length || 0}</span></div>
            <div className="space-y-2">
              {data?.courses.map((course, index) => (
                <button key={course.id} onClick={() => chooseCourse(course)} className={`w-full rounded-xl border p-3 text-left transition ${selectedCourse?.id === course.id ? "border-[#b8d1c6] bg-white shadow-sm" : "border-transparent hover:bg-white/65"}`}>
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#2c765f]" style={{ backgroundColor: course.color }}>{index === 0 ? <Sparkles size={15} /> : index === 1 ? <BookOpenCheck size={15} /> : <Video size={15} />}</span>
                    <div className="min-w-0"><div className="truncate text-[10px] font-semibold text-[#30453e]">{course.title}</div><div className="mt-1 text-[8px] text-[#8c9892]">{course.code} · {course.progress || 0}%</div></div>
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1" />
          <div className="p-4">
            <div className="rounded-2xl border border-[#dce7df] bg-[#eef5ef] p-4">
              <div className="flex items-center gap-2 text-[10px] font-semibold text-[#2d6c57]"><CalendarDays size={14} />本周学习提醒</div>
              <p className="mt-2 text-[9px] leading-5 text-[#6f8178]">还有 2 项作业待完成，下一项将在 12 月 18 日截止。</p>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-[#e1e6de] px-5 py-4">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#dbe8e0] text-[#2e735d]"><GraduationCap size={17} /></div>
            <div className="min-w-0 flex-1"><div className="truncate text-[11px] font-semibold text-[#30443d]">{data?.user.name || "正在连接"}</div><div className="text-[8px] text-[#89958f]">{data?.user.title}</div></div>
            <ChevronDown size={13} className="text-[#89958f]" />
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="module-header flex h-[86px] items-center justify-between border-b border-[#dfe5dd] bg-[#fbfaf6]/80 px-4 backdrop-blur-xl md:px-7">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarOpen(true)} className="grid h-9 w-9 place-items-center rounded-xl border border-[#dfe5dd] bg-white/70 text-[#617269] lg:hidden"><Menu size={18} /></button>
              <div><div className="text-[8px] font-semibold tracking-[0.16em] text-[#7c9488]">COURSE WORKSPACE</div><h1 className="mt-1 text-lg font-semibold tracking-tight text-[#283e36]">我的课程</h1></div>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-xl border border-[#dfe5dd] bg-white/75 px-3 py-2 sm:flex"><span className="text-[8px] text-[#8b9791]">体验身份</span><select value={role} onChange={(event) => setRole(event.target.value as Role)} className="bg-transparent text-[10px] font-medium text-[#3a5047] outline-none"><option value="teacher">授课教师</option><option value="student">学生</option></select></div>
              <button className="grid h-9 w-9 place-items-center rounded-xl border border-[#dfe5dd] bg-white/75 text-[#6d7b74]"><Bell size={16} /></button>
              <button className="flex items-center gap-2 rounded-xl bg-[#1f5a49] px-3.5 py-2.5 text-[10px] font-semibold text-white shadow-lg shadow-emerald-900/10"><Plus size={14} />新建课程</button>
            </div>
          </header>

          <div className="module-content paper-grid min-h-[calc(100vh-86px)] p-4 md:p-7">
            <div className="mx-auto max-w-[1460px]">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div><p className="text-[11px] text-[#687a71]">早上好，{data?.user.name}</p><h2 className="mt-1 text-2xl font-semibold tracking-[-0.035em] text-[#243b32]">今天也一起，把知识变成方法。</h2></div>
                <div className="flex items-center gap-2 rounded-xl border border-[#dfe6de] bg-white/65 px-3 py-2 text-[9px] text-[#75837b]"><CalendarDays size={14} />2026 年 12 月 12 日 · 秋季第 14 周</div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric icon={<BookOpen size={17} />} label="在学课程" value={data?.stats.courses ?? "—"} suffix="门" note="本学期" />
                <Metric icon={<Clock3 size={17} />} label="平均完成度" value={data?.stats.completion ?? "—"} suffix="%" note="持续进步" />
                <Metric icon={<Users size={17} />} label={role === "teacher" ? "课程学生" : "共同学习"} value={data?.stats.students ?? "—"} suffix="人" note="三个课堂" />
                <Metric icon={<FileCheck2 size={17} />} label="待批阅 / 待完成" value={role === "teacher" ? data?.stats.pending ?? "—" : 2} suffix="项" note="及时处理" />
              </div>

              <div className="mt-5 grid gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-5">
                  {selectedCourse && (
                    <section className="overflow-hidden rounded-3xl border border-[#dfe5dd] bg-white/72 shadow-[0_18px_45px_rgba(49,76,62,.07)]">
                      <div className="grid lg:grid-cols-[270px_minmax(0,1fr)]">
                        <div className="p-6 text-[#25473b]" style={{ backgroundColor: selectedCourse.color }}>
                          <div className="flex items-center justify-between"><span className="rounded-full border border-[#315f50]/15 bg-white/35 px-2.5 py-1 text-[8px] font-semibold">{selectedCourse.coverTag}</span><MoreHorizontal size={17} className="opacity-40" /></div>
                          <div className="mt-8 grid h-14 w-14 place-items-center rounded-[20px] bg-white/55 text-[#2b765e] shadow-sm"><BookOpenCheck size={26} /></div>
                          <h3 className="mt-4 text-xl font-semibold tracking-[-0.03em]">{selectedCourse.title}</h3>
                          <p className="mt-2 text-[9px] leading-5 opacity-65">{selectedCourse.description}</p>
                          <div className="mt-6 flex items-center gap-3 text-[8px] opacity-60"><span>{selectedCourse.code}</span><span>·</span><span>{selectedCourse.students} 名学生</span></div>
                        </div>
                        <div className="p-5 md:p-6">
                          <div className="flex items-center justify-between"><div><div className="text-[8px] tracking-[0.14em] text-[#8a9890]">CURRENT LESSON</div><h3 className="mt-1 text-base font-semibold text-[#2c4139]">{selectedLesson?.title || "暂无章节"}</h3></div><span className="rounded-lg bg-[#edf4ef] px-2.5 py-1 text-[8px] text-[#5f7b6e]">{selectedLesson?.duration || 0} 分钟</span></div>
                          <div className="relative mt-4 overflow-hidden rounded-2xl bg-[#1f332c]">
                            {/* 视频组件只消费后端返回的 URL，不在前端保存视频二进制。 */}
                            {selectedLesson ? (
                              <video key={selectedLesson.id} controls preload="metadata" poster="" className="aspect-video w-full bg-[#15231f]" src={selectedLesson.videoUrl}>
                                当前浏览器不支持视频播放。
                              </video>
                            ) : <div className="grid aspect-video place-items-center text-white/40"><CirclePlay size={36} /></div>}
                          </div>
                          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-xl text-[10px] leading-5 text-[#74827a]">{selectedLesson?.description}</p><button className="flex shrink-0 items-center gap-2 rounded-xl border border-[#dce4dc] bg-white px-3 py-2 text-[9px] font-medium text-[#4c6559]"><CheckCircle2 size={14} className="text-[#3e8b70]" />标记为已完成</button></div>
                        </div>
                      </div>
                    </section>
                  )}

                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.72fr)]">
                    <section className="rounded-2xl border border-[#dfe5dd] bg-white/70 p-5">
                      <div className="flex items-center justify-between"><div><p className="text-[8px] tracking-[0.14em] text-[#8a968f]">COURSE OUTLINE</p><h3 className="mt-1 text-base font-semibold text-[#2b4138]">课程目录</h3></div><span className="text-[9px] text-[#87948d]">{lessons.filter((lesson) => lesson.completed).length}/{lessons.length} 完成</span></div>
                      <div className="mt-4 space-y-4">
                        {selectedCourse?.modules.map((module) => <div key={module.id}><div className="mb-2 text-[9px] font-semibold tracking-wide text-[#63766d]">{module.title}</div><div className="space-y-1.5">{module.lessons.map((lesson, index) => (
                          <button key={lesson.id} onClick={() => setSelectedLessonId(lesson.id)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${selectedLesson?.id === lesson.id ? "border-[#bdd4c7] bg-[#f2f8f4]" : "border-transparent hover:bg-[#f7f9f6]"}`}>
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${lesson.completed ? "bg-[#dff1e8] text-[#35856a]" : "bg-[#f0f2ee] text-[#87938c]"}`}>{lesson.completed ? <Check size={14} /> : <Play size={13} />}</span>
                            <div className="min-w-0 flex-1"><div className="truncate text-[10px] font-medium text-[#41564c]">{lesson.title}</div><div className="mt-1 flex items-center gap-2 text-[8px] text-[#92a099]"><span>{String(index + 1).padStart(2, "0")}</span><span>·</span><span>{lesson.duration} 分钟</span></div></div>
                            <ArrowRight size={13} className="text-[#a1ada7]" />
                          </button>
                        ))}</div></div>)}
                      </div>
                    </section>

                    <section className="rounded-2xl border border-[#dfe5dd] bg-white/70 p-5">
                      <div className="flex items-center justify-between"><div><p className="text-[8px] tracking-[0.14em] text-[#8a968f]">ASSIGNMENTS</p><h3 className="mt-1 text-base font-semibold text-[#2b4138]">作业与任务</h3></div><span className="rounded-full bg-[#fff4db] px-2 py-1 text-[8px] text-[#a26e10]">{courseAssignments.length} 项</span></div>
                      <div className="mt-4 space-y-2.5">
                        {courseAssignments.map((assignment) => (
                          <div key={assignment.id} className="rounded-xl border border-[#e3e8df] bg-[#fbfcf9] p-3.5">
                            <div className="flex items-start justify-between gap-2"><div><div className="text-[10px] font-semibold text-[#40564c]">{assignment.title}</div><div className="mt-1 text-[8px] text-[#8d9992]">{assignment.dueAt} 截止</div></div><span className={`rounded-full px-2 py-1 text-[7px] ${assignment.status === "待批阅" ? "bg-[#fff1d7] text-[#a16b0e]" : "bg-[#e9f3ed] text-[#467b67]"}`}>{assignment.status}</span></div>
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e9ede7]"><div className="h-full rounded-full bg-[#4b9479]" style={{ width: `${assignment.submissionCount / assignment.totalStudents * 100}%` }} /></div>
                            <div className="mt-2 flex items-center justify-between text-[8px] text-[#8d9992]"><span>{assignment.submissionCount}/{assignment.totalStudents} 已提交</span><button onClick={() => role === "student" ? setSubmitTarget(assignment) : setNotice("请在下方提交列表中批阅")} className="font-medium text-[#3d7f68]">{role === "student" ? "提交作业" : "查看提交"} →</button></div>
                          </div>
                        ))}
                        {!courseAssignments.length && <div className="rounded-xl border border-dashed border-[#d5dfd7] p-6 text-center text-[9px] text-[#8b9891]">本课程暂时没有作业</div>}
                      </div>
                    </section>
                  </div>

                  {role === "teacher" && (
                    <section className="overflow-hidden rounded-2xl border border-[#dfe5dd] bg-white/70">
                      <div className="flex items-center justify-between border-b border-[#e7ebe4] p-4"><div><p className="text-[8px] tracking-[0.14em] text-[#8a968f]">SUBMISSIONS</p><h3 className="mt-1 text-sm font-semibold text-[#2b4138]">待批阅作业</h3></div><button className="text-[9px] text-[#397d66]">查看全部 →</button></div>
                      <div className="divide-y divide-[#edf0eb]">
                        {courseSubmissions.map((submission) => (
                          <div key={submission.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#eef3ed] text-[#5c776a]"><FileText size={16} /></div>
                            <div className="min-w-0 flex-1"><div className="text-[10px] font-medium text-[#40564c]">{submission.student} · {submission.fileName}</div><div className="mt-1 text-[8px] text-[#929e97]">{submission.submittedAt} 提交 · {submission.status}</div></div>
                            {submission.status === "待批阅" ? <button onClick={() => setGradeTarget(submission)} className="rounded-lg bg-[#eaf4ef] px-3 py-2 text-[8px] font-semibold text-[#397c65]">开始批阅</button> : <div className="rounded-lg bg-[#f3f5f1] px-3 py-2 text-[8px] text-[#77847d]">得分 {submission.score}</div>}
                          </div>
                        ))}
                        {!courseSubmissions.length && <div className="p-8 text-center text-[9px] text-[#8c9992]">暂无提交</div>}
                      </div>
                    </section>
                  )}
                </div>

                <aside className="space-y-4">
                  <div className="rounded-2xl border border-[#dfe5dd] bg-[#173f35] p-5 text-white shadow-[0_18px_45px_rgba(27,66,54,.18)]">
                    <div className="flex items-center justify-between"><div><div className="text-[8px] tracking-[0.15em] text-[#bfd8cd]">LEARNING RHYTHM</div><h3 className="mt-1 text-sm font-semibold">本周学习节奏</h3></div><div className="text-xl font-semibold text-[#f4d58c]">{selectedCourse?.progress || 0}%</div></div>
                    <div className="mt-5 flex h-24 items-end gap-2">{[42, 68, 54, 86, 72, 92, 46].map((height, index) => <div key={index} className="flex-1"><div className="rounded-t-md bg-gradient-to-t from-[#2a6655] to-[#e0bd6f]" style={{ height }} /><div className="mt-2 text-center text-[7px] text-white/35">{["一", "二", "三", "四", "五", "六", "日"][index]}</div></div>)}</div>
                    <p className="mt-4 text-[9px] leading-5 text-white/45">本周已完成 3 个章节，保持当前节奏即可按期完成课程。</p>
                  </div>
                  <div className="rounded-2xl border border-[#dfe5dd] bg-white/70 p-5">
                    <div className="flex items-center gap-2 text-[10px] font-semibold text-[#3d574c]"><Sparkles size={14} className="text-[#448970]" />课程动态</div>
                    <div className="mt-4 space-y-3.5">
                      {data?.activity.map((item) => <div key={item.title} className="flex gap-3"><span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${item.type === "assignment" ? "bg-[#e5ae45]" : item.type === "submission" ? "bg-[#4a9478]" : "bg-[#6b88c9]"}`} /><div><div className="text-[9px] leading-4 text-[#52665c]">{item.title}</div><div className="mt-1 text-[8px] text-[#98a49d]">{item.meta}</div></div></div>)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#e4dfce] bg-[#fff8e9] p-5">
                    <div className="flex items-center gap-2 text-[10px] font-semibold text-[#7d5d22]"><CalendarDays size={14} />下次截止</div>
                    <div className="mt-3 text-lg font-semibold text-[#5f481f]">提示词实验报告</div>
                    <div className="mt-1 text-[9px] text-[#917b55]">12 月 18 日 23:59 · 还剩 6 天</div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </section>
      </div>

      {gradeTarget && (
        <Modal title={`批阅 · ${gradeTarget.student}`} subtitle={gradeTarget.fileName} onClose={() => setGradeTarget(null)}>
          <form onSubmit={gradeSubmission}>
            <label className="block"><span className="text-[9px] font-medium text-[#66776d]">得分（0-100）</span><input name="score" type="number" min="0" max="100" required defaultValue={90} className="mt-2 h-11 w-full rounded-xl border border-[#dfe5dd] bg-[#fafbf8] px-3 text-sm outline-none focus:border-[#83b49f]" /></label>
            <label className="mt-4 block"><span className="text-[9px] font-medium text-[#66776d]">评语与建议</span><textarea name="feedback" rows={4} className="mt-2 w-full resize-none rounded-xl border border-[#dfe5dd] bg-[#fafbf8] p-3 text-xs outline-none focus:border-[#83b49f]" placeholder="记录完成的亮点与改进建议…" /></label>
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setGradeTarget(null)} className="rounded-xl border border-[#dfe5dd] px-4 py-2.5 text-[10px] text-[#718078]">取消</button><button className="rounded-xl bg-[#1f5a49] px-5 py-2.5 text-[10px] font-semibold text-white">保存批阅</button></div>
          </form>
        </Modal>
      )}
      {submitTarget && (
        <Modal title="提交作业" subtitle={submitTarget.title} onClose={() => setSubmitTarget(null)}>
          <form onSubmit={submitAssignment}>
            <label className="block"><span className="text-[9px] font-medium text-[#66776d]">文件名</span><input name="fileName" required defaultValue="提示词实验报告_赵清禾.pdf" className="mt-2 h-11 w-full rounded-xl border border-[#dfe5dd] bg-[#fafbf8] px-3 text-xs outline-none focus:border-[#83b49f]" /></label>
            <div className="mt-4 rounded-xl border border-dashed border-[#cbd9d0] bg-[#f7faf7] p-6 text-center"><FileText size={22} className="mx-auto text-[#5d8d79]" /><div className="mt-2 text-[10px] text-[#5e7268]">文件将提交至课程作业</div><div className="mt-1 text-[8px] text-[#9aa59e]">此原型使用文件名演示提交，不实际上传二进制。</div></div>
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setSubmitTarget(null)} className="rounded-xl border border-[#dfe5dd] px-4 py-2.5 text-[10px] text-[#718078]">取消</button><button className="rounded-xl bg-[#1f5a49] px-5 py-2.5 text-[10px] font-semibold text-white">确认提交</button></div>
          </form>
        </Modal>
      )}
      {notice && <button onClick={() => setNotice("")} className="fixed bottom-5 right-5 z-[70] flex max-w-sm items-center gap-2 rounded-2xl bg-[#173f35] px-4 py-3 text-left text-[10px] text-white shadow-2xl"><Check size={14} className="text-[#f4d58c]" />{notice}</button>}
    </main>
  );
}

function Nav({ icon, label, active = false }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return <button className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[10px] ${active ? "bg-[#e7f0e9] font-semibold text-[#255c49]" : "text-[#75827b] hover:bg-white/60"}`}>{icon}{label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#3e876d]" />}</button>;
}

function Metric({ icon, label, value, suffix, note }: { icon: React.ReactNode; label: string; value: number | string; suffix: string; note: string }) {
  return <div className="rounded-2xl border border-[#dfe5dd] bg-white/70 p-4"><div className="flex items-center justify-between"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#eaf2ec] text-[#47866f]">{icon}</span><span className="text-[8px] text-[#9aa59f]">{note}</span></div><div className="mt-4 text-[25px] font-semibold tracking-[-0.04em] text-[#2a4138]">{value}<span className="ml-1 text-[9px] font-normal text-[#8e9a93]">{suffix}</span></div><div className="mt-1 text-[8px] text-[#8b9791]">{label}</div></div>;
}

function Modal({ title, subtitle, children, onClose }: { title: string; subtitle: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-[#16261f]/35 p-4 backdrop-blur-sm"><div className="w-full max-w-[480px] rounded-3xl border border-white/70 bg-[#fffdf8] p-6 shadow-2xl"><div className="mb-5 flex items-start justify-between"><div><div className="text-[8px] tracking-[0.15em] text-[#89968f]">COURSE TASK</div><h3 className="mt-1 text-lg font-semibold text-[#2d443a]">{title}</h3><p className="mt-1 text-[9px] text-[#8b9891]">{subtitle}</p></div><button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg bg-[#f0f2ed] text-[#75827b]"><X size={15} /></button></div>{children}</div></div>;
}

