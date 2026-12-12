// 竞赛平台的领域模型。
// 竞赛对象关联本系统的 user_id / account，但使用独立的登录令牌，不与其他系统共用会话。
// 队伍权限由当前关系决定：队长、成员、第一/第二指导老师、已核验且两级指派的专家。

export type Role = "super_admin" | "school_admin" | "advisor" | "expert" | "student";

export type CompetitionStatus = "draft" | "registration" | "running" | "closed" | "ended";

export type TrackKind = "works" | "answers";

export type TrackQuestion = {
  no: number;
  title: string;
  maxScore: number;
};

export type Track = {
  id: string;
  name: string;
  kind: TrackKind;
  description: string;
  questions: TrackQuestion[];
};

export type Award = {
  teamId: string;
  teamName: string;
  schoolName: string;
  rank: number;
  award: string;
  score: number;
};

export type Competition = {
  id: string;
  title: string;
  shortName: string;
  organizer: string;
  stage: "初赛" | "决赛";
  parentId: string | null;
  status: CompetitionStatus;
  description: string;
  tracks: Track[];
  groups: string[];
  registration: { start: string; end: string };
  submission: { start: string; end: string };
  rules: string[];
  rankingPublished: boolean;
  awards: Award[];
  createdAt: string;
};

export type TeamStatus = "pending_school_review" | "active" | "rejected";

export type Team = {
  id: string;
  competitionId: string;
  name: string;
  schoolId: string;
  schoolName: string;
  trackId: string;
  group: string;
  status: TeamStatus;
  captainId: string;
  memberIds: string[];
  primaryAdvisorId: string | null;
  secondaryAdvisorId: string | null;
  createdBy: { id: string; name: string; role: Role };
  createdAt: string;
  review: {
    decision: "approved" | "rejected";
    by: string;
    byName: string;
    byRole: Role;
    reason: string;
    at: string;
    basis: string;
  } | null;
  frozen: boolean;
  frozenAt: string | null;
  frozenReason: string | null;
  advancement: { fromCompetitionId: string; at: string } | null;
};

export type JoinRequest = {
  id: string;
  teamId: string;
  studentId: string;
  studentName: string;
  direction: "invite" | "apply";
  status: "pending" | "accepted" | "rejected";
  createdBy: { id: string; name: string };
  createdAt: string;
};

export type Submission = {
  id: string;
  teamId: string;
  competitionId: string;
  kind: "zip" | "answer";
  trackId: string;
  questionNo: number | null;
  fileName: string;
  fileSizeMb: number;
  fileUrl: string;
  status: "draft" | "submitted";
  uploadedBy: string;
  uploadedByName: string;
  updatedAt: string;
  submittedAt: string | null;
};

type GradeHistory = { at: string; by: string; total: number; comment: string };

export type Grade = {
  id: string;
  competitionId: string;
  teamId: string;
  trackId: string;
  reviewerId: string;
  reviewerName: string;
  items: { no: number; score: number }[];
  total: number;
  comment: string;
  updatedAt: string;
  history: GradeHistory[];
};

export type ExpertAppointment = {
  expertId: string;
  expertName: string;
  competitionId: string;
  appointedBy: string;
  appointedAt: string;
};

export type TeamAssignment = {
  expertId: string;
  expertName: string;
  competitionId: string;
  teamId: string;
  appointedBy: string;
  appointedAt: string;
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
  questionIds: string[];
};

export type Account = {
  id: string;
  account: string;
  name: string;
  role: Role;
  title: string;
  schoolId: string | null;
  schoolName: string | null;
  department: string;
  studentNo?: string;
  qualification: { school: boolean; expert: "valid" | "pending" | "missing"; advisor: boolean };
  password: string;
};

export type OperationLog = {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetName: string;
  detail: string;
  result: "通过" | "驳回" | "完成" | "失败";
  at: string;
};

export type Database = {
  accounts: Account[];
  competitions: Competition[];
  teams: Team[];
  joinRequests: JoinRequest[];
  submissions: Submission[];
  grades: Grade[];
  appointments: ExpertAppointment[];
  assignments: TeamAssignment[];
  questions: Question[];
  papers: Paper[];
  logs: OperationLog[];
};
