export type Role = "super_admin" | "school_admin" | "advisor" | "expert" | "student";

export type SessionUser = {
  id: string;
  account: string;
  name: string;
  role: Role;
  title: string;
  schoolId: string | null;
  schoolName: string | null;
  department: string;
  qualification: { school: boolean; expert: "valid" | "pending" | "missing"; advisor: boolean };
};

export type TrackQuestion = { no: number; title: string; maxScore: number };
export type Track = { id: string; name: string; kind: "works" | "answers"; description: string; questions: TrackQuestion[] };

export type Award = { teamId: string; teamName: string; schoolName: string; rank: number; award: string; score: number };

export type Competition = {
  id: string;
  title: string;
  shortName: string;
  organizer: string;
  stage: "初赛" | "决赛";
  parentId: string | null;
  status: "draft" | "registration" | "running" | "closed" | "ended";
  description: string;
  tracks: Track[];
  groups: string[];
  registration: { start: string; end: string };
  submission: { start: string; end: string };
  rules: string[];
  rankingPublished: boolean;
  awards: Award[];
  createdAt: string;
  teamCount?: number;
  submittedCount?: number;
  gradedCount?: number;
  myTeams?: string[];
  teams?: number;
  tracksCount?: number;
  registrationEnd?: string;
  submissionEnd?: string;
};

export type TeamRow = {
  id: string;
  name: string;
  competitionId: string;
  competitionName: string;
  stage: "初赛" | "决赛";
  schoolId: string;
  schoolName: string;
  trackId: string;
  trackName: string;
  trackKind: "works" | "answers";
  group: string;
  status: "pending_school_review" | "active" | "rejected";
  captainName: string;
  memberCount: number;
  submittedCount: number;
  draftCount: number;
  frozen: boolean;
  frozenReason: string | null;
  score: number | null;
  review: {
    decision: "approved" | "rejected";
    by: string;
    byName: string;
    byRole: Role;
    reason: string;
    at: string;
    basis: string;
  } | null;
  advancement?: { fromCompetitionId: string; at: string } | null;
};

export type SubmissionRow = {
  id: string;
  kind: "zip" | "answer";
  questionNo: number | null;
  fileName: string;
  fileSizeMb: number;
  fileUrl: string;
  status: "draft" | "submitted";
  uploadedByName: string;
  updatedAt: string;
  submittedAt: string | null;
};

export type TeamDetail = TeamRow & {
  captainId: string;
  members: { id: string; name: string; studentNo: string; department: string }[];
  primaryAdvisor: { id: string; name: string; schoolName: string } | null;
  secondaryAdvisor: { id: string; name: string; schoolName: string } | null;
  createdAt: string;
  createdBy: { id: string; name: string; role: Role };
  frozenAt: string | null;
  advancement: { fromCompetitionId: string; at: string } | null;
  joinRequests: { id: string; studentName: string; direction: "invite" | "apply"; createdBy: { id: string; name: string }; createdAt: string }[];
  trackQuestions: TrackQuestion[];
  grade: { total: number; items: { no: number; score: number }[]; comment: string; reviewerName: string; updatedAt: string } | null;
  submissions: SubmissionRow[];
};

export type QueueItem = {
  teamId: string;
  teamName: string;
  competitionId: string;
  competitionName: string;
  schoolName: string;
  trackId: string;
  trackName: string;
  questions: TrackQuestion[];
  submittedCount: number;
  submissions: { id: string; kind: "zip" | "answer"; questionNo: number | null; fileName: string; fileSizeMb: number; fileUrl: string; submittedAt: string | null }[];
  existingGrade: { total: number; items: { no: number; score: number }[]; comment: string; updatedAt: string; reviewerName: string } | null;
  conflict: string | null;
};

export type ResultRow = TeamRow & {
  grade: { total: number; reviewerName: string; updatedAt: string; comment: string } | null;
  awarded: Award | null;
};

export type DashboardData = {
  user: SessionUser;
  stats: {
    competitions: number;
    teams: number;
    myTeams: number;
    pendingReview: number;
    reviewQueue: number;
    graded: number;
    draftCompetitions: number;
  };
  competitions: {
    id: string;
    title: string;
    shortName: string;
    stage: "初赛" | "决赛";
    status: Competition["status"];
    tracks: number;
    registrationEnd: string;
    submissionEnd: string;
    teams: number;
    rankingPublished: boolean;
  }[];
  pendingReview: TeamRow[];
  reviewQueue: QueueItem[];
  joinRequests: { id: string; teamId: string; teamName: string; studentName: string; direction: "invite" | "apply"; createdBy: { id: string; name: string }; createdAt: string }[];
  logs: LogRow[];
  tasks: { tone: "blue" | "amber" | "rose" | "green"; title: string; hint: string; href: string }[];
};

export type LogRow = {
  id: string;
  actorName: string;
  action: string;
  targetName: string;
  detail: string;
  result: "通过" | "驳回" | "完成" | "失败";
  at: string;
};

export type Question = {
  id: string;
  bank: string;
  type: "single" | "multiple" | "blank" | "code";
  stem: string;
  options: string[];
  answer: string;
  analysis: string;
  difficulty: "基础" | "进阶" | "挑战";
};

export type Paper = {
  id: string;
  title: string;
  competitionId: string | null;
  duration: number;
  totalScore: number;
  questions: { id: string; bank: string; type: Question["type"]; stem: string; options: string[] }[];
};

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "平台管理员",
  school_admin: "校管理员",
  advisor: "指导老师",
  expert: "评审专家",
  student: "学生"
};

export const STATUS_LABELS: Record<TeamRow["status"], string> = {
  pending_school_review: "待校审",
  active: "可参赛",
  rejected: "已退回"
};

export const COMPETITION_STATUS_LABELS: Record<Competition["status"], string> = {
  draft: "草稿",
  registration: "报名中",
  running: "进行中",
  closed: "报名关闭",
  ended: "已结束"
};
