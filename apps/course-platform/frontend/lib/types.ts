export type Role = "admin" | "teacher" | "student";
export type CourseKind = "general" | "vocational" | "undergraduate";
export type CourseStatus = "draft" | "published" | "archived";

export type SessionUser = {
  id: string;
  account: string;
  name: string;
  role: Role;
  title: string;
  department: string;
  schoolName: string;
  studentNo: string | null;
  email: string;
};

export type Lesson = {
  id: string;
  title: string;
  kind: "video" | "doc" | "link";
  source: "local" | "nas" | "oss";
  videoUrl: string;
  duration: number;
  summary: string;
  sizeMb: number;
  fileName: string;
};

export type Chapter = { id: string; title: string; summary: string; lessons: Lesson[] };

export type Assignment = {
  id: string;
  courseId: string;
  title: string;
  kind: "report" | "code";
  description: string;
  dueAt: string;
  maxScore: number;
};

export type ClassRow = {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  courseKind: CourseKind;
  teacherName: string;
  term: string;
  inviteCode: string;
  studentCount: number;
  students: { id: string; name: string; studentNo: string; department: string; completed: number; total: number; percent: number }[];
  pendingGrade: number;
};

export type CourseSummary = {
  id: string;
  title: string;
  kind: CourseKind;
  status: CourseStatus;
  code: string;
  teacherId: string;
  teacherName: string;
  description: string;
  objectives: string[];
  credit: number;
  hours: number;
  coverTone: string;
  createdAt: string;
  chapterList: { id: string; title: string; summary: string; lessons: number }[];
  assignmentList: Assignment[];
  chapters: number;
  lessons: number;
  assignments: number;
  classes: number;
  students: number;
  myProgress: { completed: number; total: number; percent: number } | null;
  enrolled: boolean | null;
};

export type SubmissionRow = {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  fileName: string;
  fileUrl: string;
  kind: "report" | "code";
  note: string;
  status: "submitted" | "graded";
  score: number | null;
  comment: string;
  gradedByName: string | null;
  gradedAt: string | null;
  createdAt: string;
  assignmentTitle: string;
  courseTitle: string;
  maxScore: number;
};

export type AssignmentRow = Assignment & {
  courseTitle: string;
  courseKind: CourseKind;
  submissionCount: number;
  pendingCount: number;
  mySubmission: SubmissionRow | null;
};

export type CourseDetail = {
  course: {
    id: string;
    title: string;
    kind: CourseKind;
    status: CourseStatus;
    code: string;
    teacherId: string;
    teacherName: string;
    teacherTitle: string;
    teacherDepartment: string;
    description: string;
    objectives: string[];
    credit: number;
    hours: number;
    coverTone: string;
    createdAt: string;
    chapters: Chapter[];
    assignments: Assignment[];
    classes: { id: string; name: string; term: string; inviteCode: string; studentIds: string[] }[];
  };
  stats: { chapters: number; lessons: number; assignments: number; classes: number; students: number };
  canManage: boolean;
  enrolled: boolean;
  myClasses: { id: string; name: string; term: string }[];
  myProgress: { completed: number; total: number; percent: number } | null;
  progressRecords: { lessonId: string; seconds: number; completed: boolean; updatedAt: string }[];
  mySubmissions: SubmissionRow[];
  reviewQueue: SubmissionRow[];
  roster: { id: string; name: string; studentNo: string; department: string; className: string; completed: number; total: number; percent: number }[];
  distributions: DistributionRow[];
};

export type DistributionRow = {
  id: string;
  teacherName: string;
  targetType: "class" | "students";
  className: string;
  studentNames: string[];
  lessonTitle: string;
  courseId: string;
  note: string;
  createdAt: string;
};

export type KnowledgeDoc = { id: string; title: string; category: string; source: string; content: string };

export type LogRow = {
  id: string;
  actorName: string;
  actorRole: Role;
  action: string;
  targetName: string;
  detail: string;
  result: string;
  at: string;
};

export type DashboardData = {
  user: SessionUser;
  stats: {
    courses: number;
    published: number;
    draft: number;
    classes: number;
    students: number | null;
    pendingGrade: number;
    avgScore: number | null;
  };
  courses: CourseSummary[];
  tasks: { tone: "blue" | "amber" | "rose" | "green"; title: string; hint: string; href: string }[];
  submissions: { id: string; studentName: string; assignmentTitle: string; courseTitle: string; createdAt: string }[];
  logs: LogRow[];
};

export const KIND_LABELS: Record<CourseKind, string> = {
  general: "通识课",
  vocational: "高职专业课",
  undergraduate: "本科专业课"
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: "平台管理员",
  teacher: "教师",
  student: "学生"
};

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  draft: "草稿",
  published: "已发布",
  archived: "已归档"
};
