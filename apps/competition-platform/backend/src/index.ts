import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";

type Role = "super_admin" | "school_admin" | "advisor" | "expert" | "student";
type TeamStatus = "pending_school_review" | "active" | "rejected";
type SubmissionStatus = "draft" | "submitted" | "reviewed";

type Competition = {
  id: string;
  title: string;
  shortName: string;
  stage: "初赛" | "决赛";
  status: "draft" | "published" | "closed" | "ended";
  registrationEnds: string;
  submissionEnds: string;
  tracks: string[];
  entries: number;
};

type Team = {
  id: string;
  name: string;
  competitionId: string;
  school: string;
  track: string;
  group: string;
  status: TeamStatus;
  captain: string;
  members: string[];
  advisors: string[];
  score?: number;
  submitted: boolean;
};

type Review = {
  id: string;
  teamId: string;
  competitionId: string;
  expert: string;
  score: number;
  comment: string;
  createdAt: string;
};

const app = express();
const port = Number(process.env.PORT || 4102);

app.use(cors());
app.use(express.json());

let competitions: Competition[] = [
  { id: "C-2026-AI", title: "2026 AI + 大数据创新挑战赛", shortName: "AI 创新赛", stage: "初赛", status: "published", registrationEnds: "2026-12-28 18:00", submissionEnds: "2027-01-18 23:59", tracks: ["软件应用", "硬件创新"], entries: 28 },
  { id: "C-2026-ROBOT", title: "智能机器人场景应用竞赛", shortName: "机器人赛", stage: "决赛", status: "published", registrationEnds: "2026-11-20 18:00", submissionEnds: "2026-12-20 23:59", tracks: ["机器人开发", "场景方案"], entries: 16 },
  { id: "C-2027-DATA", title: "2027 数据可视化邀请赛", shortName: "数据可视化赛", stage: "初赛", status: "draft", registrationEnds: "2027-03-01 18:00", submissionEnds: "2027-03-30 23:59", tracks: ["数据叙事"], entries: 0 }
];

let teams: Team[] = [
  { id: "T-1001", name: "星图智能", competitionId: "C-2026-AI", school: "启明大学", track: "软件应用", group: "本科组", status: "active", captain: "赵清禾", members: ["赵清禾", "孙一鸣", "宋予宁"], advisors: ["王启航"], score: 91.5, submitted: true },
  { id: "T-1002", name: "北辰机甲", competitionId: "C-2026-ROBOT", school: "北辰职业技术学院", track: "机器人开发", group: "高职组", status: "active", captain: "韩星野", members: ["韩星野", "陈皓"], advisors: ["林知夏"], score: 88, submitted: true },
  { id: "T-1003", name: "海棠智检", competitionId: "C-2026-AI", school: "海棠学院", track: "软件应用", group: "本科组", status: "pending_school_review", captain: "许安然", members: ["许安然", "程墨"], advisors: ["林知夏"], submitted: false },
  { id: "T-1004", name: "边界实验组", competitionId: "C-2026-ROBOT", school: "启明大学", track: "场景方案", group: "本科组", status: "active", captain: "陆星川", members: ["陆星川", "周可"], advisors: ["王启航"], score: 84.5, submitted: true },
  { id: "T-1005", name: "像素浪潮", competitionId: "C-2026-AI", school: "启明大学", track: "软件应用", group: "本科组", status: "active", captain: "沈知远", members: ["沈知远", "顾语"], advisors: ["王启航"], score: 86.5, submitted: true }
];

const submissions = [
  { id: "S-1", teamId: "T-1001", type: "ZIP", name: "星图智能_作品包_v3.zip", size: "84.2 MB", status: "reviewed" as SubmissionStatus, submittedAt: "12-11 21:36" },
  { id: "S-2", teamId: "T-1004", type: "分题答案", name: "场景方案与演示视频.pdf", size: "18.6 MB", status: "submitted" as SubmissionStatus, submittedAt: "12-12 09:18" },
  { id: "S-3", teamId: "T-1005", type: "ZIP", name: "像素浪潮_最终版.zip", size: "126.8 MB", status: "submitted" as SubmissionStatus, submittedAt: "12-12 10:04" },
  { id: "S-4", teamId: "T-1002", type: "分题答案", name: "机器人控制说明.pdf", size: "12.1 MB", status: "reviewed" as SubmissionStatus, submittedAt: "12-10 16:28" }
];

let reviews: Review[] = [
  { id: "R-1001", teamId: "T-1001", competitionId: "C-2026-AI", expert: "陆维", score: 91.5, comment: "方案完整，量化效果突出，可补充异常场景说明。", createdAt: "12-12 09:30" },
  { id: "R-1002", teamId: "T-1002", competitionId: "C-2026-ROBOT", expert: "何嘉树", score: 88, comment: "硬件联调扎实，现场部署成本需要进一步说明。", createdAt: "12-12 08:52" }
];

const assignments = [
  { competitionId: "C-2026-AI", teamId: "T-1005", expertId: "E-1" },
  { competitionId: "C-2026-AI", teamId: "T-1001", expertId: "E-1" },
  { competitionId: "C-2026-ROBOT", teamId: "T-1004", expertId: "E-2" }
];

const sessions: Record<Role, { name: string; school: string; title: string }> = {
  super_admin: { name: "周明远", school: "平台中心", title: "超级管理员" },
  school_admin: { name: "李若岚", school: "启明大学", title: "校管理员" },
  advisor: { name: "王启航", school: "启明大学", title: "指导老师" },
  expert: { name: "陆维", school: "平台中心", title: "评审专家" },
  student: { name: "赵清禾", school: "启明大学", title: "学生队长" }
};

// 原型通过 x-demo-role 切换身份；生产环境应替换成认证令牌中的可信角色。
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "competition-platform" }));

app.get("/api/session", (req, res) => {
  const role = getRole(req);
  res.json({ role, ...sessions[role] });
});

app.get("/api/dashboard", (req, res) => {
  const role = getRole(req);
  // 不同角色在查询阶段就过滤队伍，而不是只在前端隐藏无权数据。
  const visibleTeams = filterTeams(role);
  const session = sessions[role];
  const availableReviews = assignments
    .filter((item) => role !== "expert" || item.expertId === (session.name === "陆维" ? "E-1" : "E-2"))
    .map((item) => ({
      ...item,
      team: teams.find((team) => team.id === item.teamId),
      competition: competitions.find((competition) => competition.id === item.competitionId)
    }));

  res.json({
    role,
    session,
    stats: {
      teams: visibleTeams.length,
      pending: visibleTeams.filter((team) => team.status === "pending_school_review").length,
      submitted: visibleTeams.filter((team) => team.submitted).length,
      reviews: role === "expert" ? availableReviews.length : reviews.length,
      competitions: competitions.length
    },
    competitions,
    teams: visibleTeams,
    submissions: submissions.filter((submission) => visibleTeams.some((team) => team.id === submission.teamId)),
    reviews: role === "expert" ? reviews.filter((review) => review.expert === session.name) : reviews,
    reviewQueue: role === "expert" ? availableReviews : [],
    activity: [
      { title: "星图智能提交作品包", meta: "12 分钟前 · 队长赵清禾", tone: "blue" },
      { title: "海棠智检等待学校资格审核", meta: "28 分钟前 · 海棠学院", tone: "amber" },
      { title: "专家陆维完成队伍评分", meta: "1 小时前 · AI 创新赛", tone: "green" }
    ]
  });
});

app.get("/api/permissions", (_req, res) => {
  res.json([
    { action: "配置与发布竞赛", super_admin: true, school_admin: false, advisor: false, expert: false, student: false },
    { action: "审核本校队伍", super_admin: true, school_admin: true, advisor: false, expert: false, student: false },
    { action: "管理关联队伍", super_admin: false, school_admin: false, advisor: true, expert: false, student: true },
    { action: "提交作品", super_admin: false, school_admin: false, advisor: false, expert: false, student: true },
    { action: "评分", super_admin: true, school_admin: false, advisor: false, expert: true, student: false },
    { action: "晋级与发布", super_admin: true, school_admin: false, advisor: false, expert: false, student: false }
  ]);
});

app.patch("/api/competitions/:id/status", (req, res) => {
  const role = getRole(req);
  if (role !== "super_admin") return res.status(403).json({ error: "只有超级管理员可以发布或关闭竞赛" });
  const competition = competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "竞赛不存在" });
  const status = req.body?.status;
  if (!["draft", "published", "closed", "ended"].includes(status)) return res.status(400).json({ error: "无效状态" });
  competition.status = status;
  res.json(competition);
});

app.patch("/api/teams/:id/review", (req, res) => {
  const role = getRole(req);
  if (!["super_admin", "school_admin"].includes(role)) return res.status(403).json({ error: "当前身份不能审核队伍" });
  const team = teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  // 校审同时校验角色和学校范围；平台管理员才允许跨校审核。
  if (role === "school_admin" && team.school !== sessions.school_admin.school) return res.status(403).json({ error: "校管理员只能审核本校队伍" });
  const decision = req.body?.decision;
  if (!["approve", "reject"].includes(decision)) return res.status(400).json({ error: "无效审核结果" });
  team.status = decision === "approve" ? "active" : "rejected";
  res.json(team);
});

app.post("/api/teams/:id/invite", (req, res) => {
  const role = getRole(req);
  if (!["advisor", "student"].includes(role)) return res.status(403).json({ error: "当前身份不能邀请队员" });
  const team = teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (team.submitted) return res.status(409).json({ error: "作品提交后名单已冻结" });
  const member = String(req.body?.member || "").trim();
  if (!member) return res.status(400).json({ error: "请输入队员姓名" });
  if (!team.members.includes(member)) team.members.push(member);
  res.json(team);
});

app.post("/api/reviews", (req, res) => {
  const role = getRole(req);
  if (!["super_admin", "expert"].includes(role)) return res.status(403).json({ error: "当前身份不能评分" });
  const teamId = String(req.body?.teamId || "");
  const team = teams.find((item) => item.id === teamId);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (!team.submitted) return res.status(409).json({ error: "队伍尚未提交作品" });
  // 专家评分必须同时满足专家资格和具体队伍指派，不能凭角色直接评任意队伍。
  if (role === "expert" && !assignments.some((item) => item.teamId === teamId && item.expertId === "E-1")) {
    return res.status(403).json({ error: "专家没有该队伍的评审指派" });
  }
  const score = Number(req.body?.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) return res.status(400).json({ error: "评分须在 0 到 100 之间" });
  const review: Review = {
    id: `R-${randomUUID().slice(0, 6)}`,
    teamId,
    competitionId: team.competitionId,
    expert: sessions[role].name,
    score,
    comment: String(req.body?.comment || ""),
    createdAt: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
  };
  reviews.unshift(review);
  team.score = score;
  res.status(201).json(review);
});

app.post("/api/competitions/:id/advance", (req, res) => {
  const role = getRole(req);
  if (role !== "super_admin") return res.status(403).json({ error: "只有超级管理员可以处理晋级" });
  const competition = competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "竞赛不存在" });
  const ranked = teams.filter((team) => team.competitionId === competition.id && team.status === "active" && team.score != null).sort((a, b) => (b.score || 0) - (a.score || 0));
  const advanced = ranked.slice(0, Number(req.body?.count || 2));
  return res.json({ competition: competition.shortName, advanced: advanced.map((team) => ({ id: team.id, name: team.name, school: team.school, score: team.score })) });
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`Competition API: http://127.0.0.1:${port}`));

function getRole(req: express.Request): Role {
  const role = String(req.headers["x-demo-role"] || req.query.role || "super_admin") as Role;
  return Object.hasOwn(sessions, role) ? role : "student";
}

function filterTeams(role: Role) {
  // 这是竞赛权限的核心：按平台、学校、指导关系、队伍成员和专家指派五类范围过滤。
  const session = sessions[role];
  if (role === "super_admin") return teams;
  if (role === "school_admin") return teams.filter((team) => team.school === session.school);
  if (role === "advisor") return teams.filter((team) => team.advisors.includes(session.name));
  if (role === "student") return teams.filter((team) => team.captain === session.name || team.members.includes(session.name));
  const assigned = new Set(assignments.filter((item) => item.expertId === "E-1").map((item) => item.teamId));
  return teams.filter((team) => assigned.has(team.id));
}

