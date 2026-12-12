/**
 * 课程平台 HTTP 入口（独立登录域）。
 *
 * 主流程：课程与章节 → 班级入班 → 学习进度 → 作业提交与批阅
 * → 资料按班级 / 个人分发 → 教学统计。
 * 学生必须已入班才能记进度、交作业；教师只能批阅本人课程。
 */
import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { getDb, persist } from "./store.js";
import type { Account, Assignment, ClassGroup, Course, CourseStatus, Lesson, Log, Role, Submission } from "./types.js";

const app = express();
const port = Number(process.env.PORT || 4103);
app.use(cors());
app.use(express.json());

/**
 * 本地课程视频路由。
 * backend/media 是指向本机视频目录的 junction（不提交到 Git）；
 * express.static 默认支持 Range 请求，<video> 可以正常拖动进度。
 */
const mediaDir = fileURLToPath(new URL("../media/", import.meta.url));
app.use("/media", express.static(mediaDir, { maxAge: "1h" }));

const sessions = new Map<string, string>();

/* --------------------------------- 身份 --------------------------------- */

function bearer(req: express.Request): string | null {
  const header = String(req.headers.authorization || "");
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

function authenticate(req: express.Request, res: express.Response): { account: Account } | null {
  const token = bearer(req);
  const accountId = token ? sessions.get(token) : null;
  const account = accountId ? getDb().accounts.find((item) => item.id === accountId) : null;
  if (!account) {
    res.status(401).json({ error: "登录已失效，请重新登录" });
    return null;
  }
  return { account };
}

function sessionUser(account: Account) {
  return {
    id: account.id,
    account: account.account,
    name: account.name,
    role: account.role,
    title: account.title,
    department: account.department,
    schoolName: account.schoolName,
    studentNo: account.studentNo ?? null,
    email: account.email
  };
}

function log(db: ReturnType<typeof getDb>, account: Account, action: string, targetName: string, detail: string, result: Log["result"] = "完成") {
  db.logs.unshift({
    id: `LG-${randomUUID().slice(0, 5)}`,
    actorId: account.id,
    actorName: account.name,
    actorRole: account.role,
    action,
    targetName,
    detail,
    result,
    at: new Date().toISOString()
  });
}

/* --------------------------------- 课程范围 --------------------------------- */

function myClassIds(db: ReturnType<typeof getDb>, account: Account): ClassGroup[] {
  return db.courses.flatMap((course) => course.classes).filter((klass) => klass.studentIds.includes(account.id));
}

function visibleCourses(db: ReturnType<typeof getDb>, account: Account): Course[] {
  if (account.role === "admin") return db.courses;
  if (account.role === "teacher") {
    const own = db.courses.filter((course) => course.teacherId === account.id);
    const published = db.courses.filter((course) => course.status === "published");
    return [...new Set([...own, ...published])];
  }
  return db.courses.filter((course) => course.status === "published");
}

function canManageCourse(account: Account, course: Course) {
  return account.role === "admin" || (account.role === "teacher" && course.teacherId === account.id);
}

function isEnrolled(db: ReturnType<typeof getDb>, studentId: string, courseId: string) {
  return db.courses
    .find((course) => course.id === courseId)
    ?.classes.some((klass) => klass.studentIds.includes(studentId));
}

function courseStats(db: ReturnType<typeof getDb>, course: Course) {
  const lessonCount = course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
  const studentIds = [...new Set(course.classes.flatMap((klass) => klass.studentIds))];
  return {
    chapters: course.chapters.length,
    lessons: lessonCount,
    assignments: course.assignments.length,
    classes: course.classes.length,
    students: studentIds.length
  };
}

function progressFor(db: ReturnType<typeof getDb>, studentId: string, courseId: string) {
  const records = db.progress.filter((item) => item.studentId === studentId && item.courseId === courseId);
  const course = db.courses.find((item) => item.id === courseId);
  const total = course?.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0) ?? 0;
  const completed = records.filter((item) => item.completed).length;
  return { completed, total, percent: total ? Math.round((completed / total) * 100) : 0 };
}

function submissionScope(db: ReturnType<typeof getDb>, account: Account): Submission[] {
  if (account.role === "admin") return db.submissions;
  if (account.role === "teacher") {
    const ownCourses = db.courses.filter((course) => course.teacherId === account.id).map((course) => course.id);
    return db.submissions.filter((item) => ownCourses.includes(item.courseId));
  }
  return db.submissions.filter((item) => item.studentId === account.id);
}

/* --------------------------------- 鉴权接口 --------------------------------- */

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "course-platform" }));

app.get("/api/demo-accounts", (_req, res) => {
  const db = getDb();
  res.json({
    accounts: db.accounts
      .filter((account) => ["A-001", "T-3001", "T-3002", "S-2024010101", "S-2023010107"].includes(account.id))
      .map((account) => ({
        account: account.account,
        name: account.name,
        role: account.role,
        title: account.title,
        department: account.department,
        schoolName: account.schoolName
      }))
  });
});

app.post("/api/auth/login", (req, res) => {
  const db = getDb();
  const account = String(req.body?.account || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const record = db.accounts.find((item) => item.account.toLowerCase() === account);
  if (!record) return res.status(401).json({ error: "账号不存在" });
  if (record.password !== password) return res.status(401).json({ error: "密码不正确" });
  const token = randomUUID();
  sessions.set(token, record.id);
  res.json({ token, user: sessionUser(record) });
});

app.get("/api/auth/session", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  res.json({ user: sessionUser(auth.account) });
});

app.post("/api/auth/logout", (req, res) => {
  const token = bearer(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

/* --------------------------------- 工作台 --------------------------------- */

app.get("/api/dashboard", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  const visible = visibleCourses(db, account);
  const courses = account.role === "student" ? visible.filter((course) => isEnrolled(db, account.id, course.id)) : visible;
  const enrolled = myClassIds(db, account);
  const submissions = submissionScope(db, account);
  const pendingGrade = submissions.filter((item) => item.status === "submitted");
  const graded = submissions.filter((item) => item.status === "graded");
  const avgScore = graded.length ? Math.round(graded.reduce((sum, item) => sum + (item.score ?? 0), 0) / graded.length) : null;

  const tasks: { tone: "blue" | "amber" | "rose" | "green"; title: string; hint: string; href: string }[] = [];
  if (account.role === "teacher" || account.role === "admin") {
    if (pendingGrade.length) tasks.push({ tone: "amber", title: `${pendingGrade.length} 份作业待批阅`, hint: "按评分标准逐项核对，评语会同步给学生", href: "/assignments" });
    const ownClasses = db.courses.flatMap((course) => course.classes).filter((klass) => klass.teacherId === account.id);
    if (ownClasses.length) tasks.push({ tone: "blue", title: `管理 ${ownClasses.length} 个班级`, hint: "查看名单、学习进度与资料分发记录", href: "/classes" });
    const drafts = courses.filter((course) => course.status === "draft" && (account.role === "admin" || course.teacherId === account.id));
    if (drafts.length) tasks.push({ tone: "rose", title: `${drafts.length} 门课程仍是草稿`, hint: "补齐章节与课件后再发布", href: "/courses" });
  }
  if (account.role === "student") {
    const upcoming = courses
      .flatMap((course) => course.assignments)
      .filter((item) => !submissions.some((submission) => submission.assignmentId === item.id))
      .slice(0, 2);
    upcoming.forEach((item) => {
      const course = db.courses.find((row) => row.id === item.courseId);
      tasks.push({ tone: "amber", title: `待完成：${item.title}`, hint: `${course?.title ?? ""} · 截止 ${item.dueAt.slice(0, 10)}`, href: `/courses/${item.courseId}` });
    });
    courses.forEach((course) => {
      const my = progressFor(db, account.id, course.id);
      if (my.total && my.percent < 100 && isEnrolled(db, account.id, course.id)) {
        tasks.push({ tone: "blue", title: `继续学习《${course.title}》`, hint: `已完成 ${my.completed}/${my.total} 节`, href: `/courses/${course.id}` });
      }
    });
  }

  res.json({
    user: sessionUser(account),
    stats: {
      courses: courses.length,
      published: courses.filter((course) => course.status === "published").length,
      draft: courses.filter((course) => course.status === "draft").length,
      classes: account.role === "student" ? enrolled.length : db.courses.flatMap((course) => course.classes).filter((klass) => account.role === "admin" || klass.teacherId === account.id).length,
      students: account.role === "student" ? null : [...new Set(db.courses.filter((course) => account.role === "admin" || course.teacherId === account.id).flatMap((course) => course.classes.flatMap((klass) => klass.studentIds)))].length,
      pendingGrade: account.role === "student"
        ? courses.flatMap((course) => course.assignments).filter((assignment) => !submissions.some((submission) => submission.assignmentId === assignment.id)).length
        : pendingGrade.length,
      avgScore
    },
    courses: courses.map((course) => ({
      id: course.id,
      title: course.title,
      kind: course.kind,
      status: course.status,
      code: course.code,
      teacherName: db.accounts.find((item) => item.id === course.teacherId)?.name ?? "",
      coverTone: course.coverTone,
      credit: course.credit,
      hours: course.hours,
      ...courseStats(db, course),
      myProgress: account.role === "student" ? progressFor(db, account.id, course.id) : null
    })),
    tasks,
    submissions: pendingGrade.slice(0, 5).map((item) => ({
      id: item.id,
      studentName: item.studentName,
      assignmentTitle: db.courses.flatMap((course) => course.assignments).find((assignment) => assignment.id === item.assignmentId)?.title ?? "",
      courseTitle: db.courses.find((course) => course.id === item.courseId)?.title ?? "",
      createdAt: item.createdAt
    })),
    logs: db.logs.slice(0, 6)
  });
});

/* --------------------------------- 课程 --------------------------------- */

app.get("/api/courses", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  const rows = visibleCourses(db, account).map((course) => ({
    id: course.id,
    title: course.title,
    kind: course.kind,
    status: course.status,
    code: course.code,
    teacherId: course.teacherId,
    teacherName: db.accounts.find((item) => item.id === course.teacherId)?.name ?? "",
    description: course.description,
    objectives: course.objectives,
    credit: course.credit,
    hours: course.hours,
    coverTone: course.coverTone,
    createdAt: course.createdAt,
    chapterList: course.chapters.map((chapter) => ({ id: chapter.id, title: chapter.title, summary: chapter.summary, lessons: chapter.lessons.length })),
    assignmentList: course.assignments,
    ...courseStats(db, course),
    myProgress: account.role === "student" ? progressFor(db, account.id, course.id) : null,
    enrolled: account.role === "student" ? isEnrolled(db, account.id, course.id) : null
  }));
  res.json({ courses: rows });
});

app.post("/api/courses", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["admin", "teacher"].includes(auth.account.role)) return res.status(403).json({ error: "只有教师或平台管理员可以创建课程" });
  const db = getDb();
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "课程名称必填" });
  const kind = String(req.body?.kind || "general");
  if (!["general", "vocational", "undergraduate"].includes(kind)) return res.status(400).json({ error: "课程类别无效" });
  const course: Course = {
    id: `C-${randomUUID().slice(0, 6).toUpperCase()}`,
    title,
    kind: kind as Course["kind"],
    status: "draft",
    code: String(req.body?.code || "").trim() || `NEW-${randomUUID().slice(0, 3).toUpperCase()}`,
    teacherId: auth.account.role === "teacher" ? auth.account.id : String(req.body?.teacherId || auth.account.id),
    description: String(req.body?.description || ""),
    objectives: Array.isArray(req.body?.objectives) ? req.body.objectives : [],
    credit: Number(req.body?.credit || 2),
    hours: Number(req.body?.hours || 32),
    coverTone: String(req.body?.coverTone || "from-[#1d4ed8] to-[#0ea5e9]"),
    createdAt: new Date().toISOString(),
    chapters: [],
    assignments: [],
    classes: []
  };
  db.courses.unshift(course);
  log(db, auth.account, "创建课程草稿", course.title, "等待补齐章节与课件后发布");
  await persist();
  res.status(201).json({ id: course.id });
});

app.patch("/api/courses/:id", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const course = db.courses.find((item) => item.id === req.params.id);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  if (!canManageCourse(auth.account, course)) return res.status(403).json({ error: "只能修改本人负责的课程" });
  const status = String(req.body?.status || "");
  if (status) {
    if (!["draft", "published", "archived"].includes(status)) return res.status(400).json({ error: "课程状态无效" });
    if (status === "published" && course.chapters.length === 0) return res.status(409).json({ error: "至少配置一个章节后才能发布" });
    if (status === "archived" && course.classes.some((klass) => klass.studentIds.length > 0)) {
      return res.status(409).json({ error: "仍有在学班级，不能归档" });
    }
    course.status = status as CourseStatus;
    log(db, auth.account, "更新课程状态", course.title, `状态更新为 ${status}`);
  }
  if (req.body?.description !== undefined) course.description = String(req.body.description);
  await persist();
  res.json({ ok: true });
});

app.get("/api/courses/:id", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const course = db.courses.find((item) => item.id === req.params.id);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  const account = auth.account;
  if (course.status === "draft" && !canManageCourse(account, course) && account.role !== "admin") {
    return res.status(403).json({ error: "课程尚未发布" });
  }

  const teacher = db.accounts.find((item) => item.id === course.teacherId);
  const myClasses = course.classes.filter((klass) => klass.studentIds.includes(account.id));
  const canManage = canManageCourse(account, course);
  const myProgress = progressFor(db, account.id, course.id);
  const records = account.role === "student" ? db.progress.filter((item) => item.studentId === account.id && item.courseId === course.id) : [];
  const submissions = db.submissions.filter((item) => item.courseId === course.id);

  res.json({
    course: {
      ...course,
      teacherName: teacher?.name ?? "",
      teacherTitle: teacher?.title ?? "",
      teacherDepartment: teacher?.department ?? ""
    },
    stats: courseStats(db, course),
    canManage,
    enrolled: account.role === "student" ? isEnrolled(db, account.id, course.id) : account.role === "teacher" ? true : false,
    myClasses: myClasses.map((klass) => ({ id: klass.id, name: klass.name, term: klass.term })),
    myProgress: account.role === "student" ? myProgress : null,
    progressRecords: records,
    mySubmissions: account.role === "student" ? submissions.filter((item) => item.studentId === account.id) : [],
    reviewQueue: canManage || account.role === "admin" ? submissions.filter((item) => item.status === "submitted") : [],
    roster: canManage
      ? [...new Set(course.classes.flatMap((klass) => klass.studentIds))].map((studentId) => {
          const student = db.accounts.find((item) => item.id === studentId);
          const done = db.progress.filter((item) => item.studentId === studentId && item.courseId === course.id && item.completed).length;
          const total = course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
          return {
            id: studentId,
            name: student?.name ?? studentId,
            studentNo: student?.studentNo ?? "",
            department: student?.department ?? "",
            className: course.classes.find((klass) => klass.studentIds.includes(studentId))?.name ?? "",
            completed: done,
            total,
            percent: total ? Math.round((done / total) * 100) : 0
          };
        })
      : [],
    distributions: db.distributions.filter((item) => item.courseId === course.id)
  });
});

app.post("/api/courses/:id/chapters", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const course = db.courses.find((item) => item.id === req.params.id);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  if (!canManageCourse(auth.account, course)) return res.status(403).json({ error: "只能维护本人负责的课程" });
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "章节标题必填" });
  course.chapters.push({ id: `CH-${randomUUID().slice(0, 5)}`, title, summary: String(req.body?.summary || ""), lessons: [] });
  log(db, auth.account, "新增章节", course.title, title);
  await persist();
  res.status(201).json({ ok: true });
});

app.post("/api/chapters/:id/lessons", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const course = db.courses.find((item) => item.chapters.some((chapter) => chapter.id === req.params.id));
  const chapter = course?.chapters.find((item) => item.id === req.params.id);
  if (!course || !chapter) return res.status(404).json({ error: "章节不存在" });
  if (!canManageCourse(auth.account, course)) return res.status(403).json({ error: "只能维护本人负责的课程" });
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "资源标题必填" });
  const kind = String(req.body?.kind || "video");
  if (!["video", "doc", "link"].includes(kind)) return res.status(400).json({ error: "资源类型无效" });
  const videoUrl = String(req.body?.videoUrl || "");
  if (kind === "video" && !videoUrl) return res.status(400).json({ error: "视频资源必须提供播放 URL" });
  const lesson: Lesson = {
    id: `LS-${randomUUID().slice(0, 5)}`,
    title,
    kind: kind as Lesson["kind"],
    source: String(req.body?.source || "oss") as Lesson["source"],
    videoUrl,
    duration: Number(req.body?.duration || 0),
    summary: String(req.body?.summary || ""),
    sizeMb: Number(req.body?.sizeMb || 0),
    fileName: String(req.body?.fileName || "")
  };
  chapter.lessons.push(lesson);
  log(db, auth.account, "新增课程资源", `${course.title} · ${chapter.title}`, title);
  await persist();
  res.status(201).json({ id: lesson.id });
});

/* --------------------------------- 学习进度 --------------------------------- */

app.post("/api/progress", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "student") return res.status(403).json({ error: "只有学生可以记录学习进度" });
  const db = getDb();
  const lessonId = String(req.body?.lessonId || "");
  const course = db.courses.find((item) => item.chapters.some((chapter) => chapter.lessons.some((lesson) => lesson.id === lessonId)));
  const lesson = course?.chapters.flatMap((chapter) => chapter.lessons).find((item) => item.id === lessonId);
  if (!course || !lesson) return res.status(404).json({ error: "课程资源不存在" });
  if (!isEnrolled(db, auth.account.id, course.id)) return res.status(403).json({ error: "尚未加入本课程班级，不能记录进度" });
  const seconds = Math.max(0, Number(req.body?.seconds || 0));
  const completed = Boolean(req.body?.completed) || (lesson.duration > 0 && seconds >= lesson.duration * 0.9);
  const existing = db.progress.find((item) => item.studentId === auth.account.id && item.lessonId === lessonId);
  if (existing) {
    existing.seconds = Math.max(existing.seconds, seconds);
    existing.completed = existing.completed || completed;
    existing.updatedAt = new Date().toISOString();
  } else {
    db.progress.push({
      id: `PG-${randomUUID().slice(0, 5)}`,
      studentId: auth.account.id,
      courseId: course.id,
      lessonId,
      seconds,
      completed,
      updatedAt: new Date().toISOString()
    });
  }
  await persist();
  res.json({ ok: true, completed, progress: progressFor(db, auth.account.id, course.id) });
});

/* --------------------------------- 作业与批阅 --------------------------------- */

app.get("/api/assignments", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  const courseId = String(req.query.courseId || "");
  const catalog = visibleCourses(db, account);
  const courses = (account.role === "student" ? catalog.filter((course) => isEnrolled(db, account.id, course.id)) : catalog).filter((course) => !courseId || course.id === courseId);
  const rows = courses.flatMap((course) =>
    course.assignments.map((assignment) => {
      const submissions = db.submissions.filter((item) => item.assignmentId === assignment.id);
      return {
        ...assignment,
        courseTitle: course.title,
        courseKind: course.kind,
        submissionCount: submissions.length,
        pendingCount: submissions.filter((item) => item.status === "submitted").length,
        mySubmission: account.role === "student" ? submissions.find((item) => item.studentId === account.id) ?? null : null
      };
    })
  );
  res.json({ assignments: rows });
});

app.post("/api/assignments/:id/submit", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "student") return res.status(403).json({ error: "只有学生可以提交作业" });
  const db = getDb();
  const assignment = db.courses.flatMap((course) => course.assignments).find((item) => item.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: "作业不存在" });
  if (!isEnrolled(db, auth.account.id, assignment.courseId)) return res.status(403).json({ error: "尚未加入本课程班级，不能提交作业" });
  if (Date.now() > new Date(assignment.dueAt).getTime()) return res.status(409).json({ error: "已超过截止时间，不能提交" });
  const fileName = String(req.body?.fileName || "").trim();
  if (!fileName) return res.status(400).json({ error: "请填写提交文件名" });
  const existing = db.submissions.find((item) => item.assignmentId === assignment.id && item.studentId === auth.account.id);
  if (existing && existing.status === "graded") return res.status(409).json({ error: "作业已批阅，不能重复提交" });
  if (existing) {
    existing.fileName = fileName;
    existing.fileUrl = String(req.body?.fileUrl || `oss://course/${assignment.courseId}/${auth.account.id}/${fileName}`);
    existing.note = String(req.body?.note || "");
    existing.createdAt = new Date().toISOString();
  } else {
    db.submissions.unshift({
      id: `SB-${randomUUID().slice(0, 5)}`,
      assignmentId: assignment.id,
      courseId: assignment.courseId,
      studentId: auth.account.id,
      studentName: auth.account.name,
      fileName,
      fileUrl: String(req.body?.fileUrl || `oss://course/${assignment.courseId}/${auth.account.id}/${fileName}`),
      kind: assignment.kind,
      note: String(req.body?.note || ""),
      status: "submitted",
      score: null,
      comment: "",
      gradedBy: null,
      gradedByName: null,
      gradedAt: null,
      createdAt: new Date().toISOString()
    });
  }
  const course = db.courses.find((item) => item.id === assignment.courseId);
  log(db, auth.account, "提交作业", assignment.title, fileName);
  await persist();
  res.status(201).json({ ok: true, courseId: assignment.courseId, courseTitle: course?.title ?? "" });
});

app.get("/api/submissions", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const assignmentId = String(req.query.assignmentId || "");
  const status = String(req.query.status || "all");
  const rows = submissionScope(db, auth.account)
    .filter((item) => (!assignmentId || item.assignmentId === assignmentId) && (status === "all" || item.status === status))
    .map((item) => ({
      ...item,
      assignmentTitle: db.courses.flatMap((course) => course.assignments).find((assignment) => assignment.id === item.assignmentId)?.title ?? "",
      courseTitle: db.courses.find((course) => course.id === item.courseId)?.title ?? "",
      maxScore: db.courses.flatMap((course) => course.assignments).find((assignment) => assignment.id === item.assignmentId)?.maxScore ?? 100
    }));
  res.json({ submissions: rows });
});

app.post("/api/submissions/:id/grade", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const account = auth.account;
  if (!["teacher", "admin"].includes(account.role)) return res.status(403).json({ error: "只有教师或平台管理员可以批阅" });
  const db = getDb();
  const submission = db.submissions.find((item) => item.id === req.params.id);
  if (!submission) return res.status(404).json({ error: "提交记录不存在" });
  const course = db.courses.find((item) => item.id === submission.courseId);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  if (account.role === "teacher" && course.teacherId !== account.id) {
    return res.status(403).json({ error: "只能批阅本人负责课程的作业" });
  }
  if (submission.status === "graded" && account.role === "teacher") {
    return res.status(409).json({ error: "该作业已批阅，如需修改请由平台管理员处理" });
  }
  const assignment = course.assignments.find((item) => item.id === submission.assignmentId);
  const score = Number(req.body?.score);
  if (!Number.isFinite(score) || score < 0 || score > (assignment?.maxScore ?? 100)) {
    return res.status(400).json({ error: `分数须在 0 到 ${assignment?.maxScore ?? 100} 之间` });
  }
  const comment = String(req.body?.comment || "").trim();
  if (!comment) return res.status(400).json({ error: "请填写评语" });
  submission.status = "graded";
  submission.score = score;
  submission.comment = comment;
  submission.gradedBy = account.id;
  submission.gradedByName = account.name;
  submission.gradedAt = new Date().toISOString();
  log(db, account, "批阅作业", `${submission.studentName} · ${assignment?.title ?? ""}`, `评分 ${score}`);
  await persist();
  res.json({ ok: true, score });
});

/* --------------------------------- 班级 --------------------------------- */

// 建班导入名单：教师读取学生名册（只返回学生基础信息）。
app.get("/api/students", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["admin", "teacher"].includes(auth.account.role)) return res.status(403).json({ error: "只有教师可以读取学生名册" });
  const db = getDb();
  res.json({
    students: db.accounts
      .filter((account) => account.role === "student")
      .map((account) => ({
        id: account.id,
        name: account.name,
        studentNo: account.studentNo,
        department: account.department,
        schoolName: account.schoolName
      }))
  });
});

app.get("/api/classes", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  const rows = db.courses
    .flatMap((course) => course.classes.map((klass) => ({ course, klass })))
    .filter(({ course, klass }) => {
      if (account.role === "admin") return true;
      if (account.role === "teacher") return klass.teacherId === account.id;
      return klass.studentIds.includes(account.id) && course.status === "published";
    })
    .map(({ course, klass }) => ({
      id: klass.id,
      name: klass.name,
      courseId: course.id,
      courseTitle: course.title,
      courseKind: course.kind,
      teacherName: db.accounts.find((item) => item.id === klass.teacherId)?.name ?? "",
      term: klass.term,
      inviteCode: account.role === "student" ? "" : klass.inviteCode,
      studentCount: klass.studentIds.length,
      students: klass.studentIds.map((studentId) => {
        const student = db.accounts.find((item) => item.id === studentId);
        const done = db.progress.filter((item) => item.studentId === studentId && item.courseId === course.id && item.completed).length;
        const total = course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
        return {
          id: studentId,
          name: student?.name ?? studentId,
          studentNo: student?.studentNo ?? "",
          department: student?.department ?? "",
          completed: done,
          total,
          percent: total ? Math.round((done / total) * 100) : 0
        };
      }),
      pendingGrade: db.submissions.filter((item) => item.courseId === course.id && item.status === "submitted" && klass.studentIds.includes(item.studentId)).length
    }));
  res.json({ classes: rows });
});

app.post("/api/classes", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["admin", "teacher"].includes(auth.account.role)) return res.status(403).json({ error: "只有教师或平台管理员可以创建班级" });
  const db = getDb();
  const course = db.courses.find((item) => item.id === req.body?.courseId);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  if (!canManageCourse(auth.account, course)) return res.status(403).json({ error: "只能为本人课程建班" });
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "班级名称必填" });
  if (course.classes.some((klass) => klass.name === name)) return res.status(409).json({ error: "该课程已存在同名班级" });
  const klass: ClassGroup = {
    id: `CL-${randomUUID().slice(0, 5)}`,
    name,
    courseId: course.id,
    teacherId: course.teacherId,
    term: String(req.body?.term || "2026 秋"),
    inviteCode: randomUUID().slice(0, 6).toUpperCase(),
    studentIds: []
  };
  course.classes.push(klass);
  log(db, auth.account, "创建班级", `${course.title} · ${name}`, "等待学生加入或由教师导入名单");
  await persist();
  res.status(201).json({ id: klass.id, inviteCode: klass.inviteCode });
});

app.post("/api/classes/:id/enroll", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const course = db.courses.find((item) => item.classes.some((klass) => klass.id === req.params.id));
  const klass = course?.classes.find((item) => item.id === req.params.id);
  if (!course || !klass) return res.status(404).json({ error: "班级不存在" });
  const account = auth.account;
  if (account.role === "student") {
    if (klass.studentIds.includes(account.id)) return res.status(409).json({ error: "已在班级中" });
    const code = String(req.body?.inviteCode || "").trim();
    if (code !== klass.inviteCode) return res.status(403).json({ error: "邀请码不正确" });
    klass.studentIds.push(account.id);
    log(db, account, "加入班级", `${course.title} · ${klass.name}`, `邀请码 ${code}`);
  } else {
    if (!canManageCourse(account, course)) return res.status(403).json({ error: "只能管理本人课程的班级" });
    const studentId = String(req.body?.studentId || "");
    const student = db.accounts.find((item) => item.id === studentId && item.role === "student");
    if (!student) return res.status(404).json({ error: "学生不存在" });
    if (klass.studentIds.includes(student.id)) return res.status(409).json({ error: "该学生已在班级中" });
    klass.studentIds.push(student.id);
    log(db, account, "导入学生", `${klass.name} · ${student.name}`, "教师手动加入名单");
  }
  await persist();
  res.json({ ok: true });
});

/* --------------------------------- 资料分发 --------------------------------- */

app.post("/api/distribute", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["teacher", "admin"].includes(auth.account.role)) return res.status(403).json({ error: "只有教师可以分发资料" });
  const db = getDb();
  const account = auth.account;
  const courseId = String(req.body?.courseId || "");
  const course = db.courses.find((item) => item.id === courseId);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  if (!canManageCourse(account, course)) return res.status(403).json({ error: "只能分发本人课程的资料" });
  const lessonId = String(req.body?.lessonId || "");
  const lesson = course.chapters.flatMap((chapter) => chapter.lessons).find((item) => item.id === lessonId);
  if (!lesson) return res.status(404).json({ error: "资料不存在" });
  const classId = String(req.body?.classId || "");
  const studentIds = Array.isArray(req.body?.studentIds) ? (req.body.studentIds as string[]) : [];
  const klass = classId ? course.classes.find((item) => item.id === classId) : null;
  if (classId && !klass) return res.status(404).json({ error: "班级不存在" });
  if (!klass && studentIds.length === 0) return res.status(400).json({ error: "请选择班级或至少一名学生" });
  const targets = klass ? klass.studentIds : studentIds.filter((id) => classRoster(db, course.id).includes(id));
  if (!targets.length) return res.status(400).json({ error: "目标学生不在本课程班级中" });
  db.distributions.unshift({
    id: `DS-${randomUUID().slice(0, 5)}`,
    teacherId: account.id,
    teacherName: account.name,
    targetType: klass ? "class" : "students",
    className: klass?.name ?? "—",
    studentNames: targets.map((id) => db.accounts.find((item) => item.id === id)?.name ?? id),
    lessonId,
    lessonTitle: lesson.title,
    courseId: course.id,
    note: String(req.body?.note || ""),
    createdAt: new Date().toISOString()
  });
  log(db, account, klass ? "批次分发资料" : "个人补发资料", klass?.name ?? targets.map((id) => db.accounts.find((item) => item.id === id)?.name).join("、"), lesson.title);
  await persist();
  res.json({ ok: true, students: targets.length });
});

function classRoster(db: ReturnType<typeof getDb>, courseId: string) {
  return [...new Set(db.courses.find((item) => item.id === courseId)?.classes.flatMap((klass) => klass.studentIds) ?? [])];
}

app.get("/api/distributions", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  const rows = db.distributions.filter((item) => {
    if (account.role === "admin") return true;
    if (account.role === "teacher") return item.teacherId === account.id;
    return item.studentNames.includes(account.name);
  });
  res.json({ distributions: rows });
});

/* --------------------------------- 知识库与统计 --------------------------------- */

app.get("/api/knowledge/search", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["teacher", "admin"].includes(auth.account.role)) return res.status(403).json({ error: "知识库检索只对教师开放" });
  const db = getDb();
  const query = String(req.query.q || "").trim();
  if (!query) return res.json({ docs: db.knowledge, total: db.knowledge.length });
  const rows = db.knowledge.filter((doc) => `${doc.title}${doc.category}${doc.content}`.includes(query));
  res.json({ docs: rows, total: rows.length, query });
});

app.get("/api/stats", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!["teacher", "admin"].includes(auth.account.role)) return res.status(403).json({ error: "教学统计只对教师开放" });
  const db = getDb();
  const account = auth.account;
  const courses = db.courses.filter((course) => account.role === "admin" || course.teacherId === account.id);
  const classes = db.courses.flatMap((course) => course.classes).filter((klass) => account.role === "admin" || klass.teacherId === account.id);
  const studentIds = [...new Set(classes.flatMap((klass) => klass.studentIds))];
  const lessonTotal = courses.reduce((sum, course) => sum + course.chapters.reduce((count, chapter) => count + chapter.lessons.length, 0), 0);
  const completions = db.progress.filter((item) => item.completed && courses.some((course) => course.id === item.courseId));
  const submissions = db.submissions.filter((item) => courses.some((course) => course.id === item.courseId));
  const graded = submissions.filter((item) => item.status === "graded");
  const avgScore = graded.length ? Math.round(graded.reduce((sum, item) => sum + (item.score ?? 0), 0) / graded.length) : null;

  res.json({
    summary: {
      courses: courses.length,
      classes: classes.length,
      students: studentIds.length,
      lessons: lessonTotal,
      completions: completions.length,
      completionRate: studentIds.length && lessonTotal ? Math.round((completions.length / (studentIds.length * lessonTotal)) * 100) : 0,
      submissions: submissions.length,
      pending: submissions.filter((item) => item.status === "submitted").length,
      avgScore
    },
    courseRows: courses.map((course) => {
      const roster = classRoster(db, course.id);
      const lessons = course.chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
      const done = db.progress.filter((item) => item.courseId === course.id && item.completed).length;
      const subs = db.submissions.filter((item) => item.courseId === course.id);
      const gradedSubs = subs.filter((item) => item.status === "graded");
      return {
        id: course.id,
        title: course.title,
        kind: course.kind,
        status: course.status,
        students: roster.length,
        lessons,
        completionRate: roster.length && lessons ? Math.round((done / (roster.length * lessons)) * 100) : 0,
        submissions: subs.length,
        pending: subs.filter((item) => item.status === "submitted").length,
        avgScore: gradedSubs.length ? Math.round(gradedSubs.reduce((sum, item) => sum + (item.score ?? 0), 0) / gradedSubs.length) : null
      };
    }),
    activityRows: studentIds.slice(0, 8).map((studentId) => {
      const student = db.accounts.find((item) => item.id === studentId);
      const done = db.progress.filter((item) => item.studentId === studentId && item.completed).length;
      const subs = db.submissions.filter((item) => item.studentId === studentId);
      return {
        id: studentId,
        name: student?.name ?? studentId,
        studentNo: student?.studentNo ?? "",
        completed: done,
        submissions: subs.length,
        avgScore: subs.filter((item) => item.score !== null).length
          ? Math.round(subs.filter((item) => item.score !== null).reduce((sum, item) => sum + (item.score ?? 0), 0) / subs.filter((item) => item.score !== null).length)
          : null
      };
    })
  });
});

/* --------------------------------- 记录与边界 --------------------------------- */

app.get("/api/logs", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const account = auth.account;
  res.json({
    logs: db.logs
      .filter((item) => account.role === "admin" || item.actorId === account.id || (account.role === "teacher" && item.actorRole !== "admin"))
      .slice(0, 100)
  });
});

app.get("/api/matrix", (_req, res) => {
  res.json({
    matrix: [
      { action: "创建 / 发布 / 归档课程", admin: "全平台", teacher: "本人课程", student: "无" },
      { action: "维护章节与课件", admin: "全平台", teacher: "本人课程", student: "无" },
      { action: "观看视频 / 记录进度", admin: "查看", teacher: "查看", student: "已入班课程" },
      { action: "提交作业（报告 / 代码）", admin: "无", teacher: "无", student: "已入班且未过截止" },
      { action: "批阅与评语", admin: "全平台", teacher: "本人课程", student: "查看本人" },
      { action: "建班 / 导入名单", admin: "全平台", teacher: "本人课程", student: "凭邀请码加入" },
      { action: "批次 / 个人资料分发", admin: "全平台", teacher: "本人课程班级", student: "接收" },
      { action: "本地知识库检索", admin: "全平台", teacher: "可用", student: "无" }
    ],
    boundaries: [
      "视频与课件只保存 URL，前端直接播放；本地/NAS 与 OSS + CDN 只是地址来源不同，课程模型不存二进制。",
      "只有已加入班级的学生能记录进度与提交作业，通识课也需入班，避免匿名刷进度。",
      "作业截止后不再接收提交；已批阅的作业学生不能覆盖，教师不能二次改分。",
      "教师只能批阅本人课程；平台管理员可处理异常改分，但操作会写入日志。",
      "资料分发记录目标范围（班级或具体学生），不声称已读，只证明已送达。"
    ]
  });
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`Course API: http://127.0.0.1:${port}`));

/* 保留类型引用，避免未使用告警。 */
export type { Assignment, Role };
