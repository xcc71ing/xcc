"use client";

import { ArrowLeft, BookOpen, CheckCircle2, Clock, Download, FileText, PlayCircle, Plus, Send, Upload, Users, Video } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime, fmtDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { AppShell } from "@/components/shell";
import {
  Badge,
  Button,
  Card,
  Drawer,
  Empty,
  Field,
  Input,
  Modal,
  Progress,
  Select,
  Td,
  Th,
  Textarea,
  useToast,
  type Tone
} from "@/components/ui";
import { COURSE_STATUS_LABELS, KIND_LABELS, type Assignment, type CourseDetail, type Lesson } from "@/lib/types";

const kindTone: Record<string, Tone> = { general: "cyan", vocational: "green", undergraduate: "violet" };
const statusTone: Record<string, Tone> = { draft: "slate", published: "green", archived: "amber" };

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, token } = useSession();
  const { push } = useToast();
  const [data, setData] = useState<CourseDetail | null>(null);
  const [player, setPlayer] = useState<Lesson | null>(null);
  const [chapterOpen, setChapterOpen] = useState(false);
  const [lessonOpen, setLessonOpen] = useState<{ chapterId: string; title: string } | null>(null);
  const [submitAssignment, setSubmitAssignment] = useState<Assignment | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinForm, setJoinForm] = useState({ classId: "", code: "" });
  const [form, setForm] = useState({ title: "", summary: "" });
  const [lessonForm, setLessonForm] = useState({ title: "", kind: "video", source: "oss", videoUrl: "", duration: "1200", summary: "", fileName: "", sizeMb: "120" });
  const [work, setWork] = useState({ fileName: "", fileUrl: "", note: "" });
  const [saving, setSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const load = async () => {
    if (!token || !params?.id) return;
    try {
      const detail = await api<CourseDetail>(`/api/courses/${params.id}`, { token });
      setData(detail);
    } catch (err) {
      push("rose", "读取课程失败", err instanceof ApiError ? err.message : "");
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, params?.id]);

  const course = data?.course;
  const canManage = Boolean(data?.canManage);

  const recordProgress = async (lesson: Lesson, seconds: number, completed = false) => {
    if (!token || !data || user?.role !== "student") return;
    try {
      await api("/api/progress", { method: "POST", token, body: { lessonId: lesson.id, seconds, completed } });
      await load();
    } catch (err) {
      push("rose", "进度记录失败", err instanceof ApiError ? err.message : "");
    }
  };

  const changeStatus = async (next: "published" | "archived" | "draft") => {
    if (!token || !course) return;
    try {
      await api(`/api/courses/${course.id}`, { method: "PATCH", token, body: { status: next } });
      push("green", "课程状态已更新", COURSE_STATUS_LABELS[next]);
      await load();
    } catch (err) {
      push("rose", "更新失败", err instanceof ApiError ? err.message : "");
    }
  };

  const addChapter = async () => {
    if (!token || !course) return;
    setSaving(true);
    try {
      await api(`/api/courses/${course.id}/chapters`, { method: "POST", token, body: form });
      push("green", "章节已新增");
      setChapterOpen(false);
      setForm({ title: "", summary: "" });
      await load();
    } catch (err) {
      push("rose", "新增失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const addLesson = async () => {
    if (!token || !lessonOpen) return;
    setSaving(true);
    try {
      await api(`/api/chapters/${lessonOpen.chapterId}/lessons`, {
        method: "POST",
        token,
        body: {
          title: lessonForm.title,
          kind: lessonForm.kind,
          source: lessonForm.source,
          videoUrl: lessonForm.videoUrl,
          duration: Number(lessonForm.duration),
          summary: lessonForm.summary,
          fileName: lessonForm.fileName,
          sizeMb: Number(lessonForm.sizeMb)
        }
      });
      push("green", "资源已加入章节");
      setLessonOpen(null);
      setLessonForm({ ...lessonForm, title: "", videoUrl: "", summary: "", fileName: "" });
      await load();
    } catch (err) {
      push("rose", "新增失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const doSubmitWork = async () => {
    if (!token || !submitAssignment) return;
    if (!work.fileName.trim()) {
      push("amber", "请填写文件名");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/assignments/${submitAssignment.id}/submit`, {
        method: "POST",
        token,
        body: work
      });
      push("green", "作业已提交", "截止前可重新提交覆盖；批阅后不能再改。");
      setSubmitAssignment(null);
      setWork({ fileName: "", fileUrl: "", note: "" });
      await load();
    } catch (err) {
      push("rose", "提交失败", err instanceof ApiError ? err.message : "");
    } finally {
      setSaving(false);
    }
  };

  const joinClass = async () => {
    if (!token || !joinForm.classId) {
      push("amber", "请选择班级");
      return;
    }
    try {
      await api(`/api/classes/${joinForm.classId}/enroll`, { method: "POST", token, body: { inviteCode: joinForm.code } });
      push("green", "已加入班级", "现在可以记录学习进度并提交作业。");
      setJoinOpen(false);
      await load();
    } catch (err) {
      push("rose", "加入失败", err instanceof ApiError ? err.message : "");
    }
  };

  if (!course) {
    return (
      <AppShell title="课程详情">
        <Card><Empty title="正在读取课程…" desc="若长时间无响应，请确认课程服务是否运行。" icon={BookOpen} /></Card>
      </AppShell>
    );
  }

  const mySubmission = (assignmentId: string) => data?.mySubmissions.find((item) => item.assignmentId === assignmentId) ?? null;

  return (
    <AppShell
      title={course.title}
      subtitle={`${course.code} · ${KIND_LABELS[course.kind]} · ${course.teacherName} ${course.teacherTitle}`}
      actions={
        <>
          <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => router.push("/courses")}>返回课程</Button>
          {canManage ? (
            <>
              {course.status === "draft" ? <Button size="sm" variant="primary" onClick={() => void changeStatus("published")}>发布课程</Button> : null}
              {course.status === "published" ? <Button size="sm" variant="secondary" onClick={() => void changeStatus("archived")}>归档</Button> : null}
              {course.status === "archived" ? <Button size="sm" variant="secondary" onClick={() => void changeStatus("published")}>重新发布</Button> : null}
            </>
          ) : null}
          {user?.role === "student" && !data?.enrolled ? (
            <Button size="sm" variant="primary" onClick={() => setJoinOpen(true)}>加入班级</Button>
          ) : null}
        </>
      }
    >
      <div className={`card-shadow relative overflow-hidden rounded-xl border border-line bg-white`}>
        <div className={`h-1.5 w-full bg-gradient-to-r ${course.coverTone}`} />
        <div className="grid gap-5 px-5 py-5 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={kindTone[course.kind]}>{KIND_LABELS[course.kind]}</Badge>
              <Badge tone={statusTone[course.status]} dot>{COURSE_STATUS_LABELS[course.status]}</Badge>
              <Badge tone="slate">{course.credit} 学分 · {course.hours} 学时</Badge>
            </div>
            <p className="mt-2.5 text-[13px] leading-6 text-[#475467]">{course.description || "暂无课程简介"}</p>
            {course.objectives.length ? (
              <div className="mt-3">
                <p className="text-[12px] font-medium text-[#667085]">学习目标</p>
                <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                  {course.objectives.map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-[12px] text-[#475467]"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-[#0f766e]" />{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <div className="space-y-2">
            {data?.myProgress ? (
              <div className="rounded-lg border border-[#d1fadf] bg-[#f6fef9] px-3.5 py-3">
                <Progress value={data.myProgress.percent} label={`我的进度 ${data.myProgress.completed}/${data.myProgress.total}`} tone={data.myProgress.percent >= 80 ? "green" : "blue"} />
                <p className="mt-1.5 text-[11px] text-[#667085]">{data.myClasses.map((klass) => klass.name).join(" / ") || "尚未加入班级"}</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[["章节", data?.stats.chapters], ["课时", data?.stats.lessons], ["学生", data?.stats.students]].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] py-2">
                    <p className="text-[16px] font-semibold text-ink">{value ?? 0}</p>
                    <p className="text-[11px] text-[#98a2b3]">{label as string}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3.5 py-2.5 text-[11px] text-[#667085]">
              视频播放地址：仅保存 URL，支持校内 NAS 或 OSS + CDN；私有资源请使用带时效签名地址。
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card
          title="章节与课件"
          desc="视频、讲义与实训手册按章节组织；学生可按顺序学习"
          action={canManage ? <Button size="sm" variant="subtle" icon={Plus} onClick={() => setChapterOpen(true)}>新增章节</Button> : null}
          flush
        >
          {course.chapters.length ? (
            <div className="divide-y divide-[#f0f2f7]">
              {course.chapters.map((chapter) => (
                <div key={chapter.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">{chapter.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#98a2b3]">{chapter.summary}</p>
                    </div>
                    {canManage ? (
                      <Button size="sm" variant="ghost" icon={Plus} onClick={() => { setLessonOpen({ chapterId: chapter.id, title: chapter.title }); setLessonForm({ ...lessonForm, title: "" }); }}>资源</Button>
                    ) : null}
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {chapter.lessons.map((lesson) => {
                      const done = data?.progressRecords.some((record) => record.lessonId === lesson.id && record.completed);
                      return (
                        <li key={lesson.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-[12px] text-ink">
                              {lesson.kind === "video" ? <Video className="h-3.5 w-3.5 text-[#0f766e]" /> : <FileText className="h-3.5 w-3.5 text-[#667085]" />}
                              {lesson.title}
                              {done ? <Badge tone="green">已完成</Badge> : null}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                              {lesson.kind === "video" ? `${Math.round(lesson.duration / 60)} 分钟` : `${lesson.sizeMb}MB · ${lesson.fileName}`}
                              {" · "}
                              {lesson.source === "oss" ? "OSS/CDN" : lesson.source === "nas" ? "校内 NAS" : "本地"}
                              {lesson.summary ? ` · ${lesson.summary}` : ""}
                            </p>
                          </div>
                          {lesson.kind === "video" ? (
                            <Button size="sm" variant="subtle" icon={PlayCircle} onClick={() => setPlayer(lesson)}>播放</Button>
                          ) : (
                            <a href={lesson.videoUrl || "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-[#0f766e]">
                              <Download className="h-3.5 w-3.5" />下载
                            </a>
                          )}
                        </li>
                      );
                    })}
                    {!chapter.lessons.length ? <p className="text-[12px] text-[#98a2b3]">本章暂无资源</p> : null}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="课程尚无章节" desc={canManage ? "新增章节后，加入视频或讲义。" : "教师正在建设中。"} icon={BookOpen} />
          )}
        </Card>

        <div className="space-y-4">
          <Card title="作业" desc={user?.role === "student" ? "截止前可覆盖提交，批阅后可查看评语" : "查看提交与批阅状态"} flush>
            {course.assignments.length ? (
              <ul className="divide-y divide-[#f2f4f7]">
                {course.assignments.map((assignment) => {
                  const submission = mySubmission(assignment.id);
                  return (
                    <li key={assignment.id} className="px-5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-ink">{assignment.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#98a2b3]">
                            <Clock className="mr-1 inline h-3 w-3" />截止 {fmtDateTime(assignment.dueAt)} · 满分 {assignment.maxScore}
                          </p>
                        </div>
                        <Badge tone={assignment.kind === "code" ? "violet" : "blue"}>{assignment.kind === "code" ? "代码" : "报告"}</Badge>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-5 text-[#667085]">{assignment.description}</p>
                      {user?.role === "student" ? (
                        submission ? (
                          <div className="mt-2 rounded-lg border border-[#f0f2f7] bg-[#fbfcfe] px-3 py-2">
                            <p className="flex items-center justify-between text-[11px] text-[#667085]">
                              <span className="truncate">{submission.fileName}</span>
                              {submission.status === "graded" ? <Badge tone="green">{submission.score} 分</Badge> : <Badge tone="amber">待批阅</Badge>}
                            </p>
                            {submission.comment ? <p className="mt-1 text-[11px] text-[#475467]">评语：{submission.comment}</p> : null}
                            {submission.status !== "graded" ? (
                              <Button size="sm" variant="ghost" className="mt-1 !h-7 !px-2" onClick={() => { setSubmitAssignment(assignment); setWork({ fileName: submission.fileName, fileUrl: submission.fileUrl, note: submission.note }); }}>重新提交</Button>
                            ) : null}
                          </div>
                        ) : (
                          <Button size="sm" variant="subtle" icon={Upload} className="mt-2" disabled={!data?.enrolled} onClick={() => { setSubmitAssignment(assignment); setWork({ fileName: "", fileUrl: "", note: "" }); }}>
                            提交作业
                          </Button>
                        )
                      ) : (
                        <p className="mt-1.5 text-[11px] text-[#98a2b3]">
                          {data?.reviewQueue.filter((item) => item.assignmentId === assignment.id).length ?? 0} 份待批阅 ·{" "}
                          <Link href={`/assignments?courseId=${course.id}`} className="text-[#0f766e]">去批阅</Link>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty title="暂无作业" desc={canManage ? "在课程建设中配置作业。" : "教师尚未布置作业。"} icon={FileText} />
            )}
          </Card>

          {data?.distributions.length ? (
            <Card title="资料分发记录" desc="只证明已送达，不声称已读" flush>
              <ul className="divide-y divide-[#f2f4f7]">
                {data.distributions.slice(0, 4).map((item) => (
                  <li key={item.id} className="px-5 py-2.5">
                    <p className="text-[12px] text-ink">{item.lessonTitle}</p>
                    <p className="mt-0.5 text-[11px] text-[#98a2b3]">{item.targetType === "class" ? item.className : item.studentNames.join("、")} · {fmtDateTime(item.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>

      {canManage ? (
        <Card className="mt-4" title="班级名单与进度" desc="教师可查看每名学生的完成节数与作业情况" flush>
          {data?.roster.length ? (
            <table className="w-full">
              <thead className="bg-[#fafbfc]"><tr><Th>学生</Th><Th>学号</Th><Th>班级</Th><Th>进度</Th></tr></thead>
              <tbody className="divide-y divide-[#f2f4f7]">
                {data.roster.map((student) => (
                  <tr key={student.id} className="hover:bg-[#fbfcfe]">
                    <Td className="text-[12px] font-medium">{student.name}</Td>
                    <Td className="text-[12px]">{student.studentNo}</Td>
                    <Td className="text-[12px]">{student.className}</Td>
                    <Td>
                      <div className="w-[160px]">
                        <Progress value={student.percent} label={`${student.completed}/${student.total}`} tone={student.percent >= 100 ? "green" : "blue"} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="尚无学生" desc="在班级页导入名单，或让学生凭邀请码加入。" icon={Users} />
          )}
        </Card>
      ) : null}

      {/* 视频播放 */}
      <Modal
        open={Boolean(player)}
        onClose={() => {
          if (player && videoRef.current && user?.role === "student") void recordProgress(player, Math.round(videoRef.current.currentTime), videoRef.current.ended);
          setPlayer(null);
        }}
        title={player?.title ?? ""}
        desc={player ? `${player.source === "oss" ? "OSS/CDN" : player.source === "nas" ? "校内 NAS" : "本地"} · ${Math.round(player.duration / 60)} 分钟` : undefined}
        width="max-w-[760px]"
      >
        {player ? (
          <div className="space-y-3">
            <video ref={videoRef} src={player.videoUrl} controls className="w-full rounded-lg bg-black" style={{ maxHeight: 380 }} />
            <p className="text-[12px] leading-5 text-[#475467]">{player.summary}</p>
            {user?.role === "student" ? (
              data?.enrolled ? (
                <Button size="sm" variant="subtle" icon={CheckCircle2} onClick={() => void recordProgress(player, player.duration, true)}>标记本节完成</Button>
              ) : (
                <p className="text-[12px] text-[#b54708]">尚未加入本课程班级，播放不会记录进度。</p>
              )
            ) : null}
          </div>
        ) : null}
      </Modal>

      {/* 新增章节 */}
      <Modal
        open={chapterOpen}
        onClose={() => setChapterOpen(false)}
        title="新增章节"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setChapterOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void addChapter()}>保存</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="章节标题"><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="如 第三章 模型评估与部署" /></Field>
          <Field label="章节说明"><Textarea value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} /></Field>
        </div>
      </Modal>

      {/* 新增资源 */}
      <Modal
        open={Boolean(lessonOpen)}
        onClose={() => setLessonOpen(null)}
        title={`新增资源 · ${lessonOpen?.title ?? ""}`}
        desc="视频只保存播放 URL；讲义保存文件地址与大小"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setLessonOpen(null)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void addLesson()}>保存</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="资源标题" className="sm:col-span-2"><Input value={lessonForm.title} onChange={(event) => setLessonForm({ ...lessonForm, title: event.target.value })} /></Field>
          <Field label="类型">
            <Select value={lessonForm.kind} onChange={(event) => setLessonForm({ ...lessonForm, kind: event.target.value })}>
              <option value="video">视频</option>
              <option value="doc">讲义 / 文档</option>
              <option value="link">外部链接</option>
            </Select>
          </Field>
          <Field label="存放位置">
            <Select value={lessonForm.source} onChange={(event) => setLessonForm({ ...lessonForm, source: event.target.value })}>
              <option value="oss">OSS + CDN</option>
              <option value="nas">校内 NAS</option>
              <option value="local">本地服务器</option>
            </Select>
          </Field>
          <Field label={lessonForm.kind === "video" ? "播放 URL（必填）" : "文件地址"} className="sm:col-span-2">
            <Input value={lessonForm.videoUrl} onChange={(event) => setLessonForm({ ...lessonForm, videoUrl: event.target.value })} placeholder="https://cdn.example.com/lesson.mp4 或 nas://..." />
          </Field>
          <Field label="时长（秒）"><Input type="number" value={lessonForm.duration} onChange={(event) => setLessonForm({ ...lessonForm, duration: event.target.value })} /></Field>
          <Field label="文件名"><Input value={lessonForm.fileName} onChange={(event) => setLessonForm({ ...lessonForm, fileName: event.target.value })} placeholder="第一章讲义.pdf" /></Field>
          <Field label="大小（MB）"><Input type="number" value={lessonForm.sizeMb} onChange={(event) => setLessonForm({ ...lessonForm, sizeMb: event.target.value })} /></Field>
          <Field label="资源说明" className="sm:col-span-2"><Textarea value={lessonForm.summary} onChange={(event) => setLessonForm({ ...lessonForm, summary: event.target.value })} /></Field>
        </div>
      </Modal>

      {/* 提交作业 */}
      <Modal
        open={Boolean(submitAssignment)}
        onClose={() => setSubmitAssignment(null)}
        title={`提交作业 · ${submitAssignment?.title ?? ""}`}
        desc={submitAssignment ? `截止 ${fmtDateTime(submitAssignment.dueAt)} · 满分 ${submitAssignment.maxScore}` : undefined}
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setSubmitAssignment(null)}>取消</Button>
            <Button size="sm" variant="primary" icon={Send} loading={saving} onClick={() => void doSubmitWork()}>提交</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="文件名" hint="报告用 PDF，代码用 .ipynb 或 .py">
            <Input value={work.fileName} onChange={(event) => setWork({ ...work, fileName: event.target.value })} placeholder="如 赵清禾-实验一报告.pdf" />
          </Field>
          <Field label="文件地址" hint="演示环境填写 OSS 路径；真实环境由上传组件回填">
            <Input value={work.fileUrl} onChange={(event) => setWork({ ...work, fileUrl: event.target.value })} placeholder="oss://course/..." />
          </Field>
          <Field label="提交说明"><Textarea value={work.note} onChange={(event) => setWork({ ...work, note: event.target.value })} placeholder="数据来源、运行方式、结论摘要" /></Field>
        </div>
      </Modal>

      {/* 加入班级 */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="加入课程班级"
        desc="需要教师提供的邀请码；入班后才能记录进度与提交作业"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setJoinOpen(false)}>取消</Button>
            <Button size="sm" variant="primary" loading={saving} onClick={() => void joinClass()}>加入</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="班级">
            <Select value={joinForm.classId} onChange={(event) => setJoinForm({ ...joinForm, classId: event.target.value })}>
              <option value="">请选择班级</option>
              {course.classes.map((klass) => <option key={klass.id} value={klass.id}>{klass.name} · {klass.term}</option>)}
            </Select>
          </Field>
          <Field label="邀请码"><Input value={joinForm.code} onChange={(event) => setJoinForm({ ...joinForm, code: event.target.value })} placeholder="如 GEN26A" /></Field>
          {!course.classes.length ? <p className="text-[12px] text-[#b54708]">教师尚未建班，请联系任课教师。</p> : null}
        </div>
      </Modal>
    </AppShell>
  );
}
