/**
 * 用户与权限中心 HTTP 入口。
 *
 * 独立登录域：账号状态、学校身份与六类授权身份（grant）分层保存。
 * 写操作统一经过 authenticate → 账号状态 → 授权身份 → 数据范围校验，
 * 通过后落库并写入操作日志，避免“管理流程绕过业务边界”。
 */
import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { getDb, persist } from "./store.js";
import type {
  AccountStatus,
  Database,
  GrantType,
  OperationLog,
  Qualification,
  RoleGrant,
  SessionUser,
  UserRecord
} from "./types.js";
import { GRANT_LABELS, GRANT_TYPES, STATUS_LABELS } from "./types.js";

const app = express();
const port = Number(process.env.PORT || 4101);

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// 演示环境使用内存会话；正式实现应换成带过期时间的签名令牌。
const sessions = new Map<string, string>();

type Permission =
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

const PERMISSIONS: Record<GrantType, Permission[]> = {
  platform_admin: [
    "overview:read",
    "user:read",
    "user:create",
    "user:update",
    "user:status",
    "grant:write",
    "verify:school",
    "verify:qualification",
    "school:write",
    "quota:write",
    "log:read",
    "request:decide"
  ],
  school_admin: ["overview:read", "user:read", "school:read", "request:create"],
  teaching_teacher: ["overview:read", "user:read", "request:create"],
  competition_advisor: ["user:read", "request:create"],
  competition_expert: [],
  student: ["overview:read"]
};

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "user-management" }));

app.post("/api/auth/login", async (req, res) => {
  const db = getDb();
  const account = String(req.body?.account || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const user = db.users.find(
    (item) => item.account.toLowerCase() === account || item.email.toLowerCase() === account
  );
  if (!user) return res.status(401).json({ error: "账号不存在" });
  if (user.password !== password) return res.status(401).json({ error: "密码不正确" });
  if (user.status === "disabled") return res.status(403).json({ error: "账号已停用，请联系平台管理员" });
  user.lastLoginAt = new Date().toISOString();
  const token = randomUUID();
  sessions.set(token, user.id);
  await persist();
  res.json({ token, user: toSessionUser(db, user) });
});

app.get("/api/auth/session", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  res.json({ user: auth.session, permissions: permissionsOf(auth.user) });
});

app.post("/api/auth/logout", (req, res) => {
  const token = bearer(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

app.get("/api/catalog", (_req, res) => {
  res.json({
    grants: GRANT_TYPES.map((type) => ({
      type,
      label: GRANT_LABELS[type],
      requiresVerification: needsVerify(type),
      description: GRANT_DESCRIPTIONS[type]
    })),
    statuses: (["active", "pending", "disabled"] as AccountStatus[]).map((status) => ({
      status,
      label: STATUS_LABELS[status]
    }))
  });
});

app.get("/api/overview", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const scoped = scopedUsers(db, auth.user);

  const byGrant = GRANT_TYPES.map((type) => ({
    type,
    label: GRANT_LABELS[type],
    count: scoped.filter((user) => user.grants.some((grant) => grant.type === type)).length
  }));

  const pendingVerification = scoped.filter(
    (user) => user.status === "pending" || user.grants.some((grant) => grant.qualification === "pending")
  );
  const storageUsed = scoped.reduce((sum, user) => sum + user.quota.usedStorageGb, 0);
  const storageTotal = scoped.reduce((sum, user) => sum + user.quota.storageGb, 0);
  const computeUsed = scoped.reduce((sum, user) => sum + user.quota.usedComputeHours, 0);
  const computeTotal = scoped.reduce((sum, user) => sum + user.quota.computeHours, 0);
  const online = scoped.filter((user) => {
    if (!user.lastLoginAt) return false;
    return Date.now() - new Date(user.lastLoginAt).getTime() < 24 * 60 * 60 * 1000;
  }).length;

  // GPU 指标属于演示数据，按时间小幅波动，便于观察面板刷新效果。
  const tick = Math.floor(Date.now() / 5000);
  const gpus = [0, 1, 2, 3].map((index) => ({
    name: `GPU-${index}`,
    util: Math.min(96, 38 + ((tick + index * 7) % 46)),
    memory: Math.min(94, 52 + ((tick + index * 5) % 34))
  }));

  res.json({
    scopeLabel: scopeLabel(auth.user),
    stats: {
      total: scoped.length,
      active: scoped.filter((user) => user.status === "active").length,
      pending: scoped.filter((user) => user.status === "pending").length,
      disabled: scoped.filter((user) => user.status === "disabled").length,
      online,
      schools: new Set(scoped.map((user) => user.schoolId).filter(Boolean)).size,
      storageUsed,
      storageTotal,
      computeUsed,
      computeTotal
    },
    byGrant,
    health: {
      gpus,
      storage: { used: storageUsed, total: storageTotal },
      compute: { used: computeUsed, total: computeTotal },
      services: [
        { name: "统一认证", status: "正常", latency: "12 ms" },
        { name: "用户目录", status: "正常", latency: "8 ms" },
        { name: "对象存储", status: "正常", latency: "31 ms" },
        { name: "模型推理网关", status: "正常", latency: "46 ms" }
      ]
    },
    pendingVerification: pendingVerification.slice(0, 8).map((user) => ({
      id: user.id,
      name: user.name,
      account: user.account,
      schoolName: schoolName(db, user.schoolId),
      status: user.status,
      grants: user.grants.filter((grant) => grant.qualification === "pending").map((grant) => grant.type)
    })),
    requests: db.requests
      .filter((request) => request.status === "pending" && permissionsOf(auth.user).includes("request:decide"))
      .slice(0, 4),
    logs: scopedLogs(db, auth.user).slice(0, 6)
  });
});

app.get("/api/users", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("user:read")) {
    return res.status(403).json({ error: "当前身份不能查看用户目录" });
  }
  const db = getDb();
  const query = String(req.query.q || "").trim().toLowerCase();
  const status = String(req.query.status || "all");
  const grant = String(req.query.grant || "all");
  const school = String(req.query.school || "all");

  const rows = scopedUsers(db, auth.user)
    .filter(
      (user) =>
        !query ||
        [user.name, user.account, user.email, user.department, schoolName(db, user.schoolId)]
          .some((value) => String(value).toLowerCase().includes(query))
    )
    .filter((user) => status === "all" || user.status === status)
    .filter((user) => grant === "all" || user.grants.some((item) => item.type === grant))
    .filter((user) => school === "all" || user.schoolId === school)
    .map((user) => ({
      id: user.id,
      account: user.account,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      schoolId: user.schoolId,
      schoolName: schoolName(db, user.schoolId),
      schoolVerified: Boolean(user.schoolVerifiedAt),
      schoolVerifiedAt: user.schoolVerifiedAt,
      department: user.department,
      title: user.title,
      studentNo: user.studentNo,
      staffNo: user.staffNo,
      grants: user.grants.map((item) => ({ ...item, label: GRANT_LABELS[item.type] })),
      quota: user.quota,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    }));

  res.json({
    total: rows.length,
    users: rows,
    summary: {
      active: rows.filter((user) => user.status === "active").length,
      pending: rows.filter((user) => user.status === "pending").length,
      disabled: rows.filter((user) => user.status === "disabled").length
    }
  });
});

app.post("/api/users", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("user:create")) {
    return res.status(403).json({ error: "只有平台管理员可以创建账号" });
  }
  const db = getDb();
  const name = String(req.body?.name || "").trim();
  const account = String(req.body?.account || "").trim();
  const email = String(req.body?.email || "").trim();
  if (!name || !account || !email.includes("@")) {
    return res.status(400).json({ error: "姓名、账号和有效邮箱为必填项" });
  }
  if (db.users.some((user) => user.account.toLowerCase() === account.toLowerCase())) {
    return res.status(409).json({ error: "账号已存在" });
  }
  if (db.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: "邮箱已被占用" });
  }
  const schoolId = String(req.body?.schoolId || "") || null;
  if (schoolId && !db.schools.some((school) => school.id === schoolId)) {
    return res.status(400).json({ error: "学校不存在" });
  }
  const grantType = String(req.body?.grantType || "student") as GrantType;
  if (!GRANT_TYPES.includes(grantType)) return res.status(400).json({ error: "无效的业务身份" });

  const user: UserRecord = {
    id: `U-${1001 + db.users.length}`,
    account,
    name,
    email,
    phone: String(req.body?.phone || "").trim(),
    status: "pending",
    schoolId,
    schoolVerifiedAt: null,
    studentNo: grantType === "student" ? account : undefined,
    staffNo: grantType === "student" ? undefined : account,
    department: String(req.body?.department || "").trim(),
    title: String(req.body?.title || "").trim() || (grantType === "student" ? "学生" : "教师"),
    grants: [
      {
        type: grantType,
        qualification: needsVerify(grantType) || !schoolId ? "pending" : "valid",
        grantedAt: new Date().toISOString(),
        grantedBy: auth.user.name,
        note: "账号创建时授予"
      }
    ],
    quota: defaultQuota(grantType),
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
    password: String(req.body?.password || "123456")
  };
  db.users.unshift(user);
  addLog(db, {
    actor: auth.user,
    action: "创建账号",
    target: user,
    result: "完成",
    reason: "新建账号默认进入待核验状态"
  });
  await persist();
  res.status(201).json({ id: user.id });
});

app.patch("/api/users/:id", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("user:update")) {
    return res.status(403).json({ error: "当前身份不能修改账号资料" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });

  if (typeof req.body?.name === "string" && req.body.name.trim()) user.name = req.body.name.trim();
  if (typeof req.body?.email === "string" && req.body.email.includes("@")) user.email = req.body.email.trim();
  if (typeof req.body?.phone === "string") user.phone = req.body.phone;
  if (typeof req.body?.department === "string") user.department = req.body.department;
  if (typeof req.body?.title === "string") user.title = req.body.title;
  if (typeof req.body?.schoolId === "string" && req.body.schoolId !== user.schoolId) {
    if (req.body.schoolId && !db.schools.some((school) => school.id === req.body.schoolId)) {
      return res.status(400).json({ error: "学校不存在" });
    }
    // 换学校必须重新核验，不能沿用原学校的核验结果。
    user.schoolId = req.body.schoolId || null;
    user.schoolVerifiedAt = null;
    user.grants.forEach((grant) => {
      if (needsVerify(grant.type)) grant.qualification = "pending";
    });
  }
  addLog(db, { actor: auth.user, action: "更新账号资料", target: user, result: "完成" });
  await persist();
  res.json({ ok: true });
});

app.post("/api/users/:id/status", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("user:status")) {
    return res.status(403).json({ error: "只有平台管理员可以启用或停用账号" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  const status = String(req.body?.status || "") as AccountStatus;
  if (!["active", "pending", "disabled"].includes(status)) return res.status(400).json({ error: "无效状态" });
  if (status === "active" && (!user.schoolId || !user.schoolVerifiedAt)) {
    return res.status(409).json({ error: "学校身份未核验，不能启用账号" });
  }
  if (
    status === "active" &&
    user.grants.some((grant) => needsVerify(grant.type) && grant.qualification !== "valid")
  ) {
    return res.status(409).json({ error: "存在未核验的业务资格，不能启用账号" });
  }
  user.status = status;
  addLog(db, {
    actor: auth.user,
    action: status === "disabled" ? "停用账号" : status === "active" ? "启用账号" : "置为待核验",
    target: user,
    result: "完成",
    reason: String(req.body?.reason || "")
  });
  await persist();
  res.json({ ok: true });
});

app.post("/api/users/:id/verify-school", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("verify:school")) {
    return res.status(403).json({ error: "学校身份核验由平台管理员执行，校管理员只能提交核验申请" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  if (!user.schoolId) return res.status(400).json({ error: "该账号没有绑定学校，需先维护学校归属" });
  const school = db.schools.find((item) => item.id === user.schoolId);
  if (!school) return res.status(400).json({ error: "学校配置不存在" });
  if (!school.verified) return res.status(409).json({ error: "学校资质尚未核验，不能核验个人学校身份" });

  user.schoolVerifiedAt = new Date().toISOString();
  const studentGrant = user.grants.find((grant) => grant.type === "student");
  if (studentGrant && studentGrant.qualification !== "valid") {
    studentGrant.qualification = "valid";
    studentGrant.verifiedAt = user.schoolVerifiedAt;
    studentGrant.verifiedBy = auth.user.name;
  }
  if (user.status === "pending" && !user.grants.some((grant) => needsVerify(grant.type) && grant.qualification !== "valid")) {
    user.status = "active";
  }
  addLog(db, {
    actor: auth.user,
    action: "核验学校身份",
    target: user,
    result: "通过",
    reason: String(req.body?.reason || "学号/工号与学校名册一致")
  });
  await persist();
  res.json({ ok: true });
});

app.post("/api/users/:id/grants", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("grant:write")) {
    return res.status(403).json({ error: "角色授权由平台管理员执行" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  const type = String(req.body?.type || "") as GrantType;
  if (!GRANT_TYPES.includes(type)) return res.status(400).json({ error: "无效的业务身份" });
  if (user.grants.some((grant) => grant.type === type)) return res.status(409).json({ error: "该身份已授予" });
  if (needsVerify(type) && !user.schoolId && type !== "competition_expert") {
    return res.status(409).json({ error: "该身份需要先绑定并核验学校" });
  }
  if (type === "student" && !user.studentNo) return res.status(409).json({ error: "学生身份需要学号" });
  if (type === "student" && !user.schoolVerifiedAt) {
    return res.status(409).json({ error: "学校身份未核验，不能授予学生身份" });
  }
  const grant: RoleGrant = {
    type,
    qualification: needsVerify(type) ? "pending" : user.schoolId && !user.schoolVerifiedAt ? "pending" : "valid",
    grantedAt: new Date().toISOString(),
    grantedBy: auth.user.name,
    note: String(req.body?.note || "")
  };
  user.grants.push(grant);
  // 新增需要核验的身份时，账号回到待核验，避免带着未核验资格继续操作。
  if (needsVerify(type)) user.status = "pending";
  addLog(db, { actor: auth.user, action: `授予${GRANT_LABELS[type]}身份`, target: user, result: "完成", reason: grant.note });
  await persist();
  res.json({ ok: true });
});

app.patch("/api/users/:id/grants/:type", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("verify:qualification")) {
    return res.status(403).json({ error: "资格核验由平台管理员执行" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  const grant = user.grants.find((item) => item.type === req.params.type);
  if (!grant) return res.status(404).json({ error: "该身份未授予" });
  const qualification = String(req.body?.qualification || "") as Qualification;
  if (!["valid", "pending", "invalid"].includes(qualification)) {
    return res.status(400).json({ error: "无效的核验结果" });
  }
  if (qualification === "valid" && grant.type !== "competition_expert" && !user.schoolVerifiedAt) {
    return res.status(409).json({ error: "学校身份未核验，不能核验业务资格" });
  }
  grant.qualification = qualification;
  grant.verifiedAt = qualification === "valid" ? new Date().toISOString() : undefined;
  grant.verifiedBy = qualification === "valid" ? auth.user.name : undefined;
  grant.note = String(req.body?.reason || grant.note || "");
  if (user.status === "pending" && !user.grants.some((item) => needsVerify(item.type) && item.qualification !== "valid")) {
    user.status = "active";
  }
  addLog(db, {
    actor: auth.user,
    action: `核验${GRANT_LABELS[grant.type]}资格`,
    target: user,
    result: qualification === "valid" ? "通过" : "驳回",
    reason: String(req.body?.reason || "")
  });
  await persist();
  res.json({ ok: true });
});

app.delete("/api/users/:id/grants/:type", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("grant:write")) {
    return res.status(403).json({ error: "角色授权由平台管理员执行" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  if (user.grants.length <= 1) {
    return res.status(409).json({ error: "至少保留一个业务身份，如需彻底移除请停用账号" });
  }
  const type = req.params.type as GrantType;
  const index = user.grants.findIndex((item) => item.type === type);
  if (index < 0) return res.status(404).json({ error: "该身份未授予" });
  user.grants.splice(index, 1);
  addLog(db, {
    actor: auth.user,
    action: `撤销${GRANT_LABELS[type]}身份`,
    target: user,
    result: "完成",
    reason: String(req.body?.reason || "")
  });
  await persist();
  res.json({ ok: true });
});

app.patch("/api/users/:id/quota", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("quota:write")) {
    return res.status(403).json({ error: "只有平台管理员可以分配算力与存储配额" });
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  const computeHours = Number(req.body?.computeHours);
  const storageGb = Number(req.body?.storageGb);
  if (!Number.isFinite(computeHours) || computeHours < 0 || !Number.isFinite(storageGb) || storageGb < 0) {
    return res.status(400).json({ error: "配额必须是非负数字" });
  }
  if (computeHours < user.quota.usedComputeHours || storageGb < user.quota.usedStorageGb) {
    return res.status(409).json({ error: "新配额不能低于已使用量" });
  }
  user.quota.computeHours = computeHours;
  user.quota.storageGb = storageGb;
  addLog(db, {
    actor: auth.user,
    action: "调整算力与存储配额",
    target: user,
    result: "完成",
    reason: `算力 ${computeHours} 小时 / 存储 ${storageGb} GB`
  });
  await persist();
  res.json({ ok: true });
});

app.get("/api/schools", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const canReadAll =
    permissionsOf(auth.user).includes("school:write") || permissionsOf(auth.user).includes("school:read");
  const rows = canReadAll ? db.schools : db.schools.filter((school) => school.id === auth.user.schoolId);
  res.json({
    schools: rows.map((school) => ({
      ...school,
      users: db.users.filter((user) => user.schoolId === school.id).length,
      students: db.users.filter(
        (user) => user.schoolId === school.id && user.grants.some((grant) => grant.type === "student")
      ).length,
      pending: db.users.filter((user) => user.schoolId === school.id && user.status === "pending").length
    }))
  });
});

app.post("/api/schools", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("school:write")) {
    return res.status(403).json({ error: "学校配置由平台管理员维护" });
  }
  const db = getDb();
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "学校名称必填" });
  if (db.schools.some((school) => school.name === name)) return res.status(409).json({ error: "学校已存在" });
  const school = {
    id: `SCH-${randomUUID().slice(0, 4).toUpperCase()}`,
    name,
    type: String(req.body?.type || "本科") as "本科" | "高职",
    city: String(req.body?.city || ""),
    verified: false,
    contact: String(req.body?.contact || ""),
    createdAt: new Date().toISOString().slice(0, 10)
  };
  db.schools.push(school);
  addLog(db, { actor: auth.user, action: "新增学校", targetName: name, result: "完成" });
  await persist();
  res.status(201).json(school);
});

app.patch("/api/schools/:id", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("school:write")) {
    return res.status(403).json({ error: "学校配置由平台管理员维护" });
  }
  const db = getDb();
  const school = db.schools.find((item) => item.id === req.params.id);
  if (!school) return res.status(404).json({ error: "学校不存在" });
  if (typeof req.body?.verified === "boolean") school.verified = req.body.verified;
  if (typeof req.body?.contact === "string") school.contact = req.body.contact;
  if (typeof req.body?.city === "string") school.city = req.body.city;
  addLog(db, {
    actor: auth.user,
    action: school.verified ? "核验学校资质" : "更新学校配置",
    targetName: school.name,
    result: "完成"
  });
  await persist();
  res.json({ ok: true });
});

app.get("/api/logs", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const scoped = scopedLogs(db, auth.user);
  const limit = Math.min(200, Number(req.query.limit || 60));
  res.json({ logs: scoped.slice(0, limit) });
});

app.get("/api/requests", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const canDecide = permissionsOf(auth.user).includes("request:decide");
  const rows = canDecide
    ? db.requests
    : db.requests.filter((item) => item.requesterId === auth.user.id || item.targetId === auth.user.id);
  res.json({ requests: rows, canDecide });
});

app.post("/api/requests", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("request:create")) {
    return res.status(403).json({ error: "当前身份不能发起账号处置申请" });
  }
  const db = getDb();
  const target = db.users.find((user) => user.id === req.body?.targetId);
  if (!target) return res.status(404).json({ error: "目标账号不存在" });
  if (target.schoolId !== auth.user.schoolId) return res.status(403).json({ error: "只能对本校账号发起申请" });
  const action = String(req.body?.action || "disable");
  if (!["disable", "restore", "delete"].includes(action)) return res.status(400).json({ error: "无效的申请类型" });
  const reason = String(req.body?.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "请填写申请原因" });
  db.requests.unshift({
    id: `R-${randomUUID().slice(0, 6)}`,
    requesterId: auth.user.id,
    requesterName: auth.user.name,
    targetId: target.id,
    targetName: target.name,
    action: action as "disable" | "restore" | "delete",
    reason,
    status: "pending",
    createdAt: new Date().toISOString()
  });
  addLog(db, { actor: auth.user, action: "发起账号处置申请", target, result: "完成", reason });
  await persist();
  res.status(201).json({ ok: true });
});

app.post("/api/requests/:id/decide", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (!permissionsOf(auth.user).includes("request:decide")) {
    return res.status(403).json({ error: "账号处置申请由平台管理员审批" });
  }
  const db = getDb();
  const request = db.requests.find((item) => item.id === req.params.id);
  if (!request) return res.status(404).json({ error: "申请不存在" });
  if (request.status !== "pending") return res.status(409).json({ error: "该申请已处理" });
  const decision = String(req.body?.decision || "");
  if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ error: "无效的审批结果" });
  request.status = decision as "approved" | "rejected";
  request.decidedBy = auth.user.name;
  request.decidedAt = new Date().toISOString();
  if (decision === "approved") {
    const target = db.users.find((user) => user.id === request.targetId);
    if (target) {
      // 删除申请在演示环境中按停用处理，保留历史提交与成绩记录。
      target.status = request.action === "restore" ? "active" : "disabled";
    }
  }
  addLog(db, {
    actor: auth.user,
    action: decision === "approved" ? "批准账号处置申请" : "驳回账号处置申请",
    targetName: request.targetName,
    result: decision === "approved" ? "通过" : "驳回",
    reason: request.reason
  });
  await persist();
  res.json({ ok: true });
});

app.get("/api/permissions", (_req, res) => {
  res.json({
    matrix: [
      { action: "账号创建 / 停用 / 启用", platform_admin: "管理与审批", school_admin: "无", teaching_teacher: "提交处置申请", competition_advisor: "无", competition_expert: "无", student: "本人申请" },
      { action: "角色授权", platform_admin: "管理与核验", school_admin: "无", teaching_teacher: "无", competition_advisor: "无", competition_expert: "无", student: "无" },
      { action: "学校身份核验", platform_admin: "核验", school_admin: "提交核验申请", teaching_teacher: "无", competition_advisor: "无", competition_expert: "无", student: "本人资料" },
      { action: "竞赛专家资格核验", platform_admin: "核验", school_admin: "无", teaching_teacher: "无", competition_advisor: "无", competition_expert: "本人资格", student: "无" },
      { action: "算力 / 存储配额", platform_admin: "分配", school_admin: "无", teaching_teacher: "申请 / 使用", competition_advisor: "申请 / 使用", competition_expert: "使用", student: "使用" },
      { action: "用户目录查看", platform_admin: "全平台", school_admin: "本校", teaching_teacher: "本校学生", competition_advisor: "本校学生", competition_expert: "本人", student: "本人" }
    ]
  });
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`User management API: http://127.0.0.1:${port}`));

type AuthResult = { user: UserRecord; session: SessionUser };

const GRANT_DESCRIPTIONS: Record<GrantType, string> = {
  platform_admin: "平台级账号治理、学校配置、授权与配额",
  school_admin: "核验后仅在本校范围内承担资格审核",
  teaching_teacher: "管理授权课程与班级、批阅报告、分发资料",
  competition_advisor: "第一/第二指导老师，管理关联队伍队务",
  competition_expert: "资格核验 + 赛事指派 + 队伍指派后才可评审",
  student: "本人资源、课程任务与本人参赛队伍关系"
};

function bearer(req: express.Request): string | null {
  const header = String(req.headers.authorization || "");
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

function authenticate(req: express.Request, res: express.Response): AuthResult | null {
  const token = bearer(req);
  const userId = token ? sessions.get(token) : undefined;
  if (!token || !userId) {
    res.status(401).json({ error: "未登录或登录已过期" });
    return null;
  }
  const db = getDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user) {
    res.status(401).json({ error: "账号不存在" });
    return null;
  }
  if (user.status === "disabled") {
    res.status(403).json({ error: "账号已停用" });
    return null;
  }
  return { user, session: toSessionUser(db, user) };
}

function toSessionUser(db: Database, user: UserRecord): SessionUser {
  return {
    id: user.id,
    account: user.account,
    name: user.name,
    status: user.status,
    schoolId: user.schoolId,
    schoolName: schoolName(db, user.schoolId),
    schoolVerified: Boolean(user.schoolVerifiedAt),
    department: user.department,
    title: user.title,
    grants: user.grants,
    quota: user.quota,
    lastLoginAt: user.lastLoginAt
  };
}

function permissionsOf(user: UserRecord): Permission[] {
  const set = new Set<Permission>(["profile:read"]);
  for (const grant of user.grants) {
    // 只有核验通过的身份才会带来权限；待核验身份只保留本人资料查看。
    if (grant.qualification !== "valid") continue;
    for (const permission of PERMISSIONS[grant.type]) set.add(permission);
  }
  return [...set];
}

function needsVerify(type: GrantType): boolean {
  return type === "school_admin" || type === "competition_expert" || type === "student";
}

function scopedUsers(db: Database, user: UserRecord): UserRecord[] {
  const grants = user.grants.filter((grant) => grant.qualification === "valid").map((grant) => grant.type);
  if (grants.includes("platform_admin")) return db.users;
  if (grants.includes("school_admin")) {
    return db.users.filter((item) => item.schoolId === user.schoolId && item.id !== user.id);
  }
  if (grants.includes("teaching_teacher") || grants.includes("competition_advisor")) {
    // 教师与指导老师只能看到本校学生名单，且不含个人资源内容。
    return db.users.filter(
      (item) =>
        item.schoolId === user.schoolId &&
        item.grants.some((grant) => grant.type === "student")
    );
  }
  return db.users.filter((item) => item.id === user.id);
}

function scopedLogs(db: Database, user: UserRecord): OperationLog[] {
  const grants = user.grants.filter((grant) => grant.qualification === "valid").map((grant) => grant.type);
  if (grants.includes("platform_admin")) return [...db.logs].sort((a, b) => b.at.localeCompare(a.at));
  if (grants.includes("school_admin")) {
    const schoolUserIds = new Set(
      db.users.filter((item) => item.schoolId === user.schoolId).map((item) => item.id)
    );
    return db.logs
      .filter((log) => (log.targetId && schoolUserIds.has(log.targetId)) || schoolUserIds.has(log.actorId))
      .sort((a, b) => b.at.localeCompare(a.at));
  }
  return db.logs
    .filter((log) => log.actorId === user.id || log.targetId === user.id)
    .sort((a, b) => b.at.localeCompare(a.at));
}

function schoolName(db: Database, schoolId: string | null): string | null {
  if (!schoolId) return null;
  return db.schools.find((school) => school.id === schoolId)?.name ?? null;
}

function scopeLabel(user: UserRecord): string {
  const grants = user.grants.filter((grant) => grant.qualification === "valid").map((grant) => grant.type);
  if (grants.includes("platform_admin")) return "全平台";
  if (grants.includes("school_admin")) return "本校";
  if (grants.includes("teaching_teacher") || grants.includes("competition_advisor")) return "本校学生";
  return "本人";
}

function defaultQuota(type: GrantType) {
  switch (type) {
    case "platform_admin":
      return { computeHours: 200, storageGb: 500, usedComputeHours: 0, usedStorageGb: 0 };
    case "school_admin":
      return { computeHours: 40, storageGb: 100, usedComputeHours: 0, usedStorageGb: 0 };
    case "competition_expert":
      return { computeHours: 40, storageGb: 100, usedComputeHours: 0, usedStorageGb: 0 };
    case "student":
      return { computeHours: 30, storageGb: 60, usedComputeHours: 0, usedStorageGb: 0 };
    default:
      return { computeHours: 120, storageGb: 300, usedComputeHours: 0, usedStorageGb: 0 };
  }
}

function addLog(
  db: Database,
  input: {
    actor: UserRecord;
    action: string;
    target?: UserRecord;
    targetName?: string;
    result: OperationLog["result"];
    reason?: string;
  }
) {
  db.logs.unshift({
    id: `L-${randomUUID().slice(0, 6)}`,
    actorId: input.actor.id,
    actorName: input.actor.name,
    action: input.action,
    targetId: input.target?.id,
    targetName: input.target?.name ?? input.targetName,
    result: input.result,
    reason: input.reason,
    at: new Date().toISOString()
  });
}
