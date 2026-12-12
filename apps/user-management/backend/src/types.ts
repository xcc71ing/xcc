// 用户管理系统的领域模型。
// 一个用户只有一条账号记录，但可以同时持有多个业务身份（六类授权身份）。
// 账号状态、学校身份、业务资格三者分开保存，任何一层不满足都会影响后续业务。

export type AccountStatus = "active" | "pending" | "disabled";

export type GrantType =
  | "platform_admin"
  | "school_admin"
  | "teaching_teacher"
  | "competition_advisor"
  | "competition_expert"
  | "student";

export type Qualification = "valid" | "pending" | "invalid";

export type RoleGrant = {
  type: GrantType;
  qualification: Qualification;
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

export type UserRecord = {
  id: string;
  account: string;
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  schoolId: string | null;
  schoolVerifiedAt: string | null;
  studentNo?: string;
  staffNo?: string;
  department: string;
  title: string;
  grants: RoleGrant[];
  quota: Quota;
  createdAt: string;
  lastLoginAt: string | null;
  password: string;
};

export type SchoolRecord = {
  id: string;
  name: string;
  type: "本科" | "高职";
  city: string;
  verified: boolean;
  contact: string;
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

export type Database = {
  users: UserRecord[];
  schools: SchoolRecord[];
  logs: OperationLog[];
  requests: ApprovalRequest[];
};

export type SessionUser = {
  id: string;
  account: string;
  name: string;
  status: AccountStatus;
  schoolId: string | null;
  schoolName: string | null;
  schoolVerified: boolean;
  department: string;
  title: string;
  grants: RoleGrant[];
  quota: Quota;
  lastLoginAt: string | null;
};

export const GRANT_LABELS: Record<GrantType, string> = {
  platform_admin: "平台管理员",
  school_admin: "校管理员",
  teaching_teacher: "教学教师",
  competition_advisor: "竞赛指导老师",
  competition_expert: "竞赛专家",
  student: "学生"
};

export const GRANT_TYPES: GrantType[] = [
  "platform_admin",
  "school_admin",
  "teaching_teacher",
  "competition_advisor",
  "competition_expert",
  "student"
];

export const STATUS_LABELS: Record<AccountStatus, string> = {
  active: "正常",
  pending: "待核验",
  disabled: "已停用"
};
