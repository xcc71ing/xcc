import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type UserRole = "platform_admin" | "school_admin" | "teacher" | "expert" | "student";
type UserStatus = "active" | "pending" | "disabled";

type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  school: string;
  department: string;
  schoolVerified: boolean;
  qualificationVerified: boolean;
  joinedAt: string;
  lastActive: string;
};

const app = express();
const port = Number(process.env.PORT || 4101);
const dataDir = path.join(process.cwd(), "data");
const dataFile = path.join(dataDir, "users.json");

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const seedUsers: UserRecord[] = [
  { id: "U-1001", name: "周明远", email: "zhou.my@platform.edu.cn", role: "platform_admin", status: "active", school: "平台中心", department: "平台治理部", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-08-02", lastActive: "刚刚" },
  { id: "U-1002", name: "李若岚", email: "li.rl@qiming.edu.cn", role: "school_admin", status: "active", school: "启明大学", department: "教务处", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-08-12", lastActive: "3 分钟前" },
  { id: "U-1003", name: "王启航", email: "wang.qh@qiming.edu.cn", role: "teacher", status: "active", school: "启明大学", department: "计算机学院", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-01", lastActive: "12 分钟前" },
  { id: "U-1004", name: "陈思齐", email: "chen.sq@qiming.edu.cn", role: "expert", status: "pending", school: "启明大学", department: "人工智能研究院", schoolVerified: true, qualificationVerified: false, joinedAt: "2025-10-06", lastActive: "昨天" },
  { id: "U-1005", name: "赵清禾", email: "zhao.qh@qiming.edu.cn", role: "student", status: "active", school: "启明大学", department: "软件工程 2024 级", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-08", lastActive: "8 分钟前" },
  { id: "U-1006", name: "孙一鸣", email: "sun.ym@qiming.edu.cn", role: "student", status: "active", school: "启明大学", department: "人工智能 2023 级", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-08", lastActive: "28 分钟前" },
  { id: "U-1007", name: "林知夏", email: "lin.zx@haitang.edu.cn", role: "teacher", status: "active", school: "海棠学院", department: "数据科学系", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-15", lastActive: "42 分钟前" },
  { id: "U-1008", name: "何嘉树", email: "he.js@haitang.edu.cn", role: "expert", status: "active", school: "海棠学院", department: "产业研究中心", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-10-01", lastActive: "2 小时前" },
  { id: "U-1009", name: "许安然", email: "xu.ar@haitang.edu.cn", role: "student", status: "pending", school: "海棠学院", department: "软件工程 2024 级", schoolVerified: false, qualificationVerified: false, joinedAt: "2025-12-08", lastActive: "1 小时前" },
  { id: "U-1010", name: "郭景铄", email: "guo.js@northstar.edu.cn", role: "school_admin", status: "active", school: "北辰职业技术学院", department: "实训中心", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-22", lastActive: "5 小时前" },
  { id: "U-1011", name: "沈书言", email: "shen.sy@northstar.edu.cn", role: "teacher", status: "disabled", school: "北辰职业技术学院", department: "智能制造学院", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-22", lastActive: "7 天前" },
  { id: "U-1012", name: "韩星野", email: "han.xy@northstar.edu.cn", role: "student", status: "active", school: "北辰职业技术学院", department: "智能制造 2023 级", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-09-25", lastActive: "20 分钟前" },
  { id: "U-1013", name: "宋予宁", email: "song.yn@qiming.edu.cn", role: "student", status: "active", school: "启明大学", department: "数字媒体 2024 级", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-10-03", lastActive: "18 分钟前" },
  { id: "U-1014", name: "陆维", email: "lu.wei@platform.edu.cn", role: "expert", status: "active", school: "平台中心", department: "赛事评审组", schoolVerified: true, qualificationVerified: true, joinedAt: "2025-08-28", lastActive: "9 分钟前" }
];

// 用户信息持久化在本地 JSON 中，便于原型重启后保留验收期间创建的账号。
let users = await loadUsers();
let audit = [
  { id: "A-3001", actor: "李若岚", action: "核验学生学校身份", target: "许安然", at: "09:42", tone: "green" },
  { id: "A-3002", actor: "周明远", action: "授予竞赛专家资格", target: "陆维", at: "09:18", tone: "blue" },
  { id: "A-3003", actor: "林知夏", action: "停用教师账号", target: "沈书言", at: "昨天 17:26", tone: "amber" }
];

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "user-management" }));

app.get("/api/overview", (_req, res) => {
  // 概览只在服务端聚合统计结果，避免前端逐条拉取全部用户后自行计算。
  const active = users.filter((user) => user.status === "active").length;
  const pending = users.filter((user) => user.status === "pending").length;
  const verified = users.filter((user) => user.schoolVerified && user.qualificationVerified).length;
  const byRole = Object.entries(users.reduce<Record<string, number>>((acc, user) => {
    acc[user.role] = (acc[user.role] || 0) + 1;
    return acc;
  }, {})).map(([role, count]) => ({ role, count }));

  res.json({
    stats: { total: users.length, active, pending, verified, schools: new Set(users.map((user) => user.school)).size },
    byRole,
    recentAudit: audit.slice(0, 6)
  });
});

app.get("/api/users", (req, res) => {
  const query = String(req.query.q || "").trim().toLowerCase();
  const role = String(req.query.role || "all");
  const status = String(req.query.status || "all");
  const school = String(req.query.school || "all");
  const rows = users.filter((user) => {
    const matchesQuery = !query || [user.name, user.email, user.school, user.id].some((value) => value.toLowerCase().includes(query));
    return matchesQuery && (role === "all" || user.role === role) && (status === "all" || user.status === status) && (school === "all" || user.school === school);
  });
  res.json({ total: rows.length, users: rows });
});

app.post("/api/users", async (req, res) => {
  const { name, email, role = "student", school = "启明大学", department = "" } = req.body || {};
  if (!String(name || "").trim() || !String(email || "").includes("@")) {
    return res.status(400).json({ error: "姓名和有效邮箱为必填项" });
  }
  if (!roleValues.includes(role)) return res.status(400).json({ error: "无效角色" });
  if (users.some((user) => user.email.toLowerCase() === String(email).toLowerCase())) {
    return res.status(409).json({ error: "邮箱已存在" });
  }
  const user: UserRecord = {
    id: `U-${Date.now().toString().slice(-6)}`,
    name: String(name).trim(),
    email: String(email).trim(),
    role,
    status: "pending",
    school: String(school),
    department: String(department),
    schoolVerified: false,
    qualificationVerified: false,
    joinedAt: new Date().toISOString().slice(0, 10),
    lastActive: "尚未登录"
  };
  users.unshift(user);
  await persist();
  await addAudit("创建用户并进入待核验", user.name);
  res.status(201).json(user);
});

app.patch("/api/users/:id", async (req, res) => {
  const user = users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });

  // 角色与状态使用白名单更新，避免客户端写入未定义的业务身份。
  const allowedRoles = roleValues;
  const allowedStatuses: UserStatus[] = ["active", "pending", "disabled"];
  if (req.body.role && allowedRoles.includes(req.body.role)) user.role = req.body.role;
  if (req.body.status && allowedStatuses.includes(req.body.status)) user.status = req.body.status;
  if (typeof req.body.name === "string" && req.body.name.trim()) user.name = req.body.name.trim();
  if (typeof req.body.email === "string" && req.body.email.includes("@")) user.email = req.body.email.trim();
  if (typeof req.body.school === "string") user.school = req.body.school;
  if (typeof req.body.department === "string") user.department = req.body.department;
  await persist();
  await addAudit("更新用户资料或权限", user.name);
  res.json(user);
});

app.post("/api/users/:id/verify", async (req, res) => {
  const user = users.find((item) => item.id === req.params.id);
  if (!user) return res.status(404).json({ error: "用户不存在" });
  // 学校身份与业务资格分开核验：学生只需学校核验，教师/专家还需业务资格。
  const scope = String(req.body?.scope || "all");
  if (scope === "school" || scope === "all") user.schoolVerified = true;
  if (scope === "qualification" || scope === "all") user.qualificationVerified = true;
  if (user.schoolVerified && (user.role === "student" || user.role === "teacher" || user.qualificationVerified)) {
    user.status = "active";
  }
  await persist();
  await addAudit(scope === "qualification" ? "核验业务资格" : "核验学校身份", user.name);
  res.json(user);
});

app.get("/api/roles", (_req, res) => {
  res.json([
    { value: "platform_admin", label: "平台管理员", scope: "全平台账号、学校、授权与配额" },
    { value: "school_admin", label: "校管理员", scope: "已核验学校内的资格审核" },
    { value: "teacher", label: "教师", scope: "教学教师与竞赛指导老师分别授权" },
    { value: "expert", label: "专家", scope: "资格核验 + 赛事指派 + 队伍指派" },
    { value: "student", label: "学生", scope: "本人资源、课程与竞赛队伍关系" }
  ]);
});

app.get("/api/audit", (_req, res) => res.json(audit));

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`User management API: http://127.0.0.1:${port}`));

const roleValues: UserRole[] = ["platform_admin", "school_admin", "teacher", "expert", "student"];

async function loadUsers() {
  // 首次启动时写入种子数据；data/ 已加入 .gitignore，不提交运行期账号。
  try {
    return JSON.parse(await readFile(dataFile, "utf8")) as UserRecord[];
  } catch {
    await mkdir(dataDir, { recursive: true });
    await writeFile(dataFile, JSON.stringify(seedUsers, null, 2));
    return seedUsers;
  }
}

async function persist() {
  await mkdir(dataDir, { recursive: true });
  await writeFile(dataFile, JSON.stringify(users, null, 2));
}

async function addAudit(action: string, target: string) {
  audit.unshift({
    id: `A-${randomUUID().slice(0, 8)}`,
    actor: "周明远",
    action,
    target,
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    tone: "blue"
  });
}

