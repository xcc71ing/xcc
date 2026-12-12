/**
 * 课程平台领域模型。
 * 课程 → 章节 → 课时；班级负责学生入班关系；作业与提交分开保存；
 * 视频只保存 URL，不保存或代理二进制内容。
 */
export type Role = "admin" | "teacher" | "student";

export type Account = {
  id: string;
  account: string;
  password: string;
  name: string;
  role: Role;
  title: string;
  department: string;
  schoolName: string;
  studentNo?: string;
  email: string;
};

export type CourseKind = "general" | "vocational" | "undergraduate";
export type CourseStatus = "draft" | "published" | "archived";
export type LessonKind = "video" | "doc" | "link";

export type Lesson = {
  id: string;
  title: string;
  kind: LessonKind;
  source: "local" | "nas" | "oss";
  videoUrl: string;
  duration: number;
  summary: string;
  sizeMb: number;
  fileName: string;
};

export type Chapter = {
  id: string;
  title: string;
  summary: string;
  lessons: Lesson[];
};

export type AssignmentKind = "report" | "code";

export type Assignment = {
  id: string;
  courseId: string;
  title: string;
  kind: AssignmentKind;
  description: string;
  dueAt: string;
  maxScore: number;
};

export type ClassGroup = {
  id: string;
  name: string;
  courseId: string;
  teacherId: string;
  term: string;
  inviteCode: string;
  studentIds: string[];
};

export type Course = {
  id: string;
  title: string;
  kind: CourseKind;
  status: CourseStatus;
  code: string;
  teacherId: string;
  description: string;
  objectives: string[];
  credit: number;
  hours: number;
  coverTone: string;
  createdAt: string;
  chapters: Chapter[];
  assignments: Assignment[];
  classes: ClassGroup[];
};

export type Progress = {
  id: string;
  studentId: string;
  courseId: string;
  lessonId: string;
  seconds: number;
  completed: boolean;
  updatedAt: string;
};

export type Submission = {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  fileName: string;
  fileUrl: string;
  kind: AssignmentKind;
  note: string;
  status: "submitted" | "graded";
  score: number | null;
  comment: string;
  gradedBy: string | null;
  gradedByName: string | null;
  gradedAt: string | null;
  createdAt: string;
};

export type Distribution = {
  id: string;
  teacherId: string;
  teacherName: string;
  targetType: "class" | "students";
  className: string;
  studentNames: string[];
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  note: string;
  createdAt: string;
};

export type KnowledgeDoc = {
  id: string;
  title: string;
  category: string;
  source: string;
  content: string;
};

export type Log = {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  targetName: string;
  detail: string;
  result: "完成" | "通过" | "驳回" | "失败";
  at: string;
};

export type Database = {
  accounts: Account[];
  courses: Course[];
  progress: Progress[];
  submissions: Submission[];
  distributions: Distribution[];
  knowledge: KnowledgeDoc[];
  logs: Log[];
};
