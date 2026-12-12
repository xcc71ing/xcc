import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";

type Role = "teacher" | "student";

type Lesson = {
  id: string;
  title: string;
  duration: number;
  videoUrl: string;
  description: string;
  completed?: boolean;
};

type CourseModule = {
  id: string;
  title: string;
  lessons: Lesson[];
};

type Assignment = {
  id: string;
  courseId: string;
  title: string;
  dueAt: string;
  points: number;
  submissionCount: number;
  totalStudents: number;
  status: "进行中" | "待批阅" | "已结束";
  description: string;
};

type Submission = {
  id: string;
  assignmentId: string;
  student: string;
  fileName: string;
  submittedAt: string;
  score?: number;
  feedback?: string;
  status: "待批阅" | "已批阅";
};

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
  modules: CourseModule[];
};

const app = express();
const port = Number(process.env.PORT || 4103);

app.use(cors());
app.use(express.json());

let courses: Course[] = [
  {
    id: "COURSE-AI-01",
    title: "生成式人工智能基础",
    code: "AI 2101",
    description: "从大模型原理到提示词工程、RAG 与多模态应用，建立可落地的 AI 应用能力。",
    teacher: "王启航",
    school: "启明大学",
    term: "2026 秋季学期",
    students: 48,
    color: "#d9e5ff",
    progress: 68,
    coverTag: "人工智能",
    modules: [
      {
        id: "M-1",
        title: "第一章 · 大模型基础",
        lessons: [
          { id: "L-1", title: "从语言模型到生成式 AI", duration: 18, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "理解 Token、上下文窗口与生成式模型的基本工作方式。", completed: true },
          { id: "L-2", title: "提示词结构与思维链", duration: 24, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "掌握角色、任务、约束和示例的提示词设计方法。", completed: true },
          { id: "L-3", title: "模型参数与输出控制", duration: 21, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "比较温度、Top P、最大输出等参数对回答的影响。", completed: false }
        ]
      },
      {
        id: "M-2",
        title: "第二章 · 检索增强生成",
        lessons: [
          { id: "L-4", title: "知识库与向量检索", duration: 31, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "构建文档切分、向量化与召回链路。", completed: false },
          { id: "L-5", title: "构建一个课程问答助手", duration: 36, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "把检索、重排和生成组合为可验证的应用。", completed: false }
        ]
      }
    ]
  },
  {
    id: "COURSE-DATA-02",
    title: "数据可视化与叙事",
    code: "DS 3204",
    description: "用数据、图表和叙事结构把复杂问题讲清楚，完成从分析到表达的全过程。",
    teacher: "林知夏",
    school: "海棠学院",
    term: "2026 秋季学期",
    students: 36,
    color: "#dcefe5",
    progress: 42,
    coverTag: "数据科学",
    modules: [
      {
        id: "M-3",
        title: "第一章 · 可视编码",
        lessons: [
          { id: "L-6", title: "视觉通道与图表选择", duration: 22, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "根据数据关系选择位置、长度、颜色等视觉编码。", completed: true },
          { id: "L-7", title: "颜色、标注与信息层级", duration: 19, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "让图表在准确之上更易读、更有重点。", completed: false }
        ]
      }
    ]
  },
  {
    id: "COURSE-ROBOT-03",
    title: "智能机器人系统实践",
    code: "ROB 3302",
    description: "围绕感知、决策和执行构建小型机器人系统，完成一次真实场景中的综合实践。",
    teacher: "郭景铄",
    school: "北辰职业技术学院",
    term: "2026 秋季学期",
    students: 32,
    color: "#f3e3d4",
    progress: 25,
    coverTag: "智能制造",
    modules: [
      {
        id: "M-4",
        title: "第一章 · 感知与控制",
        lessons: [
          { id: "L-8", title: "传感器数据采集", duration: 26, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "连接常见传感器并理解采样频率与噪声。", completed: true },
          { id: "L-9", title: "闭环控制与误差修正", duration: 28, videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", description: "从开环到闭环，建立稳定的控制反馈。", completed: false }
        ]
      }
    ]
  }
];

// 作业与提交使用独立记录，课程详情接口再按 courseId 聚合，便于后续接入数据库。
let assignments: Assignment[] = [
  { id: "A-101", courseId: "COURSE-AI-01", title: "提示词实验报告", dueAt: "12 月 18 日 23:59", points: 100, submissionCount: 42, totalStudents: 48, status: "进行中", description: "对同一个任务设计三组提示词，比较参数变化与结果差异。" },
  { id: "A-102", courseId: "COURSE-AI-01", title: "RAG 课程助手方案", dueAt: "12 月 26 日 23:59", points: 100, submissionCount: 18, totalStudents: 48, status: "进行中", description: "完成知识库切分、召回与回答质量评估方案。" },
  { id: "A-103", courseId: "COURSE-DATA-02", title: "城市数据叙事作品", dueAt: "12 月 15 日 20:00", points: 100, submissionCount: 34, totalStudents: 36, status: "待批阅", description: "选择公开数据集，完成一张信息图及 500 字设计说明。" }
];

let submissions: Submission[] = [
  { id: "SUB-201", assignmentId: "A-103", student: "许安然", fileName: "城市夜行_信息图.pdf", submittedAt: "12-12 09:42", status: "待批阅" },
  { id: "SUB-202", assignmentId: "A-103", student: "赵清禾", fileName: "通勤半径可视化.zip", submittedAt: "12-11 22:16", status: "待批阅" },
  { id: "SUB-203", assignmentId: "A-101", student: "孙一鸣", fileName: "提示词实验报告_孙一鸣.pdf", submittedAt: "12-10 18:08", score: 92, feedback: "实验设计完整，建议补充失败案例分析。", status: "已批阅" }
];

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "course-platform" }));

app.get("/api/dashboard", (req, res) => {
  const role = getRole(req);
  const user = role === "teacher" ? { name: "王启航", title: "授课教师" } : { name: "赵清禾", title: "软件工程 2024 级" };
  res.json({
    role,
    user,
    stats: {
      courses: courses.length,
      students: courses.reduce((sum, course) => sum + course.students, 0),
      pending: submissions.filter((submission) => submission.status === "待批阅").length,
      completion: Math.round(courses.reduce((sum, course) => sum + (course.progress || 0), 0) / courses.length)
    },
    courses,
    assignments,
    submissions,
    activity: [
      { title: "生成式人工智能基础 · 新作业", meta: "王启航 · 12 分钟前", type: "assignment" },
      { title: "数据可视化与叙事 · 作业已提交", meta: "许安然 · 28 分钟前", type: "submission" },
      { title: "智能机器人系统实践 · 章节更新", meta: "郭景铄 · 1 小时前", type: "lesson" }
    ]
  });
});

app.get("/api/courses", (_req, res) => res.json(courses));

app.get("/api/courses/:id", (req, res) => {
  const course = courses.find((item) => item.id === req.params.id);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  res.json({
    ...course,
    assignments: assignments.filter((assignment) => assignment.courseId === course.id)
  });
});

app.post("/api/courses", (req, res) => {
  if (getRole(req) !== "teacher") return res.status(403).json({ error: "只有教学教师可以创建课程" });
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "课程名称必填" });
  const course: Course = {
    id: `COURSE-${randomUUID().slice(0, 6).toUpperCase()}`,
    title,
    code: String(req.body?.code || "NEW 1001"),
    description: String(req.body?.description || "由授课教师创建的课程。"),
    teacher: "王启航",
    school: "启明大学",
    term: "2026 秋季学期",
    students: 0,
    color: "#e2e7f5",
    progress: 0,
    coverTag: String(req.body?.coverTag || "课程"),
    modules: []
  };
  courses.unshift(course);
  res.status(201).json(course);
});

app.post("/api/courses/:id/lessons", (req, res) => {
  if (getRole(req) !== "teacher") return res.status(403).json({ error: "只有教学教师可以添加章节" });
  const course = courses.find((item) => item.id === req.params.id);
  if (!course) return res.status(404).json({ error: "课程不存在" });
  const title = String(req.body?.title || "").trim();
  // 后端只保存视频 URL。视频二进制可由本地服务器、NAS、OSS 或 CDN 提供。
  const videoUrl = String(req.body?.videoUrl || "").trim();
  if (!title || !videoUrl) return res.status(400).json({ error: "章节标题和视频 URL 必填" });
  if (!course.modules.length) course.modules.push({ id: `M-${Date.now()}`, title: "课程章节", lessons: [] });
  const lesson: Lesson = {
    id: `L-${Date.now()}`,
    title,
    duration: Number(req.body?.duration || 20),
    videoUrl,
    description: String(req.body?.description || ""),
    completed: false
  };
  course.modules[0].lessons.push(lesson);
  res.status(201).json(lesson);
});

app.post("/api/assignments/:id/submissions", (req, res) => {
  if (getRole(req) !== "student") return res.status(403).json({ error: "只有学生可以提交作业" });
  const assignment = assignments.find((item) => item.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: "作业不存在" });
  const fileName = String(req.body?.fileName || "").trim();
  if (!fileName) return res.status(400).json({ error: "请选择提交文件" });
  // 原型只记录文件名和提交状态；生产实现应在此接入对象存储上传与校验。
  const submission: Submission = {
    id: `SUB-${randomUUID().slice(0, 6)}`,
    assignmentId: assignment.id,
    student: "赵清禾",
    fileName,
    submittedAt: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    status: "待批阅"
  };
  submissions.unshift(submission);
  assignment.submissionCount += 1;
  res.status(201).json(submission);
});

app.patch("/api/submissions/:id/grade", (req, res) => {
  if (getRole(req) !== "teacher") return res.status(403).json({ error: "只有教学教师可以批阅" });
  const submission = submissions.find((item) => item.id === req.params.id);
  if (!submission) return res.status(404).json({ error: "提交记录不存在" });
  const score = Number(req.body?.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) return res.status(400).json({ error: "分数须在 0 到 100 之间" });
  // 批阅会同时更新分数、反馈和状态，确保列表筛选与详情保持一致。
  submission.score = score;
  submission.feedback = String(req.body?.feedback || "");
  submission.status = "已批阅";
  res.json(submission);
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`Course API: http://127.0.0.1:${port}`));

function getRole(req: express.Request): Role {
  return String(req.headers["x-demo-role"] || req.query.role || "teacher") === "student" ? "student" : "teacher";
}

