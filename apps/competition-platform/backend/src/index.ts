/**
 * 竞赛平台 HTTP 入口（独立登录域，不复用用户管理系统令牌）。
 *
 * 主流程：建队 → 本校校审 / 超管复核 → 邀请与队务 → 分题草稿与正式锁定
 * → 专家“资格 + 赛事指派 + 队伍指派”评分 → 晋级生成决赛队伍 → 公示。
 * 所有队伍相关写操作按当前队伍关系与赛事状态双重校验。
 */
import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { getDb, persist } from "./store.js";
import type {
  Account,
  Competition,
  CompetitionStatus,
  Database,
  Grade,
  Role,
  Submission,
  Team,
  Track
} from "./types.js";

const app = express();
const port = Number(process.env.PORT || 4102);

app.use(cors());
app.use(express.json({ limit: "3mb" }));

// 竞赛平台使用独立身份域：即使账号与用户管理系统一致，也使用自己的会话令牌。
const sessions = new Map<string, string>();

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "competition-platform" }));

app.get("/api/demo-accounts", (_req, res) => {
  const db = getDb();
  const demos = db.accounts.filter((account) =>
    ["A-001", "A-002", "A-003", "A-004", "A-005", "A-006", "A-007", "A-008", "A-101", "A-104", "A-108", "A-106"].includes(account.id)
  );
  res.json({
    accounts: demos.map((account) => ({
      account: account.account,
      name: account.name,
      role: account.role,
      title: account.title,
      schoolName: account.schoolName,
      blocked: account.role === "expert" && account.qualification.expert !== "valid",
      blockedReason: account.role === "expert" && account.qualification.expert !== "valid" ? "专家资格待核验，暂不能进入评审" : ""
    }))
  });
});

app.post("/api/auth/login", async (req, res) => {
  const db = getDb();
  const account = String(req.body?.account || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const record = db.accounts.find((item) => item.account.toLowerCase() === account);
  if (!record) return res.status(401).json({ error: "账号不存在" });
  if (record.password !== password) return res.status(401).json({ error: "密码不正确" });
  // 专家未核验不能登录，与用户管理系统的资格核验保持一致。
  if (record.role === "expert" && record.qualification.expert !== "valid") {
    return res.status(403).json({ error: "专家资格待核验，暂不能进入评审" });
  }
  const token = randomUUID();
  sessions.set(token, record.id);
  res.json({ token, user: sessionUser(record) });
});

app.get("/api/auth/session", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  res.json({ user: sessionUser(auth.account) });
});

app.post("/api/auth/logout", (req, res) => {
  const token = bearer(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

app.get("/api/dashboard", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  applyAutoSubmit(db);

  const visibleTeams = scopeTeams(db, auth.account);
  const myTeams = myTeamIds(db, auth.account);
  const pendingReview = visibleTeams.filter((team) => team.status === "pending_school_review");
  const reviewQueue = buildReviewQueue(db, auth.account);
  const myJoinRequests = db.joinRequests.filter((request) => {
    const team = db.teams.find((item) => item.id === request.teamId);
    if (!team) return false;
    if (request.direction === "invite") return request.studentId === auth.account.id && request.status === "pending";
    return request.status === "pending" && (team.captainId === auth.account.id || team.primaryAdvisorId === auth.account.id || team.secondaryAdvisorId === auth.account.id);
  });

  const visibleCompetitions = db.competitions.filter(
    (competition) => competition.status !== "draft" || auth.account.role === "super_admin"
  );

  res.json({
    user: sessionUser(auth.account),
    stats: {
      competitions: visibleCompetitions.length,
      teams: visibleTeams.length,
      myTeams: myTeams.length,
      pendingReview: pendingReview.length,
      reviewQueue: reviewQueue.length,
      graded: db.grades.filter((grade) => visibleTeams.some((team) => team.id === grade.teamId)).length,
      draftCompetitions: visibleCompetitions.filter((competition) => competition.status === "draft").length
    },
    competitions: visibleCompetitions.map((competition) => ({
      id: competition.id,
      title: competition.title,
      shortName: competition.shortName,
      stage: competition.stage,
      status: competition.status,
      tracks: competition.tracks.length,
      registrationEnd: competition.registration.end,
      submissionEnd: competition.submission.end,
      teams: visibleTeams.filter((team) => team.competitionId === competition.id).length,
      rankingPublished: competition.rankingPublished
    })),
    pendingReview: pendingReview.slice(0, 6).map((team) => teamBrief(db, team)),
    reviewQueue: reviewQueue.slice(0, 6),
    joinRequests: myJoinRequests.slice(0, 6).map((request) => ({
      ...request,
      teamName: db.teams.find((team) => team.id === request.teamId)?.name ?? ""
    })),
    logs: scopeLogs(db, auth.account).slice(0, 6),
    tasks: buildTasks(db, auth.account)
  });
});

app.get("/api/competitions", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const rows = db.competitions
    .filter((competition) => competition.status !== "draft" || auth.account.role === "super_admin")
    .map((competition) => ({
      ...competition,
      teamCount: db.teams.filter((team) => team.competitionId === competition.id && team.status !== "rejected").length,
      submittedCount: db.submissions.filter(
        (submission) => submission.competitionId === competition.id && submission.status === "submitted"
      ).length,
      gradedCount: db.grades.filter((grade) => grade.competitionId === competition.id).length,
      myTeams: myTeamIds(db, auth.account).filter((id) => db.teams.find((team) => team.id === id)?.competitionId === competition.id)
    }));
  res.json({ competitions: rows });
});

app.post("/api/competitions", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "只有平台管理员可以配置赛事" });
  const db = getDb();
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "赛事名称必填" });
  const tracks: Track[] = Array.isArray(req.body?.tracks) ? req.body.tracks : [];
  if (tracks.length === 0) return res.status(400).json({ error: "至少配置一个赛道" });
  for (const track of tracks) {
    if (!["works", "answers"].includes(track.kind)) return res.status(400).json({ error: "赛道类型无效" });
    if (track.kind === "answers" && (track.questions?.length ?? 0) === 0) {
      return res.status(400).json({ error: `赛道「${track.name}」至少配置一道题` });
    }
    if ((track.questions?.length ?? 0) > 5) return res.status(400).json({ error: "单个赛道最多 5 道题" });
  }
  const competition: Competition = {
    id: `C-${randomUUID().slice(0, 6).toUpperCase()}`,
    title,
    shortName: String(req.body?.shortName || title).slice(0, 20),
    organizer: String(req.body?.organizer || ""),
    stage: req.body?.stage === "决赛" ? "决赛" : "初赛",
    parentId: String(req.body?.parentId || "") || null,
    status: "draft",
    description: String(req.body?.description || ""),
    tracks,
    groups: Array.isArray(req.body?.groups) && req.body.groups.length ? req.body.groups : ["本科组", "高职组"],
    registration: {
      start: String(req.body?.registration?.start || ""),
      end: String(req.body?.registration?.end || "")
    },
    submission: {
      start: String(req.body?.submission?.start || ""),
      end: String(req.body?.submission?.end || "")
    },
    rules: Array.isArray(req.body?.rules) ? req.body.rules : [],
    rankingPublished: false,
    awards: [],
    createdAt: new Date().toISOString()
  };
  db.competitions.unshift(competition);
  log(db, auth.account, "配置赛事", competition.shortName, "创建草稿赛事，配置赛道与时间窗", "完成");
  await persist();
  res.status(201).json({ id: competition.id });
});

app.patch("/api/competitions/:id", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "只有平台管理员可以修改赛事配置" });
  const db = getDb();
  const competition = db.competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const status = String(req.body?.status || "");
  if (status) {
    const allowed: CompetitionStatus[] = ["draft", "registration", "running", "closed", "ended"];
    if (!allowed.includes(status as CompetitionStatus)) return res.status(400).json({ error: "无效赛事状态" });
    if (status === "ended" && db.teams.some((team) => team.competitionId === competition.id && team.status === "active" && !team.frozen)) {
      return res.status(409).json({ error: "仍有在赛队伍未提交材料，不能直接结束赛事" });
    }
    competition.status = status as CompetitionStatus;
    log(db, auth.account, "更新赛事状态", competition.shortName, `状态更新为 ${status}`, "完成");
  }
  if (req.body?.registration) {
    competition.registration.start = String(req.body.registration.start || competition.registration.start);
    competition.registration.end = String(req.body.registration.end || competition.registration.end);
  }
  if (req.body?.submission) {
    competition.submission.start = String(req.body.submission.start || competition.submission.start);
    competition.submission.end = String(req.body.submission.end || competition.submission.end);
  }
  await persist();
  res.json({ ok: true });
});

app.get("/api/competitions/:id", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  applyAutoSubmit(db);
  const competition = db.competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (competition.status === "draft" && auth.account.role !== "super_admin") {
    return res.status(403).json({ error: "赛事尚未发布" });
  }
  const teams = scopeTeams(db, auth.account).filter((team) => team.competitionId === competition.id);
  const appointments =
    auth.account.role === "super_admin"
      ? db.appointments.filter((item) => item.competitionId === competition.id)
      : [];
  const candidates =
    auth.account.role === "super_admin"
      ? db.accounts
          .filter((account) => account.role === "expert" && account.qualification.expert === "valid")
          .map((account) => ({ id: account.id, name: account.name, schoolName: account.schoolName }))
      : [];
  res.json({
    competition,
    teams: teams.map((team) => teamBrief(db, team, auth.account)),
    myTeamIds: myTeamIds(db, auth.account),
    appointments,
    candidates,
    awards: competition.rankingPublished ? competition.awards : []
  });
});

app.get("/api/teams", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  applyAutoSubmit(db);
  const rows = scopeTeams(db, auth.account).map((team) => teamDetail(db, team, auth.account, false));
  res.json({ teams: rows, myTeamIds: myTeamIds(db, auth.account) });
});

// 建队/邀请队员/调整指导老师时读取本校名册（只返回已核验的教师与学生）。
app.get("/api/directory", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const schoolId = String(req.query.schoolId || auth.account.schoolId || "");
  if (schoolId && auth.account.role !== "super_admin" && auth.account.schoolId !== schoolId) {
    return res.status(403).json({ error: "只能读取本校名册" });
  }
  const competitionId = String(req.query.competitionId || "");
  res.json({
    students: db.accounts
      .filter((account) => account.role === "student" && account.qualification.school && (!schoolId || account.schoolId === schoolId))
      .map((account) => ({
        id: account.id,
        name: account.name,
        studentNo: account.studentNo,
        department: account.department,
        schoolName: account.schoolName,
        occupied: competitionId ? hasTeamInCompetition(db, account.id, competitionId) : false
      })),
    advisors: db.accounts
      .filter((account) => account.role === "advisor" && account.qualification.advisor && (!schoolId || account.schoolId === schoolId))
      .map((account) => ({ id: account.id, name: account.name, schoolName: account.schoolName }))
  });
});

app.post("/api/teams", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const account = auth.account;
  if (!["student", "advisor", "school_admin"].includes(account.role)) {
    return res.status(403).json({ error: "该身份不能创建参赛队伍" });
  }
  const db = getDb();
  const competition = db.competitions.find((item) => item.id === req.body?.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (competition.status === "draft" || competition.status === "ended") {
    return res.status(409).json({ error: "赛事未开放或已结束，不能建队" });
  }
  if (competition.stage === "决赛" || competition.parentId) {
    return res.status(409).json({ error: "决赛队伍由晋级生成，不开放新建队伍" });
  }
  if (!isRegistrationOpen(competition)) return res.status(409).json({ error: "不在报名时间窗内，不能建队" });
  const track = competition.tracks.find((item) => item.id === req.body?.trackId);
  if (!track) return res.status(400).json({ error: "赛道不存在" });
  const group = String(req.body?.group || "");
  if (!competition.groups.includes(group)) return res.status(400).json({ error: "组别不存在" });
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "队伍名称必填" });
  if (db.teams.some((team) => team.competitionId === competition.id && team.name === name)) {
    return res.status(409).json({ error: "该赛事已存在同名队伍" });
  }

  // 建队学校：学生用本人已核验学校；老师与校管为本校学生代建。
  const schoolId = account.schoolId;
  if (!schoolId || !account.qualification.school) {
    return res.status(403).json({ error: "学校身份未核验，不能建队" });
  }
  let memberIds: string[];
  if (account.role === "student") {
    if (hasTeamInCompetition(db, account.id, competition.id)) {
      return res.status(409).json({ error: "本人在该赛事已有一支队伍，不能重复建队" });
    }
    memberIds = [account.id];
  } else {
    const requested = Array.isArray(req.body?.memberIds) ? (req.body.memberIds as string[]) : [];
    if (requested.length === 0) return res.status(400).json({ error: "代建队伍至少选择一名本校学生" });
    const valid = requested.filter((id) => {
      const student = db.accounts.find((item) => item.id === id);
      return student && student.role === "student" && student.schoolId === schoolId && student.qualification.school;
    });
    if (valid.length !== requested.length) return res.status(400).json({ error: "代建成员必须是本校已核验学生" });
    const occupied = valid.find((id) => hasTeamInCompetition(db, id, competition.id));
    if (occupied) return res.status(409).json({ error: "存在已在该赛事参赛的学生，不能重复组队" });
    memberIds = valid;
  }

  const autoApproved = account.role === "school_admin";
  const team: Team = {
    id: `T-${randomUUID().slice(0, 6).toUpperCase()}`,
    competitionId: competition.id,
    name,
    schoolId,
    schoolName: account.schoolName ?? "",
    trackId: track.id,
    group,
    status: autoApproved ? "active" : "pending_school_review",
    captainId: account.role === "student" ? account.id : memberIds[0],
    memberIds,
    primaryAdvisorId: account.role === "advisor" ? account.id : null,
    secondaryAdvisorId: null,
    createdBy: { id: account.id, name: account.name, role: account.role },
    createdAt: new Date().toISOString(),
    review: autoApproved
      ? {
          decision: "approved",
          by: account.id,
          byName: account.name,
          byRole: "school_admin",
          reason: "校管理员代建本校队伍",
          at: new Date().toISOString(),
          basis: "本校名册 + 代建记录"
        }
      : null,
    frozen: false,
    frozenAt: null,
    frozenReason: null,
    advancement: null
  };
  db.teams.push(team);
  log(
    db,
    account,
    autoApproved ? "代建本校队伍" : account.role === "advisor" ? "指导老师代建队伍" : "学生自建队伍",
    name,
    autoApproved ? "校管代建直接通过校审，记录资格确认人与依据" : "进入待校审状态",
    autoApproved ? "通过" : "完成"
  );
  await persist();
  res.status(201).json({ id: team.id, status: team.status });
});

app.get("/api/teams/:id", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  applyAutoSubmit(db);
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (!canViewTeam(db, auth.account, team)) return res.status(403).json({ error: "无权查看该队伍" });
  res.json(teamDetail(db, team, auth.account, true));
});

app.post("/api/teams/:id/review", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const account = auth.account;
  if (!["school_admin", "super_admin"].includes(account.role)) {
    return res.status(403).json({ error: "只有校管理员或平台管理员可以审核队伍资格" });
  }
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (account.role === "school_admin") {
    if (!account.qualification.school) return res.status(403).json({ error: "学校身份未核验，不能审核" });
    if (team.schoolId !== account.schoolId) return res.status(403).json({ error: "校管理员只能审核本校队伍" });
  }
  if (team.status !== "pending_school_review") return res.status(409).json({ error: "该队伍不处于待校审状态" });
  const decision = String(req.body?.decision || "");
  if (!["approve", "reject"].includes(decision)) return res.status(400).json({ error: "无效审核结果" });
  const reason = String(req.body?.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "请填写审核依据或退回原因" });
  team.status = decision === "approve" ? "active" : "rejected";
  team.review = {
    decision: decision === "approve" ? "approved" : "rejected",
    by: account.id,
    byName: account.name,
    byRole: account.role === "super_admin" ? "super_admin" : "school_admin",
    reason,
    at: new Date().toISOString(),
    basis: account.role === "super_admin" ? "跨校复核" : "本校名册 + 资格确认"
  };
  log(db, account, account.role === "super_admin" ? "跨校复核队伍" : "本校资格审核", team.name, reason, decision === "approve" ? "通过" : "驳回");
  await persist();
  res.json({ ok: true, status: team.status });
});

app.post("/api/teams/:id/members", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (!canViewTeam(db, auth.account, team)) return res.status(403).json({ error: "无权查看该队伍" });
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，队伍名单冻结" });
  if (team.status !== "active" && team.status !== "pending_school_review") {
    return res.status(409).json({ error: "队伍状态不允许变更成员" });
  }
  const studentId = String(req.body?.studentId || "");
  const student = db.accounts.find((item) => item.id === studentId && item.role === "student");
  if (!student) return res.status(404).json({ error: "学生不存在" });
  if (student.schoolId !== team.schoolId) return res.status(403).json({ error: "只能邀请本校学生加入队伍" });
  if (team.memberIds.includes(student.id)) return res.status(409).json({ error: "该学生已是本队成员" });
  if (hasTeamInCompetition(db, student.id, team.competitionId)) {
    return res.status(409).json({ error: "该学生已在该赛事其他队伍中" });
  }
  if (db.joinRequests.some((request) => request.teamId === team.id && request.studentId === student.id && request.status === "pending")) {
    return res.status(409).json({ error: "已存在待处理的入队邀请" });
  }

  const isCaptain = team.captainId === auth.account.id;
  const isAdvisor = [team.primaryAdvisorId, team.secondaryAdvisorId].includes(auth.account.id);
  const direction = String(req.body?.direction || "invite") as "invite" | "apply";
  if (direction === "apply") {
    if (auth.account.id !== student.id) return res.status(403).json({ error: "只能以本人身份申请入队" });
    if (team.status !== "active") return res.status(409).json({ error: "队伍尚未通过校审，不能申请入队" });
  } else if (!isCaptain && !isAdvisor) {
    return res.status(403).json({ error: "只有队长或关联指导老师可以邀请队员" });
  }

  db.joinRequests.unshift({
    id: `JR-${randomUUID().slice(0, 5)}`,
    teamId: team.id,
    studentId: student.id,
    studentName: student.name,
    direction,
    status: "pending",
    createdBy: { id: auth.account.id, name: auth.account.name },
    createdAt: new Date().toISOString()
  });
  log(db, auth.account, direction === "invite" ? "邀请队员" : "申请入队", `${team.name} · ${student.name}`, "待对方确认", "完成");
  await persist();
  res.status(201).json({ ok: true });
});

app.post("/api/join-requests/:id/decide", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const request = db.joinRequests.find((item) => item.id === req.params.id);
  if (!request) return res.status(404).json({ error: "申请不存在" });
  if (request.status !== "pending") return res.status(409).json({ error: "该申请已处理" });
  const team = db.teams.find((item) => item.id === request.teamId);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (team.frozen) return res.status(409).json({ error: "材料已提交，队伍名单冻结" });

  const isCaptain = team.captainId === auth.account.id;
  const isAdvisor = [team.primaryAdvisorId, team.secondaryAdvisorId].includes(auth.account.id);
  const isStudent = request.studentId === auth.account.id;
  if (request.direction === "invite" && !isStudent) {
    return res.status(403).json({ error: "入队邀请由被邀请学生确认" });
  }
  if (request.direction === "apply" && !isCaptain && !isAdvisor) {
    return res.status(403).json({ error: "入队申请由队长或关联指导老师确认" });
  }
  const decision = String(req.body?.decision || "");
  if (!["accept", "reject"].includes(decision)) return res.status(400).json({ error: "无效处理结果" });

  request.status = decision === "accept" ? "accepted" : "rejected";
  if (decision === "accept") {
    if (hasTeamInCompetition(db, request.studentId, team.competitionId) && !team.memberIds.includes(request.studentId)) {
      return res.status(409).json({ error: "该学生已加入同一赛事的其他队伍" });
    }
    if (!team.memberIds.includes(request.studentId)) team.memberIds.push(request.studentId);
  }
  log(db, auth.account, decision === "accept" ? "确认入队" : "拒绝入队", `${team.name} · ${request.studentName}`, "", "完成");
  await persist();
  res.json({ ok: true, memberIds: team.memberIds });
});

app.delete("/api/teams/:id/members/:accountId", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，队伍名单冻结" });
  const isCaptain = team.captainId === auth.account.id;
  const isAdvisor = [team.primaryAdvisorId, team.secondaryAdvisorId].includes(auth.account.id);
  if (!isCaptain && !isAdvisor) return res.status(403).json({ error: "只有队长或关联指导老师可以移除队员" });
  const targetId = req.params.accountId;
  if (targetId === team.captainId) return res.status(409).json({ error: "不能移除队长，请先转让队长" });
  if (!team.memberIds.includes(targetId)) return res.status(404).json({ error: "该成员不在队伍中" });
  if (team.memberIds.length <= 1) return res.status(409).json({ error: "队伍至少保留一名成员" });
  team.memberIds = team.memberIds.filter((id) => id !== targetId);
  const target = db.accounts.find((item) => item.id === targetId);
  log(db, auth.account, "移除队员", `${team.name} · ${target?.name ?? targetId}`, "", "完成");
  await persist();
  res.json({ ok: true });
});

app.post("/api/teams/:id/captain", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (team.captainId !== auth.account.id) return res.status(403).json({ error: "只有当前队长可以转让队长" });
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，名单冻结" });
  const targetId = String(req.body?.studentId || "");
  if (!team.memberIds.includes(targetId)) return res.status(400).json({ error: "只能转让给本队成员" });
  team.captainId = targetId;
  const target = db.accounts.find((item) => item.id === targetId);
  log(db, auth.account, "转让队长", `${team.name} → ${target?.name ?? targetId}`, "队长关系变更不产生平台角色", "完成");
  await persist();
  res.json({ ok: true });
});

app.patch("/api/teams/:id/advisors", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  const account = auth.account;
  if (account.role !== "super_admin" && !(account.role === "school_admin" && account.schoolId === team.schoolId)) {
    return res.status(403).json({ error: "只有校管理员或平台管理员可以调整指导老师" });
  }
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，指导关系锁定" });
  const primaryId = String(req.body?.primaryAdvisorId || "") || null;
  const secondaryId = String(req.body?.secondaryAdvisorId || "") || null;
  for (const id of [primaryId, secondaryId]) {
    if (!id) continue;
    const advisor = db.accounts.find((item) => item.id === id && item.role === "advisor");
    if (!advisor) return res.status(400).json({ error: "指导老师不存在或不是指导老师身份" });
  }
  if (primaryId && primaryId === secondaryId) return res.status(400).json({ error: "第一与第二指导老师不能是同一人" });
  team.primaryAdvisorId = primaryId;
  team.secondaryAdvisorId = secondaryId;
  log(db, account, "调整指导老师", team.name, `第一 ${primaryId ?? "空"} / 第二 ${secondaryId ?? "空"}`, "完成");
  await persist();
  res.json({ ok: true });
});

app.patch("/api/teams/:id/track", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const account = auth.account;
  if (account.role !== "super_admin" && !(account.role === "school_admin" && account.schoolId === team.schoolId)) {
    return res.status(403).json({ error: "只有校管理员或平台管理员可以调整赛道与组别" });
  }
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，赛道与组别锁定" });
  const trackId = String(req.body?.trackId || team.trackId);
  const group = String(req.body?.group || team.group);
  if (!competition.tracks.some((track) => track.id === trackId)) return res.status(400).json({ error: "赛道不存在" });
  if (!competition.groups.includes(group)) return res.status(400).json({ error: "组别不存在" });
  team.trackId = trackId;
  team.group = group;
  log(db, account, "调整赛道与组别", team.name, `${trackId} / ${group}`, "完成");
  await persist();
  res.json({ ok: true });
});

app.get("/api/teams/:id/submissions", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (!canViewTeam(db, auth.account, team)) return res.status(403).json({ error: "无权查看该队伍材料" });
  const canReadFiles =
    auth.account.role === "super_admin" ||
    team.captainId === auth.account.id ||
    team.memberIds.includes(auth.account.id) ||
    [team.primaryAdvisorId, team.secondaryAdvisorId].includes(auth.account.id) ||
    isAssignedExpert(db, auth.account, team.competitionId, team.id);
  const rows = db.submissions
    .filter((submission) => submission.teamId === team.id)
    .map((submission) => ({
      ...submission,
      fileUrl: canReadFiles ? submission.fileUrl : ""
    }));
  res.json({ submissions: rows, canReadFiles, frozen: team.frozen, track: team.trackId });
});

app.post("/api/teams/:id/submissions/zip", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const track = competition.tracks.find((item) => item.id === team.trackId);
  if (!track || track.kind !== "works") return res.status(409).json({ error: "当前赛道不是作品赛道，请使用分题提交" });
  if (team.captainId !== auth.account.id) return res.status(403).json({ error: "作品 ZIP 只能由队长提交" });
  if (team.status !== "active") return res.status(409).json({ error: "队伍尚未通过校审" });
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，不能重复提交" });
  {
    const windowError = submissionWindowError(competition);
    if (windowError) return res.status(409).json({ error: windowError });
  }
  const fileName = String(req.body?.fileName || "").trim();
  if (!fileName) return res.status(400).json({ error: "请填写提交文件名" });
  const existing = db.submissions.find((submission) => submission.teamId === team.id && submission.kind === "zip");
  if (existing) db.submissions = db.submissions.filter((submission) => submission.id !== existing.id);
  db.submissions.push({
    id: `S-${randomUUID().slice(0, 5)}`,
    teamId: team.id,
    competitionId: competition.id,
    kind: "zip",
    trackId: track.id,
    questionNo: null,
    fileName,
    fileSizeMb: Number(req.body?.fileSizeMb || 0),
    fileUrl: String(req.body?.fileUrl || `oss://competition/${team.id}/${fileName}`),
    status: "submitted",
    uploadedBy: auth.account.id,
    uploadedByName: auth.account.name,
    updatedAt: new Date().toISOString(),
    submittedAt: new Date().toISOString()
  });
  freezeTeam(team, "作品 ZIP 已正式提交");
  log(db, auth.account, "提交作品 ZIP", team.name, fileName, "完成");
  await persist();
  res.json({ ok: true });
});

app.post("/api/teams/:id/submissions/answer", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const track = competition.tracks.find((item) => item.id === team.trackId);
  if (!track || track.kind !== "answers") return res.status(409).json({ error: "当前赛道不支持分题提交" });
  if (!team.memberIds.includes(auth.account.id)) return res.status(403).json({ error: "只有本队学生可以上传分题答案" });
  if (team.status !== "active") return res.status(409).json({ error: "队伍尚未通过校审" });
  if (team.frozen) return res.status(409).json({ error: "分题答案已正式提交，不能继续上传" });
  {
    const windowError = submissionWindowError(competition);
    if (windowError) return res.status(409).json({ error: windowError });
  }
  const questionNo = Number(req.body?.questionNo);
  const question = track.questions.find((item) => item.no === questionNo);
  if (!question) return res.status(400).json({ error: "题目不存在" });
  const fileName = String(req.body?.fileName || "").trim();
  if (!fileName) return res.status(400).json({ error: "请填写文件名" });
  const existing = db.submissions.find(
    (submission) => submission.teamId === team.id && submission.questionNo === questionNo && submission.kind === "answer"
  );
  if (existing) {
    // 草稿阶段同队同题重新上传覆盖当前文件，不会产生多份冲突记录。
    existing.fileName = fileName;
    existing.fileSizeMb = Number(req.body?.fileSizeMb || 0);
    existing.fileUrl = String(req.body?.fileUrl || `oss://competition/${team.id}/q${questionNo}/${fileName}`);
    existing.status = "draft";
    existing.uploadedBy = auth.account.id;
    existing.uploadedByName = auth.account.name;
    existing.updatedAt = new Date().toISOString();
    existing.submittedAt = null;
  } else {
    db.submissions.push({
      id: `S-${randomUUID().slice(0, 5)}`,
      teamId: team.id,
      competitionId: competition.id,
      kind: "answer",
      trackId: track.id,
      questionNo,
      fileName,
      fileSizeMb: Number(req.body?.fileSizeMb || 0),
      fileUrl: String(req.body?.fileUrl || `oss://competition/${team.id}/q${questionNo}/${fileName}`),
      status: "draft",
      uploadedBy: auth.account.id,
      uploadedByName: auth.account.name,
      updatedAt: new Date().toISOString(),
      submittedAt: null
    });
  }
  log(db, auth.account, "上传分题草稿", `${team.name} · 第 ${questionNo} 题`, fileName, "完成");
  await persist();
  res.json({ ok: true });
});

app.post("/api/teams/:id/submit", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.params.id);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const track = competition.tracks.find((item) => item.id === team.trackId);
  if (!track) return res.status(404).json({ error: "赛道不存在" });
  if (!team.memberIds.includes(auth.account.id)) return res.status(403).json({ error: "只有本队学生可以正式提交" });
  if (team.status !== "active") return res.status(409).json({ error: "队伍尚未通过校审" });
  if (team.frozen) return res.status(409).json({ error: "材料已正式提交，不能重复提交" });
  {
    const windowError = submissionWindowError(competition);
    if (windowError) return res.status(409).json({ error: windowError });
  }
  const answers = db.submissions.filter((submission) => submission.teamId === team.id && submission.kind === "answer");
  if (answers.length === 0) return res.status(409).json({ error: "至少上传一道分题答案后才能正式提交" });
  const now = new Date().toISOString();
  answers.forEach((submission) => {
    submission.status = "submitted";
    submission.submittedAt = now;
  });
  freezeTeam(team, "分题答案已正式提交");
  log(db, auth.account, "正式提交分题答案", team.name, `共 ${answers.length} 题，提交后材料锁定`, "完成");
  await persist();
  res.json({ ok: true, submitted: answers.length });
});

app.get("/api/review/queue", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  res.json({ queue: buildReviewQueue(getDb(), auth.account) });
});

app.post("/api/grades", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const account = auth.account;
  if (account.role !== "expert") {
    return res.status(403).json({ error: "管理流程不包含评分权，评分只能由已指派专家执行" });
  }
  if (account.qualification.expert !== "valid") return res.status(403).json({ error: "专家资格未核验" });
  const db = getDb();
  const team = db.teams.find((item) => item.id === req.body?.teamId);
  if (!team) return res.status(404).json({ error: "队伍不存在" });
  if (team.status !== "active") return res.status(409).json({ error: "队伍未通过校审，不能评分" });
  if (!isAssignedExpert(db, account, team.competitionId, team.id)) {
    return res.status(403).json({ error: "缺少赛事指派或队伍指派，不能评审该队" });
  }
  const conflict = hasConflict(db, account, team);
  if (conflict) return res.status(403).json({ error: conflict });
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  const track = competition.tracks.find((item) => item.id === team.trackId);
  if (!track) return res.status(404).json({ error: "赛道不存在" });
  const submitted = db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "submitted");
  if (submitted.length === 0) return res.status(409).json({ error: "该队伍尚无已提交材料" });

  const items = Array.isArray(req.body?.items) ? (req.body.items as { no: number; score: number }[]) : [];
  if (items.length !== track.questions.length) {
    return res.status(400).json({ error: `该赛道共 ${track.questions.length} 个评分项，需全部填写` });
  }
  let total = 0;
  for (const question of track.questions) {
    const item = items.find((row) => Number(row.no) === question.no);
    if (!item) return res.status(400).json({ error: `缺少第 ${question.no} 题评分` });
    const score = Number(item.score);
    if (!Number.isFinite(score) || score < 0 || score > question.maxScore) {
      return res.status(400).json({ error: `第 ${question.no} 题分值须在 0 到 ${question.maxScore} 之间` });
    }
    total += score;
  }
  const comment = String(req.body?.comment || "").trim();
  if (!comment) return res.status(400).json({ error: "请填写评语" });

  const existing = db.grades.find((grade) => grade.competitionId === competition.id && grade.teamId === team.id);
  const now = new Date().toISOString();
  if (existing) {
    // 每竞赛每队只有一条当前评分，修改会保留历史记录。
    existing.history.push({ at: now, by: account.name, total, comment });
    existing.items = items.map((item) => ({ no: Number(item.no), score: Number(item.score) }));
    existing.total = total;
    existing.comment = comment;
    existing.reviewerId = account.id;
    existing.reviewerName = account.name;
    existing.updatedAt = now;
    log(db, account, "更新评分", team.name, `总分 ${total}`, "完成");
  } else {
    db.grades.push({
      id: `G-${randomUUID().slice(0, 5)}`,
      competitionId: competition.id,
      teamId: team.id,
      trackId: track.id,
      reviewerId: account.id,
      reviewerName: account.name,
      items: items.map((item) => ({ no: Number(item.no), score: Number(item.score) })),
      total,
      comment,
      updatedAt: now,
      history: [{ at: now, by: account.name, total, comment }]
    });
    log(db, account, "提交评分", team.name, `总分 ${total}`, "完成");
  }
  await persist();
  res.json({ ok: true, total });
});

app.get("/api/results", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const competitionId = String(req.query.competitionId || "");
  const competition = competitionId
    ? db.competitions.find((item) => item.id === competitionId)
    : db.competitions.find((item) => item.status !== "draft" && item.stage === "初赛");
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (competition.status === "draft" && auth.account.role !== "super_admin") {
    return res.status(403).json({ error: "赛事尚未发布" });
  }

  const teams = scopeTeams(db, auth.account).filter((team) => team.competitionId === competition.id);
  const canSeeAllScores = auth.account.role === "super_admin";
  const rows = teams
    .map((team) => {
      const grade = db.grades.find((item) => item.competitionId === competition.id && item.teamId === team.id);
      const canSeeScore =
        canSeeAllScores ||
        team.captainId === auth.account.id ||
        team.memberIds.includes(auth.account.id) ||
        [team.primaryAdvisorId, team.secondaryAdvisorId].includes(auth.account.id) ||
        isAssignedExpert(db, auth.account, competition.id, team.id);
      return {
        ...teamBrief(db, team),
        grade: grade && canSeeScore ? { total: grade.total, reviewerName: grade.reviewerName, updatedAt: grade.updatedAt, comment: grade.comment } : null,
        awarded: competition.awards.find((award) => award.teamId === team.id) ?? null
      };
    })
    .sort((a, b) => (b.grade?.total ?? -1) - (a.grade?.total ?? -1));

  const child = db.competitions.find((item) => item.parentId === competition.id) ?? null;
  res.json({
    competition: {
      id: competition.id,
      title: competition.title,
      stage: competition.stage,
      status: competition.status,
      rankingPublished: competition.rankingPublished,
      awards: competition.rankingPublished ? competition.awards : [],
      submissionEnd: competition.submission.end
    },
    childCompetition: child ? { id: child.id, title: child.title, status: child.status } : null,
    rows,
    canAdvance: auth.account.role === "super_admin" && Boolean(child),
    canPublish: auth.account.role === "super_admin"
  });
});

app.post("/api/competitions/:id/advance", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "晋级由平台管理员确认" });
  const db = getDb();
  const competition = db.competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (competition.stage !== "初赛") return res.status(409).json({ error: "只有初赛可以晋级到决赛" });
  const child = db.competitions.find((item) => item.parentId === competition.id);
  if (!child) return res.status(409).json({ error: "该赛事未配置决赛，无法晋级" });
  const count = Math.max(1, Number(req.body?.count || 2));
  const candidates = db.teams
    .filter((team) => team.competitionId === competition.id && team.status === "active")
    .map((team) => ({ team, grade: db.grades.find((item) => item.competitionId === competition.id && item.teamId === team.id) }))
    .filter((row) => row.grade)
    .sort((a, b) => (b.grade?.total ?? 0) - (a.grade?.total ?? 0));

  const advanced: { id: string; name: string; score: number }[] = [];
  for (const row of candidates) {
    if (advanced.length >= count) break;
    const exists = db.teams.some(
      (team) => team.competitionId === child.id && team.name === row.team.name && team.schoolId === row.team.schoolId
    );
    if (exists) continue;
    const newTeam: Team = {
      ...row.team,
      id: `T-${randomUUID().slice(0, 6).toUpperCase()}`,
      competitionId: child.id,
      status: "active",
      createdBy: { id: auth.account.id, name: auth.account.name, role: "super_admin" },
      createdAt: new Date().toISOString(),
      review: {
        decision: "approved",
        by: auth.account.id,
        byName: auth.account.name,
        byRole: "super_admin",
        reason: "由初赛晋级生成，沿用初赛已校审资格",
        at: new Date().toISOString(),
        basis: "初赛晋级记录"
      },
      frozen: false,
      frozenAt: null,
      frozenReason: null,
      advancement: { fromCompetitionId: competition.id, at: new Date().toISOString() }
    };
    db.teams.push(newTeam);
    advanced.push({ id: newTeam.id, name: newTeam.name, score: row.grade?.total ?? 0 });
  }
  if (advanced.length === 0) return res.status(409).json({ error: "没有可晋级的已评分队伍" });
  if (child.status === "draft") child.status = "registration";
  log(db, auth.account, "晋级管理", competition.shortName, `晋级 ${advanced.length} 支队伍至决赛`, "完成");
  await persist();
  res.json({ advanced });
});

app.post("/api/competitions/:id/publish", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "结果发布由平台管理员执行" });
  const db = getDb();
  const competition = db.competitions.find((item) => item.id === req.params.id);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (competition.rankingPublished) return res.status(409).json({ error: "结果已公示" });
  const graded = db.teams
    .filter((team) => team.competitionId === competition.id && team.status === "active")
    .map((team) => ({ team, grade: db.grades.find((item) => item.competitionId === competition.id && item.teamId === team.id) }))
    .filter((row) => row.grade)
    .sort((a, b) => (b.grade?.total ?? 0) - (a.grade?.total ?? 0));
  if (graded.length === 0) return res.status(409).json({ error: "尚无已评分队伍，不能公示" });
  const awards = ["一等奖", "二等奖", "三等奖"];
  competition.awards = graded.slice(0, 3).map((row, index) => ({
    teamId: row.team.id,
    teamName: row.team.name,
    schoolName: row.team.schoolName,
    rank: index + 1,
    award: awards[Math.min(index, 2)],
    score: row.grade?.total ?? 0
  }));
  competition.rankingPublished = true;
  log(db, auth.account, "结果公示", competition.shortName, `公示 ${competition.awards.length} 支获奖队伍`, "完成");
  await persist();
  res.json({ awards: competition.awards });
});

app.get("/api/experts", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "只有平台管理员可以查看专家库" });
  const db = getDb();
  res.json({
    experts: db.accounts
      .filter((account) => account.role === "expert")
      .map((account) => ({ id: account.id, name: account.name, account: account.account, schoolName: account.schoolName, qualification: account.qualification.expert }))
  });
});

app.get("/api/assignments", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const rows =
    auth.account.role === "super_admin"
      ? db.assignments
      : auth.account.role === "expert"
        ? db.assignments.filter((item) => item.expertId === auth.account.id)
        : [];
  res.json({ assignments: rows });
});

app.post("/api/experts/assign", async (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  if (auth.account.role !== "super_admin") return res.status(403).json({ error: "专家指派由平台管理员执行" });
  const db = getDb();
  const expertId = String(req.body?.expertId || "");
  const competitionId = String(req.body?.competitionId || "");
  const teamIds = Array.isArray(req.body?.teamIds) ? (req.body.teamIds as string[]) : [];
  const expert = db.accounts.find((account) => account.id === expertId && account.role === "expert");
  if (!expert) return res.status(404).json({ error: "专家不存在" });
  if (expert.qualification.expert !== "valid") return res.status(403).json({ error: "专家资格未核验，不能指派" });
  const competition = db.competitions.find((item) => item.id === competitionId);
  if (!competition) return res.status(404).json({ error: "赛事不存在" });
  if (teamIds.length === 0) return res.status(400).json({ error: "请选择至少一支队伍" });
  const conflicts: string[] = [];
  for (const teamId of teamIds) {
    const team = db.teams.find((item) => item.id === teamId && item.competitionId === competitionId);
    if (!team) return res.status(404).json({ error: "队伍不存在或不属于该赛事" });
    const conflict = hasConflict(db, expert, team);
    if (conflict) conflicts.push(`${team.name}：${conflict}`);
  }
  if (conflicts.length) return res.status(409).json({ error: `存在利益冲突，未完成指派。${conflicts.join("；")}` });

  if (!db.appointments.some((item) => item.competitionId === competitionId && item.expertId === expert.id)) {
    db.appointments.push({
      expertId: expert.id,
      expertName: expert.name,
      competitionId,
      appointedBy: auth.account.name,
      appointedAt: new Date().toISOString()
    });
  }
  for (const teamId of teamIds) {
    if (db.assignments.some((item) => item.competitionId === competitionId && item.teamId === teamId && item.expertId === expert.id)) continue;
    db.assignments.push({
      expertId: expert.id,
      expertName: expert.name,
      competitionId,
      teamId,
      appointedBy: auth.account.name,
      appointedAt: new Date().toISOString()
    });
  }
  log(db, auth.account, "指派评审专家", `${expert.name} → ${competition.shortName}`, `队伍：${teamIds.join("、")}`, "完成");
  await persist();
  res.json({ ok: true });
});

app.get("/api/questions", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const bank = String(req.query.bank || "all");
  const type = String(req.query.type || "all");
  res.json({
    banks: [...new Set(db.questions.map((question) => question.bank))],
    questions: db.questions
      .filter((question) => (bank === "all" || question.bank === bank) && (type === "all" || question.type === type))
      .map((question) => ({ ...question, answer: auth.account.role === "super_admin" ? question.answer : "" }))
  });
});

app.get("/api/papers", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  res.json({
    papers: db.papers.map((paper) => ({
      ...paper,
      questions: paper.questionIds
        .map((id) => db.questions.find((question) => question.id === id))
        .filter(Boolean)
        .map((question) => ({ id: question!.id, bank: question!.bank, type: question!.type, stem: question!.stem, options: question!.options }))
    }))
  });
});

app.post("/api/questions/:id/check", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  const db = getDb();
  const question = db.questions.find((item) => item.id === req.params.id);
  if (!question) return res.status(404).json({ error: "题目不存在" });
  const answer = String(req.body?.answer || "").trim();
  const correct = question.type === "blank" || question.type === "code"
    ? answer.length > 0
    : answer.replace(/\s/g, "").toUpperCase() === question.answer.replace(/\s/g, "").toUpperCase();
  res.json({ correct, answer: question.answer, analysis: question.analysis });
});

app.get("/api/logs", (req, res) => {
  const auth = authenticate(req, res);
  if (!auth) return;
  res.json({ logs: scopeLogs(getDb(), auth.account).slice(0, 120) });
});

app.get("/api/matrix", (_req, res) => {
  res.json({
    matrix: [
      { action: "配置 / 发布 / 结束赛事", super_admin: "全平台", school_admin: "无", advisor: "无", expert: "无", student: "无" },
      { action: "核验专家、指派评审", super_admin: "全平台", school_admin: "无", advisor: "无", expert: "无", student: "无" },
      { action: "创建参赛队伍", super_admin: "仅晋级生成", school_admin: "本校代建，直接通过", advisor: "为本校学生代建，待校审", expert: "无", student: "自建，待校审" },
      { action: "审核队伍资格", super_admin: "跨校复核", school_admin: "仅本校（须核验）", advisor: "无", expert: "无", student: "无" },
      { action: "队伍成员 / 队长转让", super_admin: "无普通队务", school_admin: "无普通队务", advisor: "关联队伍（不含队长转让）", expert: "无", student: "队长管理本队" },
      { action: "作品 ZIP 提交", super_admin: "无", school_admin: "无", advisor: "无", expert: "无", student: "已校审本队队长" },
      { action: "分题答案上传 / 正式提交", super_admin: "无", school_admin: "无", advisor: "无", expert: "无", student: "已校审本队任一成员" },
      { action: "竞赛评分", super_admin: "不直接评分", school_admin: "无", advisor: "指导身份无评分权", expert: "资格有效 + 赛事指派 + 队伍指派", student: "无" },
      { action: "晋级 / 结果公示", super_admin: "管理", school_admin: "无", advisor: "无", expert: "无", student: "查看已公示内容" }
    ],
    boundaries: [
      "报名关闭（closed）不等于禁止提交，ended 才禁止提交，且仍需满足赛道时间窗。",
      "正式提交后队伍名单、指导关系与赛道组别锁定，所有变更入口统一检查冻结状态。",
      "每竞赛每队只有一条当前评分，修改保留历史记录；不宣称多专家独立评分汇总。",
      "专家资格、赛事指派、队伍指派缺一不可；关联老师与参赛者必须回避。",
      "校管理员只能审核本校队伍，代建队伍直接通过并记录资格确认人及依据。"
    ]
  });
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "服务端错误" });
});

app.listen(port, "127.0.0.1", () => console.log(`Competition API: http://127.0.0.1:${port}`));

/* --------------------------------- 工具函数 --------------------------------- */

function bearer(req: express.Request): string | null {
  const header = String(req.headers.authorization || "");
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

function authenticate(req: express.Request, res: express.Response): { account: Account } | null {
  const token = bearer(req);
  const accountId = token ? sessions.get(token) : undefined;
  if (!token || !accountId) {
    res.status(401).json({ error: "未登录或登录已过期" });
    return null;
  }
  const account = getDb().accounts.find((item) => item.id === accountId);
  if (!account) {
    res.status(401).json({ error: "账号不存在" });
    return null;
  }
  return { account };
}

function sessionUser(account: Account) {
  return {
    id: account.id,
    account: account.account,
    name: account.name,
    role: account.role,
    title: account.title,
    schoolId: account.schoolId,
    schoolName: account.schoolName,
    department: account.department,
    qualification: account.qualification
  };
}

function isRegistrationOpen(competition: Competition) {
  const now = Date.now();
  return now >= new Date(competition.registration.start).getTime() && now <= new Date(competition.registration.end).getTime();
}

function submissionWindowError(competition: Competition): string | null {
  // closed 仍可能提交材料，只有 ended 或超出时间窗才拒绝。
  if (competition.status === "ended") return "赛事已结束，不能提交材料";
  const now = Date.now();
  if (now < new Date(competition.submission.start).getTime() || now > new Date(competition.submission.end).getTime()) {
    return "不在材料提交时间窗内";
  }
  return null;
}

function freezeTeam(team: Team, reason: string) {
  team.frozen = true;
  team.frozenAt = new Date().toISOString();
  team.frozenReason = reason;
}

function hasTeamInCompetition(db: Database, accountId: string, competitionId: string) {
  return db.teams.some(
    (team) =>
      team.competitionId === competitionId &&
      team.status !== "rejected" &&
      (team.captainId === accountId || team.memberIds.includes(accountId))
  );
}

function myTeamIds(db: Database, account: Account) {
  return db.teams
    .filter(
      (team) =>
        team.captainId === account.id ||
        team.memberIds.includes(account.id) ||
        team.primaryAdvisorId === account.id ||
        team.secondaryAdvisorId === account.id
    )
    .map((team) => team.id);
}

function scopeTeams(db: Database, account: Account) {
  if (account.role === "super_admin") return db.teams;
  if (account.role === "school_admin") return db.teams.filter((team) => team.schoolId === account.schoolId);
  if (account.role === "advisor") {
    return db.teams.filter((team) => team.primaryAdvisorId === account.id || team.secondaryAdvisorId === account.id);
  }
  if (account.role === "student") {
    return db.teams.filter((team) => team.captainId === account.id || team.memberIds.includes(account.id));
  }
  return db.teams.filter((team) => isAssignedExpert(db, account, team.competitionId, team.id));
}

function canViewTeam(db: Database, account: Account, team: Team) {
  if (account.role === "super_admin") return true;
  if (account.role === "school_admin") return team.schoolId === account.schoolId;
  if (account.role === "student") return team.captainId === account.id || team.memberIds.includes(account.id);
  if (account.role === "advisor") return team.primaryAdvisorId === account.id || team.secondaryAdvisorId === account.id;
  return isAssignedExpert(db, account, team.competitionId, team.id);
}

function isAssignedExpert(db: Database, account: Account, competitionId: string, teamId: string) {
  if (account.role !== "expert" || account.qualification.expert !== "valid") return false;
  const appointed = db.appointments.some((item) => item.expertId === account.id && item.competitionId === competitionId);
  const assigned = db.assignments.some(
    (item) => item.expertId === account.id && item.competitionId === competitionId && item.teamId === teamId
  );
  return appointed && assigned;
}

function hasConflict(db: Database, account: Account, team: Team): string | null {
  if (team.captainId === account.id || team.memberIds.includes(account.id)) {
    return "该专家是本队参赛者，需要回避";
  }
  if (team.primaryAdvisorId === account.id || team.secondaryAdvisorId === account.id) {
    return "该专家是本队指导老师，需要回避";
  }
  return null;
}

function teamBrief(db: Database, team: Team, viewer?: Account) {
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  const track = competition?.tracks.find((item) => item.id === team.trackId);
  const grade = db.grades.find((item) => item.competitionId === team.competitionId && item.teamId === team.id);
  return {
    id: team.id,
    name: team.name,
    competitionId: team.competitionId,
    competitionName: competition?.shortName ?? "",
    stage: competition?.stage ?? "初赛",
    schoolId: team.schoolId,
    schoolName: team.schoolName,
    trackId: team.trackId,
    trackName: track?.name ?? "",
    trackKind: track?.kind ?? "answers",
    group: team.group,
    status: team.status,
    captainName: db.accounts.find((item) => item.id === team.captainId)?.name ?? "",
    memberCount: team.memberIds.length,
    submittedCount: db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "submitted").length,
    draftCount: db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "draft").length,
    frozen: team.frozen,
    frozenReason: team.frozenReason,
    score: viewer && !canSeeScore(db, viewer, team) ? null : grade?.total ?? null,
    review: team.review
  };
}

function canSeeScore(db: Database, viewer: Account, team: Team) {
  if (viewer.role === "super_admin") return true;
  if (viewer.role === "student") return team.captainId === viewer.id || team.memberIds.includes(viewer.id);
  if (viewer.role === "advisor") return team.primaryAdvisorId === viewer.id || team.secondaryAdvisorId === viewer.id;
  if (viewer.role === "expert") return isAssignedExpert(db, viewer, team.competitionId, team.id);
  return false;
}

function teamDetail(db: Database, team: Team, viewer: Account, withSubmissions: boolean) {
  const competition = db.competitions.find((item) => item.id === team.competitionId);
  const track = competition?.tracks.find((item) => item.id === team.trackId);
  const grade = db.grades.find((item) => item.competitionId === team.competitionId && item.teamId === team.id);
  const captain = db.accounts.find((item) => item.id === team.captainId);
  const members = team.memberIds.map((id) => {
    const account = db.accounts.find((item) => item.id === id);
    return { id, name: account?.name ?? id, studentNo: account?.studentNo ?? "", department: account?.department ?? "" };
  });
  const primary = db.accounts.find((item) => item.id === team.primaryAdvisorId);
  const secondary = db.accounts.find((item) => item.id === team.secondaryAdvisorId);
  const joinRequests = db.joinRequests.filter((request) => request.teamId === team.id && request.status === "pending");
  return {
    ...teamBrief(db, team, viewer),
    captainId: team.captainId,
    captainName: captain?.name ?? "",
    members,
    primaryAdvisor: primary ? { id: primary.id, name: primary.name, schoolName: primary.schoolName } : null,
    secondaryAdvisor: secondary ? { id: secondary.id, name: secondary.name, schoolName: secondary.schoolName } : null,
    createdAt: team.createdAt,
    createdBy: team.createdBy,
    frozenAt: team.frozenAt,
    advancement: team.advancement,
    joinRequests,
    trackQuestions: track?.questions ?? [],
    grade: grade && canSeeScore(db, viewer, team) ? { total: grade.total, items: grade.items, comment: grade.comment, reviewerName: grade.reviewerName, updatedAt: grade.updatedAt } : null,
    submissions: withSubmissions
      ? db.submissions
          .filter((submission) => submission.teamId === team.id)
          .map((submission) => ({ ...submission }))
      : []
  };
}

function buildReviewQueue(db: Database, account: Account) {
  if (account.role !== "expert" || account.qualification.expert !== "valid") return [];
  return db.assignments
    .filter((assignment) => assignment.expertId === account.id)
    .map((assignment) => {
      const team = db.teams.find((item) => item.id === assignment.teamId);
      if (!team) return null;
      const competition = db.competitions.find((item) => item.id === team.competitionId);
      const track = competition?.tracks.find((item) => item.id === team.trackId);
      const submissions = db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "submitted");
      const grade = db.grades.find((item) => item.competitionId === team.competitionId && item.teamId === team.id);
      const conflict = hasConflict(db, account, team);
      return {
        teamId: team.id,
        teamName: team.name,
        competitionId: team.competitionId,
        competitionName: competition?.shortName ?? "",
        schoolName: team.schoolName,
        trackId: team.trackId,
        trackName: track?.name ?? "",
        questions: track?.questions ?? [],
        submittedCount: submissions.length,
        submissions: submissions.map((submission) => ({
          id: submission.id,
          kind: submission.kind,
          questionNo: submission.questionNo,
          fileName: submission.fileName,
          fileSizeMb: submission.fileSizeMb,
          fileUrl: submission.fileUrl,
          submittedAt: submission.submittedAt
        })),
        existingGrade: grade ? { total: grade.total, items: grade.items, comment: grade.comment, updatedAt: grade.updatedAt, reviewerName: grade.reviewerName } : null,
        conflict
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
}

function buildTasks(db: Database, account: Account) {
  const tasks: { tone: "blue" | "amber" | "rose" | "green"; title: string; hint: string; href: string }[] = [];
  if (account.role === "super_admin") {
    const drafts = db.competitions.filter((competition) => competition.status === "draft").length;
    if (drafts) tasks.push({ tone: "amber", title: `${drafts} 场赛事仍是草稿`, hint: "配置完成后发布并开放报名", href: "/competitions" });
    const pending = db.teams.filter((team) => team.status === "pending_school_review").length;
    if (pending) tasks.push({ tone: "rose", title: `${pending} 支队伍待校审`, hint: "校管未及时处理时可跨校复核", href: "/competitions" });
    const graded = db.teams.filter((team) => team.status === "active" && db.grades.some((grade) => grade.teamId === team.id)).length;
    if (graded) tasks.push({ tone: "green", title: `${graded} 支队伍已有评分`, hint: "可处理晋级或公示结果", href: "/results" });
  }
  if (account.role === "school_admin") {
    const pending = db.teams.filter((team) => team.schoolId === account.schoolId && team.status === "pending_school_review");
    if (pending.length) tasks.push({ tone: "amber", title: `${pending.length} 支本校队伍待审核`, hint: "核对成员学号与指导关系后通过或退回", href: "/teams" });
  }
  if (account.role === "advisor") {
    const related = db.teams.filter((team) => team.primaryAdvisorId === account.id || team.secondaryAdvisorId === account.id);
    const pending = related.filter((team) => team.status === "pending_school_review").length;
    if (pending) tasks.push({ tone: "amber", title: `${pending} 支关联队伍待校审`, hint: "可先检查成员与指导关系", href: "/teams" });
    const requests = db.joinRequests.filter(
      (request) => request.status === "pending" && related.some((team) => team.id === request.teamId)
    ).length;
    if (requests) tasks.push({ tone: "blue", title: `${requests} 条入队申请待确认`, hint: "确认后成员加入队伍", href: "/teams" });
  }
  if (account.role === "student") {
    const myTeams = db.teams.filter((team) => team.captainId === account.id || team.memberIds.includes(account.id));
    for (const team of myTeams) {
      if (team.status === "pending_school_review") {
        tasks.push({ tone: "amber", title: `「${team.name}」待校审`, hint: "校审通过后才能提交材料", href: "/teams" });
      }
      const drafts = db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "draft").length;
      if (drafts) tasks.push({ tone: "blue", title: `「${team.name}」有 ${drafts} 题草稿`, hint: "可继续上传或正式提交（提交后锁定）", href: `/teams?team=${team.id}` });
      if (team.frozen) tasks.push({ tone: "green", title: `「${team.name}」材料已锁定`, hint: team.frozenReason ?? "", href: `/teams?team=${team.id}` });
    }
    const invites = db.joinRequests.filter((request) => request.studentId === account.id && request.status === "pending" && request.direction === "invite");
    if (invites.length) tasks.push({ tone: "rose", title: `${invites.length} 条入队邀请`, hint: "确认后加入队伍", href: "/teams" });
  }
  if (account.role === "expert") {
    const queue = buildReviewQueue(db, account).filter((row) => !row.existingGrade);
    if (queue.length) tasks.push({ tone: "blue", title: `${queue.length} 支指派队伍待评分`, hint: "只读已提交材料，评语与分数会记录", href: "/review" });
  }
  return tasks;
}

function scopeLogs(db: Database, account: Account) {
  if (account.role === "super_admin") return [...db.logs].sort((a, b) => b.at.localeCompare(a.at));
  const teamNames = scopeTeams(db, account).map((team) => team.name);
  return db.logs
    .filter(
      (log) =>
        log.actorId === account.id ||
        teamNames.some((name) => log.targetName.includes(name)) ||
        log.targetName.includes(account.name)
    )
    .sort((a, b) => b.at.localeCompare(a.at));
}

function log(db: Database, account: Account, action: string, targetName: string, detail: string, result: "通过" | "驳回" | "完成" | "失败") {
  db.logs.unshift({
    id: `LG-${randomUUID().slice(0, 5)}`,
    actorId: account.id,
    actorName: account.name,
    action,
    targetName,
    detail,
    result,
    at: new Date().toISOString()
  });
}

function applyAutoSubmit(db: Database) {
  // 赛道截止后，草稿由业务调用统一转为正式提交，避免前端绕过锁定。
  const now = Date.now();
  for (const competition of db.competitions) {
    if (competition.status === "ended") continue;
    if (now <= new Date(competition.submission.end).getTime()) continue;
    for (const team of db.teams.filter((item) => item.competitionId === competition.id && !item.frozen)) {
      const drafts = db.submissions.filter((submission) => submission.teamId === team.id && submission.status === "draft");
      if (drafts.length === 0) continue;
      const at = new Date().toISOString();
      drafts.forEach((submission) => {
        submission.status = "submitted";
        submission.submittedAt = at;
      });
      freezeTeam(team, "赛道截止，草稿自动转为正式提交");
    }
  }
}
