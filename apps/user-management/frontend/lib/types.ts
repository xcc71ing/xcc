export type GrantType =
  | "platform_admin"
  | "school_admin"
  | "teaching_teacher"
  | "competition_advisor"
  | "competition_expert"
  | "student";

export type RoleGrant = {
  type: GrantType;
  qualification: "valid" | "pending" | "invalid";
  grantedAt: string;
  grantedBy: string;
  verifiedAt?: string;
  verifiedBy?: string;
  note?: string;
};

export type Quota = {
  computeHours: number;
  storageGb: number;
  usedComputeHours: number;
  usedStorageGb: number;
};

export type SessionUser = {
  id: string;
  account: string;
  name: string;
  status: "active" | "pending" | "disabled";
  schoolId: string | null;
  schoolName: string | null;
  schoolVerified: boolean;
  department: string;
  title: string;
  grants: (RoleGrant & { label?: string })[];
  quota: Quota;
  lastLoginAt: string | null;
};

export type UserRow = {
  id: string;
  account: string;
  name: string;
  email: string;
  phone: string;
  status: "active" | "pending" | "disabled";
  schoolId: string | null;
  schoolName: string | null;
  schoolVerified: boolean;
  schoolVerifiedAt: string | null;
  department: string;
  title: string;
  studentNo?: string;
  staffNo?: string;
  grants: (RoleGrant & { label: string })[];
  quota: Quota;
  createdAt: string;
  lastLoginAt: string | null;
};

export type OverviewData = {
  scopeLabel: string;
  stats: {
    total: number;
    active: number;
    pending: number;
    disabled: number;
    online: number;
    schools: number;
    storageUsed: number;
    storageTotal: number;
    computeUsed: number;
    computeTotal: number;
  };
  byGrant: { type: GrantType; label: string; count: number }[];
  health: {
    gpus: { name: string; util: number; memory: number }[];
    storage: { used: number; total: number };
    compute: { used: number; total: number };
    services: { name: string; status: string; latency: string }[];
  };
  pendingVerification: {
    id: string;
    name: string;
    account: string;
    schoolName: string | null;
    status: string;
    grants: GrantType[];
  }[];
  requests: ApprovalRequest[];
  logs: OperationLog[];
};

export type ApprovalRequest = {
  id: string;
  requesterId: string;
  requesterName: string;
  targetId: string;
  targetName: string;
  action: "disable" | "restore" | "delete";
  reason: string;
  status: "pending" | "approved" | "rejected";
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
};

export type OperationLog = {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetId?: string;
  targetName?: string;
  result: "通过" | "驳回" | "完成" | "失败";
  reason?: string;
  at: string;
};

export type SchoolRow = {
  id: string;
  name: string;
  type: "本科" | "高职";
  city: string;
  verified: boolean;
  contact: string;
  createdAt: string;
  users: number;
  students: number;
  pending: number;
};

export type Permission =
  | "overview:read"
  | "user:read"
  | "user:create"
  | "user:update"
  | "user:status"
  | "grant:write"
  | "verify:school"
  | "verify:qualification"
  | "school:write"
  | "school:read"
  | "quota:write"
  | "log:read"
  | "request:create"
  | "request:decide"
  | "profile:read";

export const GRANT_LABELS: Record<GrantType, string> = {
  platform_admin: "平台管理员",
  school_admin: "校管理员",
  teaching_teacher: "教学教师",
  competition_advisor: "竞赛指导老师",
  competition_expert: "竞赛专家",
  student: "学生"
};

export const STATUS_LABELS: Record<SessionUser["status"], string> = {
  active: "正常",
  pending: "待核验",
  disabled: "已停用"
};
