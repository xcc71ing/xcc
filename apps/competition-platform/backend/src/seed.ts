/**
 * 竞赛平台演示种子。
 * 包含 4 场赛事、5 支队伍、题库与试卷；决赛默认 0 队，
 * 用于现场演示“晋级生成决赛队伍”。
 */
import type { Account, Competition, Database, Grade, Question, Team, Track } from "./types.js";

const PASSWORD = "123456";

function accounts(): Account[] {
  const base = { qualification: { school: true, expert: "missing" as const, advisor: false }, password: PASSWORD };
  return [
    { ...base, id: "A-001", account: "P-001", name: "周明远", role: "super_admin", title: "平台负责人", schoolId: null, schoolName: null, department: "平台治理部" },
    { ...base, id: "A-002", account: "T-2001", name: "李若岚", role: "school_admin", title: "教务科科长", schoolId: "SCH-QM", schoolName: "启明大学", department: "教务处" },
    { ...base, id: "A-003", account: "T-2201", name: "郭景铄", role: "school_admin", title: "实训中心主任", schoolId: "SCH-BC", schoolName: "北辰职业技术学院", department: "实训中心" },
    { ...base, id: "A-004", account: "T-2002", name: "王启航", role: "advisor", title: "副教授", schoolId: "SCH-QM", schoolName: "启明大学", department: "计算机学院", qualification: { school: true, expert: "missing", advisor: true } },
    { ...base, id: "A-005", account: "T-2101", name: "林知夏", role: "advisor", title: "讲师", schoolId: "SCH-HT", schoolName: "海棠学院", department: "数据科学系", qualification: { school: true, expert: "missing", advisor: true } },
    { ...base, id: "A-006", account: "P-002", name: "陆维", role: "expert", title: "评审专家", schoolId: null, schoolName: null, department: "赛事评审组", qualification: { school: true, expert: "valid", advisor: false } },
    { ...base, id: "A-007", account: "T-2102", name: "何嘉树", role: "expert", title: "高级工程师", schoolId: "SCH-HT", schoolName: "海棠学院", department: "产业研究中心", qualification: { school: true, expert: "valid", advisor: false } },
    { ...base, id: "A-008", account: "T-2003", name: "陈思齐", role: "expert", title: "研究员", schoolId: "SCH-QM", schoolName: "启明大学", department: "人工智能研究院", qualification: { school: true, expert: "pending", advisor: false } },
    { ...base, id: "A-101", account: "2024010101", name: "赵清禾", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "软件工程 2024 级", studentNo: "2024010101" },
    { ...base, id: "A-102", account: "2024010118", name: "孙一鸣", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "软件工程 2024 级", studentNo: "2024010118" },
    { ...base, id: "A-103", account: "2024010126", name: "宋予宁", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "数字媒体 2024 级", studentNo: "2024010126" },
    { ...base, id: "A-104", account: "2023010133", name: "沈知远", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "软件工程 2023 级", studentNo: "2023010133" },
    { ...base, id: "A-105", account: "2024020120", name: "顾语", role: "student", title: "本科生", schoolId: "SCH-HT", schoolName: "海棠学院", department: "数据科学 2024 级", studentNo: "2024020120" },
    { ...base, id: "A-106", account: "2023010107", name: "陆星川", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "计算机科学 2023 级", studentNo: "2023010107" },
    { ...base, id: "A-107", account: "2023010112", name: "周可", role: "student", title: "本科生", schoolId: "SCH-QM", schoolName: "启明大学", department: "计算机科学 2023 级", studentNo: "2023010112" },
    { ...base, id: "A-108", account: "2024020105", name: "许安然", role: "student", title: "本科生", schoolId: "SCH-HT", schoolName: "海棠学院", department: "软件工程 2024 级", studentNo: "2024020105" },
    { ...base, id: "A-109", account: "2023030201", name: "韩星野", role: "student", title: "高职学生", schoolId: "SCH-BC", schoolName: "北辰职业技术学院", department: "智能制造 2023 级", studentNo: "2023030201" },
    { ...base, id: "A-110", account: "2023030208", name: "陈皓", role: "student", title: "高职学生", schoolId: "SCH-BC", schoolName: "北辰职业技术学院", department: "智能制造 2023 级", studentNo: "2023030208" },
    { ...base, id: "A-111", account: "2024020111", name: "程墨", role: "student", title: "本科生", schoolId: "SCH-HT", schoolName: "海棠学院", department: "软件工程 2024 级", studentNo: "2024020111" }
  ];
}

const SOFTWARE: Track = {
  id: "TRK-SW",
  name: "软件应用",
  kind: "answers",
  description: "按分题提交方案、代码与测试说明，可由本队任一学生上传并按题计分。",
  questions: [
    { no: 1, title: "需求分析与方案设计", maxScore: 30 },
    { no: 2, title: "核心算法与工程实现", maxScore: 40 },
    { no: 3, title: "运行说明与测试验证", maxScore: 30 }
  ]
};

const HARDWARE: Track = {
  id: "TRK-HW",
  name: "硬件创新",
  kind: "answers",
  description: "硬件方案与联调实测分题提交，重点考察可实现性与现场稳定性。",
  questions: [
    { no: 1, title: "硬件选型与系统方案", maxScore: 40 },
    { no: 2, title: "联调实测与可靠性", maxScore: 60 }
  ]
};

const WORKS: Track = {
  id: "TRK-WORK",
  name: "开放作品",
  kind: "works",
  description: "以完整作品 ZIP 提交，由队长统一上传，提交后材料与名单冻结。",
  questions: [
    { no: 1, title: "作品完成度", maxScore: 40 },
    { no: 2, title: "创新性与展示效果", maxScore: 60 }
  ]
};

const ROBOT: Track = {
  id: "TRK-ROBOT",
  name: "机器人开发",
  kind: "answers",
  description: "控制方案与场景实测分题提交。",
  questions: [
    { no: 1, title: "控制方案与安全设计", maxScore: 40 },
    { no: 2, title: "场景实测与性能指标", maxScore: 60 }
  ]
};

const SCENE: Track = {
  id: "TRK-SCENE",
  name: "场景方案",
  kind: "works",
  description: "以场景方案与演示材料 ZIP 提交。",
  questions: [
    { no: 1, title: "场景价值与方案完整度", maxScore: 40 },
    { no: 2, title: "落地可行性与演示效果", maxScore: 60 }
  ]
};

const DATA_TRACK: Track = {
  id: "TRK-STORY",
  name: "数据叙事",
  kind: "works",
  description: "提交数据可视化作品与设计说明。",
  questions: [
    { no: 1, title: "数据质量与表达准确性", maxScore: 40 },
    { no: 2, title: "叙事结构与视觉呈现", maxScore: 60 }
  ]
};

function competitions(): Competition[] {
  return [
    {
      id: "C-AI-2026",
      title: "2026 高校人工智能应用创新挑战赛",
      shortName: "AI 应用创新赛",
      organizer: "省高校人工智能教学联盟",
      stage: "初赛",
      parentId: null,
      status: "running",
      description: "面向本科与高职学生的 AI 应用创新赛事，覆盖软件应用、硬件创新与开放作品三个赛道。初赛按赛道与组别分别评审，晋级队伍进入决赛。",
      tracks: [SOFTWARE, HARDWARE, WORKS],
      groups: ["本科组", "高职组"],
      registration: { start: "2026-11-20T09:00:00+08:00", end: "2026-12-28T18:00:00+08:00" },
      submission: { start: "2026-12-01T09:00:00+08:00", end: "2027-01-18T23:59:00+08:00" },
      rules: [
        "学生自建队伍进入待校审，校管理员代建本校队伍直接通过。",
        "作品 ZIP 由队长提交；分题答案可由本队任一学生上传，正式提交后锁定。",
        "正式提交后队伍名单与指导关系冻结，不能通过其他入口绕过。",
        "专家必须同时具备专家资格、赛事指派和队伍指派，关联老师与参赛者回避。"
      ],
      rankingPublished: false,
      awards: [],
      createdAt: "2026-11-12T10:00:00+08:00"
    },
    {
      id: "C-AI-2026-F",
      title: "2026 高校人工智能应用创新挑战赛 · 决赛",
      shortName: "AI 应用创新赛决赛",
      organizer: "省高校人工智能教学联盟",
      stage: "决赛",
      parentId: "C-AI-2026",
      status: "running",
      description: "初赛晋级队伍进入决赛，决赛不开放重新建队，名单与指导关系按初赛提交状态锁定。",
      tracks: [SOFTWARE, HARDWARE, WORKS],
      groups: ["本科组", "高职组"],
      registration: { start: "2027-01-19T09:00:00+08:00", end: "2027-01-25T18:00:00+08:00" },
      submission: { start: "2027-02-01T09:00:00+08:00", end: "2027-02-25T23:59:00+08:00" },
      rules: ["决赛队伍由晋级生成，不开放新建队伍。", "初赛材料不自动带入决赛，需按决赛赛道重新提交。"],
      rankingPublished: false,
      awards: [],
      createdAt: "2026-11-12T10:05:00+08:00"
    },
    {
      id: "C-ROBOT-2026",
      title: "2026 智能机器人场景应用竞赛",
      shortName: "机器人场景赛",
      organizer: "省职业教育实训中心",
      stage: "初赛",
      parentId: null,
      status: "closed",
      description: "面向机器人、智能制造相关专业的场景应用赛事，初赛结果已公示，报名关闭但材料提交仍按时间窗处理。",
      tracks: [ROBOT, SCENE],
      groups: ["本科组", "高职组"],
      registration: { start: "2026-10-20T09:00:00+08:00", end: "2026-11-20T18:00:00+08:00" },
      submission: { start: "2026-11-01T09:00:00+08:00", end: "2026-12-20T23:59:00+08:00" },
      rules: ["报名已关闭，已通过校审的队伍仍可在提交窗口内提交材料。", "初赛结果按成绩公示，获奖名单以发布状态为准。"],
      rankingPublished: true,
      awards: [
        { teamId: "T-1002", teamName: "北辰机甲", schoolName: "北辰职业技术学院", rank: 1, award: "一等奖", score: 88 },
        { teamId: "T-1004", teamName: "边界实验组", schoolName: "启明大学", rank: 2, award: "二等奖", score: 85 }
      ],
      createdAt: "2026-10-12T10:00:00+08:00"
    },
    {
      id: "C-DATA-2027",
      title: "2027 数据可视化邀请赛",
      shortName: "数据可视化赛",
      organizer: "省高校数据科学联盟",
      stage: "初赛",
      parentId: null,
      status: "draft",
      description: "筹备中的邀请赛，尚未发布，仅平台管理员可见。",
      tracks: [DATA_TRACK],
      groups: ["本科组"],
      registration: { start: "2027-03-01T09:00:00+08:00", end: "2027-03-20T18:00:00+08:00" },
      submission: { start: "2027-03-21T09:00:00+08:00", end: "2027-04-10T23:59:00+08:00" },
      rules: ["赛事尚在筹备，不对外开放报名。"],
      rankingPublished: false,
      awards: [],
      createdAt: "2026-12-10T10:00:00+08:00"
    }
  ];
}

type TeamSeed = Omit<Team, "createdBy" | "review" | "frozen" | "frozenAt" | "frozenReason" | "advancement"> & {
  createdBy?: Team["createdBy"];
  review?: Team["review"];
  frozen?: Partial<Pick<Team, "frozen" | "frozenAt" | "frozenReason">>;
  advancement?: Team["advancement"];
};

function teamSeed(input: TeamSeed): Team {
  return {
    ...input,
    createdBy: input.createdBy ?? { id: "A-101", name: "赵清禾", role: "student" },
    review: input.review ?? null,
    frozen: input.frozen?.frozen ?? false,
    frozenAt: input.frozen?.frozenAt ?? null,
    frozenReason: input.frozen?.frozenReason ?? null,
    advancement: input.advancement ?? null
  };
}

function teams(): Team[] {
  const approved = (by: string, byName: string, byRole: "school_admin" | "super_admin", reason: string, at: string, basis: string) =>
    ({ decision: "approved" as const, by, byName, byRole, reason, at, basis });

  return [
    teamSeed({
      id: "T-1001",
      competitionId: "C-AI-2026",
      name: "星图智能",
      schoolId: "SCH-QM",
      schoolName: "启明大学",
      trackId: "TRK-SW",
      group: "本科组",
      status: "active",
      captainId: "A-101",
      memberIds: ["A-101", "A-102", "A-103"],
      primaryAdvisorId: "A-004",
      secondaryAdvisorId: "A-005",
      createdAt: "2026-11-22T14:20:00+08:00",
      review: approved("A-002", "李若岚", "school_admin", "成员学号与本校名册一致", "2026-11-23T09:10:00+08:00", "学号名册 + 指导教师确认"),
      frozen: { frozen: true, frozenAt: "2026-12-11T21:36:00+08:00", frozenReason: "分题答案已正式提交，名单与材料冻结" }
    }),
    teamSeed({
      id: "T-1002",
      competitionId: "C-ROBOT-2026",
      name: "北辰机甲",
      schoolId: "SCH-BC",
      schoolName: "北辰职业技术学院",
      trackId: "TRK-ROBOT",
      group: "高职组",
      status: "active",
      captainId: "A-109",
      memberIds: ["A-109", "A-110"],
      primaryAdvisorId: "A-005",
      secondaryAdvisorId: null,
      createdAt: "2026-10-28T10:30:00+08:00",
      createdBy: { id: "A-003", name: "郭景铄", role: "school_admin" },
      review: approved("A-003", "郭景铄", "school_admin", "校管代建，资格已确认", "2026-10-28T10:30:00+08:00", "本校名册 + 代建记录"),
      frozen: { frozen: true, frozenAt: "2026-12-10T16:28:00+08:00", frozenReason: "分题答案已正式提交" }
    }),
    teamSeed({
      id: "T-1003",
      competitionId: "C-AI-2026",
      name: "海棠智检",
      schoolId: "SCH-HT",
      schoolName: "海棠学院",
      trackId: "TRK-SW",
      group: "本科组",
      status: "pending_school_review",
      captainId: "A-108",
      memberIds: ["A-108", "A-111"],
      primaryAdvisorId: "A-005",
      secondaryAdvisorId: null,
      createdAt: "2026-12-11T16:40:00+08:00",
      createdBy: { id: "A-108", name: "许安然", role: "student" }
    }),
    teamSeed({
      id: "T-1004",
      competitionId: "C-ROBOT-2026",
      name: "边界实验组",
      schoolId: "SCH-QM",
      schoolName: "启明大学",
      trackId: "TRK-SCENE",
      group: "本科组",
      status: "active",
      captainId: "A-106",
      memberIds: ["A-106", "A-107"],
      primaryAdvisorId: "A-004",
      secondaryAdvisorId: null,
      createdAt: "2026-10-25T09:12:00+08:00",
      review: approved("A-002", "李若岚", "school_admin", "本校队伍成员与指导关系核验通过", "2026-10-26T09:40:00+08:00", "本校名册 + 指导教师确认"),
      frozen: { frozen: true, frozenAt: "2026-12-12T09:18:00+08:00", frozenReason: "作品 ZIP 已正式提交" }
    }),
    teamSeed({
      id: "T-1005",
      competitionId: "C-AI-2026",
      name: "像素浪潮",
      schoolId: "SCH-QM",
      schoolName: "启明大学",
      trackId: "TRK-SW",
      group: "本科组",
      status: "active",
      captainId: "A-104",
      memberIds: ["A-104", "A-105"],
      primaryAdvisorId: "A-004",
      secondaryAdvisorId: null,
      createdAt: "2026-11-25T15:05:00+08:00",
      review: approved("A-002", "李若岚", "school_admin", "成员与指导关系核验通过", "2026-11-26T10:00:00+08:00", "本校名册"),
      frozen: { frozen: true, frozenAt: "2026-12-12T10:04:00+08:00", frozenReason: "分题答案已正式提交" }
    })
  ];
}

function submissions() {
  const answer = (teamId: string, competitionId: string, trackId: string, questionNo: number, fileName: string, size: number, status: "draft" | "submitted", by: string, byName: string, at: string) => ({
    id: `S-${teamId}-${questionNo}`,
    teamId,
    competitionId,
    kind: "answer" as const,
    trackId,
    questionNo,
    fileName,
    fileSizeMb: size,
    fileUrl: `oss://competition/${teamId}/q${questionNo}/${fileName}`,
    status,
    uploadedBy: by,
    uploadedByName: byName,
    updatedAt: at,
    submittedAt: status === "submitted" ? at : null
  });
  return [
    answer("T-1001", "C-AI-2026", "TRK-SW", 1, "星图智能_需求与方案.pdf", 12.4, "submitted", "A-101", "赵清禾", "2026-12-08T20:12:00+08:00"),
    answer("T-1001", "C-AI-2026", "TRK-SW", 2, "星图智能_核心算法.zip", 48.6, "submitted", "A-102", "孙一鸣", "2026-12-09T22:30:00+08:00"),
    answer("T-1001", "C-AI-2026", "TRK-SW", 3, "星图智能_测试说明.pdf", 6.2, "submitted", "A-103", "宋予宁", "2026-12-11T21:36:00+08:00"),
    answer("T-1002", "C-ROBOT-2026", "TRK-ROBOT", 1, "北辰机甲_控制方案.pdf", 18.1, "submitted", "A-109", "韩星野", "2026-12-06T15:20:00+08:00"),
    answer("T-1002", "C-ROBOT-2026", "TRK-ROBOT", 2, "北辰机甲_场景实测.mp4", 82.4, "submitted", "A-110", "陈皓", "2026-12-10T16:28:00+08:00"),
    answer("T-1005", "C-AI-2026", "TRK-SW", 1, "像素浪潮_方案草稿.pdf", 8.3, "draft", "A-104", "沈知远", "2026-12-12T09:40:00+08:00"),
    answer("T-1005", "C-AI-2026", "TRK-SW", 2, "像素浪潮_算法与代码.zip", 61.5, "submitted", "A-105", "顾语", "2026-12-12T10:04:00+08:00"),
    {
      id: "S-T-1004-ZIP",
      teamId: "T-1004",
      competitionId: "C-ROBOT-2026",
      kind: "zip" as const,
      trackId: "TRK-SCENE",
      questionNo: null,
      fileName: "边界实验组_场景方案与演示.zip",
      fileSizeMb: 126.8,
      fileUrl: "oss://competition/T-1004/作品包.zip",
      status: "submitted" as const,
      uploadedBy: "A-106",
      uploadedByName: "陆星川",
      updatedAt: "2026-12-12T09:18:00+08:00",
      submittedAt: "2026-12-12T09:18:00+08:00"
    }
  ];
}

function grades(): Grade[] {
  return [
    {
      id: "G-1001",
      competitionId: "C-AI-2026",
      teamId: "T-1001",
      trackId: "TRK-SW",
      reviewerId: "A-006",
      reviewerName: "陆维",
      items: [
        { no: 1, score: 28 },
        { no: 2, score: 37 },
        { no: 3, score: 26 }
      ],
      total: 91,
      comment: "方案完整，量化指标清晰；建议补充异常场景与失败案例说明。",
      updatedAt: "2026-12-12T09:30:00+08:00",
      history: [{ at: "2026-12-12T09:30:00+08:00", by: "陆维", total: 91, comment: "首次评分" }]
    },
    {
      id: "G-1002",
      competitionId: "C-ROBOT-2026",
      teamId: "T-1002",
      trackId: "TRK-ROBOT",
      reviewerId: "A-007",
      reviewerName: "何嘉树",
      items: [
        { no: 1, score: 36 },
        { no: 2, score: 52 }
      ],
      total: 88,
      comment: "硬件联调扎实，现场部署成本需要进一步说明。",
      updatedAt: "2026-12-11T18:20:00+08:00",
      history: [{ at: "2026-12-11T18:20:00+08:00", by: "何嘉树", total: 88, comment: "首次评分" }]
    },
    {
      id: "G-1003",
      competitionId: "C-ROBOT-2026",
      teamId: "T-1004",
      trackId: "TRK-SCENE",
      reviewerId: "A-007",
      reviewerName: "何嘉树",
      items: [
        { no: 1, score: 35 },
        { no: 2, score: 50 }
      ],
      total: 85,
      comment: "场景价值明确，演示节奏可再压缩，补充可复制性说明。",
      updatedAt: "2026-12-11T18:40:00+08:00",
      history: [{ at: "2026-12-11T18:40:00+08:00", by: "何嘉树", total: 85, comment: "首次评分" }]
    }
  ];
}

function questions(): Question[] {
  return [
    { id: "Q-PY-01", bank: "Python", type: "single", stem: "下列哪个表达式会创建一个空列表？", options: ["list()", "[]", "{}", "A 和 B"], answer: "D", analysis: "list() 与 [] 都创建空列表，{} 创建空字典。", difficulty: "基础" },
    { id: "Q-PY-02", bank: "Python", type: "single", stem: "关于 Python 可变默认参数，下列说法正确的是？", options: ["每次调用都会重新创建", "默认参数只求值一次，可能被多次调用共享", "默认参数必须是 None", "可变默认参数会被自动拷贝"], answer: "B", analysis: "默认参数在函数定义时求值一次，可变对象会被共享，推荐使用 None 占位。", difficulty: "进阶" },
    { id: "Q-PY-03", bank: "Python", type: "blank", stem: "补全代码：读取文件并确保异常时自动关闭，应使用 with ____ as f: ...", options: [], answer: "open(path, encoding='utf-8')", analysis: "上下文管理器保证文件在异常时也能正确关闭。", difficulty: "基础" },
    { id: "Q-PY-04", bank: "Python", type: "code", stem: "编写函数，统计一段文本中出现次数最多的 3 个词，并忽略大小写与标点。", options: [], answer: "使用 re.findall 提取单词、collections.Counter 统计、most_common(3) 输出。", analysis: "评分关注边界处理：空文本、并列次数、标点与大小写。", difficulty: "挑战" },
    { id: "Q-LLM-01", bank: "大模型", type: "single", stem: "提高 temperature 参数最直接的影响是？", options: ["输出更确定", "输出更随机多样", "降低显存占用", "提升上下文长度"], answer: "B", analysis: "温度越高，概率分布越平滑，采样结果更多样。", difficulty: "基础" },
    { id: "Q-LLM-02", bank: "大模型", type: "multiple", stem: "下列哪些属于缓解大模型幻觉的常见做法？", options: ["检索增强生成 RAG", "要求模型给出引用来源", "无限制提高温度", "对关键结论做工具校验"], answer: "A,B,D", analysis: "提高温度会增加随机性，不能缓解幻觉。", difficulty: "进阶" },
    { id: "Q-LLM-03", bank: "大模型", type: "blank", stem: "微调中只训练少量低秩矩阵、显著降低显存的常见方法是 ____。", options: [], answer: "LoRA", analysis: "LoRA 冻结原权重，仅训练低秩旁路矩阵。", difficulty: "进阶" },
    { id: "Q-LLM-04", bank: "大模型", type: "code", stem: "设计一个提示词模板，让模型按 JSON 输出三字段：结论、依据、风险。", options: [], answer: "明确角色、字段结构、取值范围与拒答条件，并给出一个合法示例。", analysis: "评估点：结构约束、示例质量、异常输入处理。", difficulty: "挑战" },
    { id: "Q-DATA-01", bank: "数据清洗", type: "single", stem: "pandas 中查看每列缺失值数量的常用写法是？", options: ["df.isna().sum()", "df.dropna()", "df.fillna(0)", "df.count()"], answer: "A", analysis: "isna() 生成布尔矩阵，sum() 按列汇总缺失数量。", difficulty: "基础" },
    { id: "Q-DATA-02", bank: "数据清洗", type: "multiple", stem: "下列哪些属于数据清洗的典型步骤？", options: ["缺失值处理", "异常值识别与处理", "重复记录合并", "直接删除所有文本列"], answer: "A,B,C", analysis: "删除文本列会损失信息，不属于通用清洗步骤。", difficulty: "基础" },
    { id: "Q-DATA-03", bank: "数据清洗", type: "blank", stem: "把多列类别变量转为数值特征，pandas 常用 ____ 进行独热编码。", options: [], answer: "pd.get_dummies", analysis: "get_dummies 生成独热编码列，必要时配合 drop_first。", difficulty: "进阶" },
    { id: "Q-DATA-04", bank: "数据清洗", type: "code", stem: "给定 CSV，完成缺失值填充、去重与字段类型转换，并输出清洗前后行数。", options: [], answer: "read_csv → fillna/median → drop_duplicates → astype → shape 对比。", analysis: "评估点：处理顺序、可复现性、异常日志。", difficulty: "挑战" }
  ];
}

function papers() {
  return [
    { id: "P-AI-01", title: "人工智能应用赛道初赛卷 A", competitionId: "C-AI-2026", duration: 90, totalScore: 100, questionIds: ["Q-LLM-01", "Q-LLM-02", "Q-LLM-03", "Q-LLM-04"] },
    { id: "P-PY-01", title: "Python 程序设计基础卷", competitionId: null, duration: 60, totalScore: 100, questionIds: ["Q-PY-01", "Q-PY-02", "Q-PY-03", "Q-PY-04"] },
    { id: "P-DATA-01", title: "数据清洗与可视化卷", competitionId: null, duration: 75, totalScore: 100, questionIds: ["Q-DATA-01", "Q-DATA-02", "Q-DATA-03", "Q-DATA-04"] }
  ];
}

function logs(): Database["logs"] {
  return [
    { id: "LG-01", actorId: "A-001", actorName: "周明远", action: "发布赛事", targetName: "2026 高校人工智能应用创新挑战赛", detail: "发布初赛并开放报名", result: "完成", at: "2026-11-12T10:00:00+08:00" },
    { id: "LG-02", actorId: "A-002", actorName: "李若岚", action: "本校资格审核", targetName: "星图智能", detail: "成员学号与本校名册一致", result: "通过", at: "2026-11-23T09:10:00+08:00" },
    { id: "LG-03", actorId: "A-003", actorName: "郭景铄", action: "代建本校队伍", targetName: "北辰机甲", detail: "代建即通过校审，记录资格确认人与依据", result: "通过", at: "2026-10-28T10:30:00+08:00" },
    { id: "LG-04", actorId: "A-001", actorName: "周明远", action: "指派评审专家", targetName: "陆维 → AI 应用创新赛", detail: "赛事指派，队伍指派：星图智能、像素浪潮", result: "完成", at: "2026-12-11T14:20:00+08:00" },
    { id: "LG-05", actorId: "A-006", actorName: "陆维", action: "提交评分", targetName: "星图智能", detail: "总分 91，分题 28/37/26", result: "完成", at: "2026-12-12T09:30:00+08:00" },
    { id: "LG-06", actorId: "A-001", actorName: "周明远", action: "查看晋级规则", targetName: "AI 应用创新赛（决赛）", detail: "确认决赛队伍仅由初赛晋级生成，不开放新建", result: "完成", at: "2026-12-12T11:00:00+08:00" }
  ];
}

export function seedDatabase(): Database {
  return {
    accounts: accounts(),
    competitions: competitions(),
    teams: teams(),
    joinRequests: [
      { id: "JR-01", teamId: "T-1003", studentId: "A-111", studentName: "程墨", direction: "invite", status: "pending", createdBy: { id: "A-108", name: "许安然" }, createdAt: "2026-12-11T16:42:00+08:00" }
    ],
    submissions: submissions(),
    grades: grades(),
    appointments: [
      { expertId: "A-006", expertName: "陆维", competitionId: "C-AI-2026", appointedBy: "周明远", appointedAt: "2026-12-11T14:20:00+08:00" },
      { expertId: "A-007", expertName: "何嘉树", competitionId: "C-ROBOT-2026", appointedBy: "周明远", appointedAt: "2026-12-11T14:22:00+08:00" }
    ],
    assignments: [
      { expertId: "A-006", expertName: "陆维", competitionId: "C-AI-2026", teamId: "T-1001", appointedBy: "周明远", appointedAt: "2026-12-11T14:20:00+08:00" },
      { expertId: "A-006", expertName: "陆维", competitionId: "C-AI-2026", teamId: "T-1005", appointedBy: "周明远", appointedAt: "2026-12-11T14:20:00+08:00" },
      { expertId: "A-007", expertName: "何嘉树", competitionId: "C-ROBOT-2026", teamId: "T-1002", appointedBy: "周明远", appointedAt: "2026-12-11T14:22:00+08:00" },
      { expertId: "A-007", expertName: "何嘉树", competitionId: "C-ROBOT-2026", teamId: "T-1004", appointedBy: "周明远", appointedAt: "2026-12-11T14:22:00+08:00" }
    ],
    questions: questions(),
    papers: papers(),
    logs: logs()
  };
}

