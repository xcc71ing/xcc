/**
 * 用户与权限中心演示种子。
 * 包含 20 个账号、3 所学校、六类授权身份、核验记录与操作日志；
 * 数据只用于验收演示，不代表真实教务名册。
 */
import { randomUUID } from "node:crypto";
import type {
  ApprovalRequest,
  Database,
  OperationLog,
  RoleGrant,
  SchoolRecord,
  UserRecord
} from "./types.js";

// 演示账号统一使用密码 123456，仅用于本地评审，不进入真实认证链路。
const DEMO_PASSWORD = "123456";

function grant(
  type: RoleGrant["type"],
  qualification: RoleGrant["qualification"] = "valid",
  grantedAt = "2025-09-01",
  grantedBy = "周明远",
  note?: string
): RoleGrant {
  return {
    type,
    qualification,
    grantedAt,
    grantedBy,
    verifiedAt: qualification === "valid" ? grantedAt : undefined,
    verifiedBy: qualification === "valid" ? grantedBy : undefined,
    note
  };
}

const schools: SchoolRecord[] = [
  {
    id: "SCH-QM",
    name: "启明大学",
    type: "本科",
    city: "合肥",
    verified: true,
    contact: "教务处 李若岚",
    createdAt: "2025-08-02"
  },
  {
    id: "SCH-HT",
    name: "海棠学院",
    type: "本科",
    city: "芜湖",
    verified: true,
    contact: "数据科学系 林知夏",
    createdAt: "2025-08-02"
  },
  {
    id: "SCH-BC",
    name: "北辰职业技术学院",
    type: "高职",
    city: "蚌埠",
    verified: true,
    contact: "实训中心 郭景铄",
    createdAt: "2025-08-20"
  }
];

const users: UserRecord[] = [
  {
    id: "U-1001",
    account: "P-001",
    name: "周明远",
    email: "zhou.my@platform.edu.cn",
    phone: "138****2201",
    status: "active",
    schoolId: null,
    schoolVerifiedAt: "2025-08-02",
    department: "平台治理部",
    title: "平台负责人",
    grants: [grant("platform_admin", "valid", "2025-08-02", "系统初始化")],
    quota: { computeHours: 200, storageGb: 500, usedComputeHours: 34, usedStorageGb: 128 },
    createdAt: "2025-08-02",
    lastLoginAt: "2026-12-12T08:52:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1002",
    account: "T-2001",
    name: "李若岚",
    email: "li.rl@qiming.edu.cn",
    phone: "139****1102",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-08-12",
    staffNo: "T-2001",
    department: "教务处",
    title: "教务科科长",
    grants: [grant("school_admin", "valid", "2025-08-12", "周明远", "启明大学校管理员，仅限本校范围")],
    quota: { computeHours: 40, storageGb: 100, usedComputeHours: 3, usedStorageGb: 12 },
    createdAt: "2025-08-12",
    lastLoginAt: "2026-12-12T09:41:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1003",
    account: "T-2002",
    name: "王启航",
    email: "wang.qh@qiming.edu.cn",
    phone: "137****2202",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-01",
    staffNo: "T-2002",
    department: "计算机学院",
    title: "副教授",
    grants: [
      grant("teaching_teacher", "valid", "2025-09-01", "周明远", "授权课程：生成式人工智能基础、机器学习导论"),
      grant("competition_advisor", "valid", "2025-09-01", "周明远", "可指导本校竞赛队伍")
    ],
    quota: { computeHours: 120, storageGb: 300, usedComputeHours: 46, usedStorageGb: 118 },
    createdAt: "2025-09-01",
    lastLoginAt: "2026-12-12T09:18:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1004",
    account: "T-2003",
    name: "陈思齐",
    email: "chen.sq@qiming.edu.cn",
    phone: "136****3303",
    status: "pending",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-10-06",
    staffNo: "T-2003",
    department: "人工智能研究院",
    title: "研究员",
    grants: [grant("competition_expert", "pending", "2025-10-06", "周明远", "专家资格待核验，核验前不能接受评审指派")],
    quota: { computeHours: 60, storageGb: 150, usedComputeHours: 8, usedStorageGb: 22 },
    createdAt: "2025-10-06",
    lastLoginAt: "2026-12-11T17:20:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1005",
    account: "2024010101",
    name: "赵清禾",
    email: "zhao.qh@qiming.edu.cn",
    phone: "135****4405",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-08",
    studentNo: "2024010101",
    department: "软件工程 2024 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-09-08", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 11, usedStorageGb: 26 },
    createdAt: "2025-09-08",
    lastLoginAt: "2026-12-12T10:04:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1006",
    account: "2024010118",
    name: "孙一鸣",
    email: "sun.ym@qiming.edu.cn",
    phone: "135****4418",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-08",
    studentNo: "2024010118",
    department: "软件工程 2024 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-09-08", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 19, usedStorageGb: 41 },
    createdAt: "2025-09-08",
    lastLoginAt: "2026-12-12T09:36:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1007",
    account: "T-2101",
    name: "林知夏",
    email: "lin.zx@haitang.edu.cn",
    phone: "139****5501",
    status: "active",
    schoolId: "SCH-HT",
    schoolVerifiedAt: "2025-09-15",
    staffNo: "T-2101",
    department: "数据科学系",
    title: "讲师",
    grants: [
      grant("teaching_teacher", "valid", "2025-09-15", "周明远", "授权课程：Python 程序设计（高职）"),
      grant("competition_advisor", "valid", "2025-09-15", "周明远")
    ],
    quota: { computeHours: 90, storageGb: 200, usedComputeHours: 21, usedStorageGb: 74 },
    createdAt: "2025-09-15",
    lastLoginAt: "2026-12-12T08:10:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1008",
    account: "T-2102",
    name: "何嘉树",
    email: "he.js@haitang.edu.cn",
    phone: "138****6602",
    status: "active",
    schoolId: "SCH-HT",
    schoolVerifiedAt: "2025-10-01",
    staffNo: "T-2102",
    department: "产业研究中心",
    title: "高级工程师",
    grants: [grant("competition_expert", "valid", "2025-10-01", "周明远", "专家资格已核验")],
    quota: { computeHours: 40, storageGb: 100, usedComputeHours: 2, usedStorageGb: 8 },
    createdAt: "2025-10-01",
    lastLoginAt: "2026-12-12T09:02:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1009",
    account: "2024020105",
    name: "许安然",
    email: "xu.ar@haitang.edu.cn",
    phone: "137****7705",
    status: "pending",
    schoolId: "SCH-HT",
    schoolVerifiedAt: null,
    studentNo: "2024020105",
    department: "软件工程 2024 级",
    title: "本科生",
    grants: [grant("student", "pending", "2025-12-08", "注册申请", "等待学校身份核验")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 0, usedStorageGb: 0 },
    createdAt: "2025-12-08",
    lastLoginAt: "2026-12-12T09:50:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1010",
    account: "T-2201",
    name: "郭景铄",
    email: "guo.js@northstar.edu.cn",
    phone: "136****8801",
    status: "active",
    schoolId: "SCH-BC",
    schoolVerifiedAt: "2025-09-22",
    staffNo: "T-2201",
    department: "实训中心",
    title: "实训中心主任",
    grants: [grant("school_admin", "valid", "2025-09-22", "周明远", "北辰职业技术学院校管理员")],
    quota: { computeHours: 40, storageGb: 100, usedComputeHours: 4, usedStorageGb: 15 },
    createdAt: "2025-09-22",
    lastLoginAt: "2026-12-11T16:40:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1011",
    account: "T-2202",
    name: "沈书言",
    email: "shen.sy@northstar.edu.cn",
    phone: "135****9902",
    status: "disabled",
    schoolId: "SCH-BC",
    schoolVerifiedAt: "2025-09-22",
    staffNo: "T-2202",
    department: "智能制造学院",
    title: "讲师",
    grants: [grant("teaching_teacher", "valid", "2025-09-22", "周明远")],
    quota: { computeHours: 60, storageGb: 150, usedComputeHours: 12, usedStorageGb: 33 },
    createdAt: "2025-09-22",
    lastLoginAt: "2026-12-05T11:12:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1012",
    account: "2023030201",
    name: "韩星野",
    email: "han.xy@northstar.edu.cn",
    phone: "134****1103",
    status: "active",
    schoolId: "SCH-BC",
    schoolVerifiedAt: "2025-09-25",
    studentNo: "2023030201",
    department: "智能制造 2023 级",
    title: "高职学生",
    grants: [grant("student", "valid", "2025-09-25", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 9, usedStorageGb: 18 },
    createdAt: "2025-09-25",
    lastLoginAt: "2026-12-12T08:58:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1013",
    account: "2024010126",
    name: "宋予宁",
    email: "song.yn@qiming.edu.cn",
    phone: "134****1204",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-10-03",
    studentNo: "2024010126",
    department: "数字媒体 2024 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-10-03", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 7, usedStorageGb: 14 },
    createdAt: "2025-10-03",
    lastLoginAt: "2026-12-12T09:12:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1014",
    account: "P-002",
    name: "陆维",
    email: "lu.wei@platform.edu.cn",
    phone: "133****1305",
    status: "active",
    schoolId: null,
    schoolVerifiedAt: "2025-08-28",
    department: "赛事评审组",
    title: "评审专家",
    grants: [grant("competition_expert", "valid", "2025-08-28", "周明远", "平台评审专家")],
    quota: { computeHours: 20, storageGb: 50, usedComputeHours: 1, usedStorageGb: 3 },
    createdAt: "2025-08-28",
    lastLoginAt: "2026-12-12T09:46:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1015",
    account: "2023010133",
    name: "沈知远",
    email: "shen.zy@qiming.edu.cn",
    phone: "133****1406",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-28",
    studentNo: "2023010133",
    department: "软件工程 2023 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-09-28", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 16, usedStorageGb: 37 },
    createdAt: "2025-09-28",
    lastLoginAt: "2026-12-12T09:55:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1016",
    account: "2023010107",
    name: "陆星川",
    email: "lu.xc@qiming.edu.cn",
    phone: "132****1507",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-28",
    studentNo: "2023010107",
    department: "计算机科学 2023 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-09-28", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 12, usedStorageGb: 25 },
    createdAt: "2025-09-28",
    lastLoginAt: "2026-12-12T09:27:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1017",
    account: "2023010112",
    name: "周可",
    email: "zhou.ke@qiming.edu.cn",
    phone: "132****1608",
    status: "active",
    schoolId: "SCH-QM",
    schoolVerifiedAt: "2025-09-28",
    studentNo: "2023010112",
    department: "计算机科学 2023 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-09-28", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 6, usedStorageGb: 12 },
    createdAt: "2025-09-28",
    lastLoginAt: "2026-12-12T09:20:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1018",
    account: "2024020111",
    name: "程墨",
    email: "cheng.mo@haitang.edu.cn",
    phone: "131****1709",
    status: "active",
    schoolId: "SCH-HT",
    schoolVerifiedAt: "2025-10-08",
    studentNo: "2024020111",
    department: "软件工程 2024 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-10-08", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 5, usedStorageGb: 11 },
    createdAt: "2025-10-08",
    lastLoginAt: "2026-12-11T21:10:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1019",
    account: "2024020120",
    name: "顾语",
    email: "gu.yu@haitang.edu.cn",
    phone: "131****1810",
    status: "active",
    schoolId: "SCH-HT",
    schoolVerifiedAt: "2025-10-08",
    studentNo: "2024020120",
    department: "数据科学 2024 级",
    title: "本科生",
    grants: [grant("student", "valid", "2025-10-08", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 8, usedStorageGb: 19 },
    createdAt: "2025-10-08",
    lastLoginAt: "2026-12-12T08:44:00+08:00",
    password: DEMO_PASSWORD
  },
  {
    id: "U-1020",
    account: "2023030208",
    name: "陈皓",
    email: "chen.hao@northstar.edu.cn",
    phone: "130****1911",
    status: "active",
    schoolId: "SCH-BC",
    schoolVerifiedAt: "2025-09-25",
    studentNo: "2023030208",
    department: "智能制造 2023 级",
    title: "高职学生",
    grants: [grant("student", "valid", "2025-09-25", "周明远")],
    quota: { computeHours: 30, storageGb: 60, usedComputeHours: 10, usedStorageGb: 21 },
    createdAt: "2025-09-25",
    lastLoginAt: "2026-12-12T08:36:00+08:00",
    password: DEMO_PASSWORD
  }
];

const logs: OperationLog[] = [
  {
    id: "L-9001",
    actorId: "U-1001",
    actorName: "周明远",
    action: "核验专家资格",
    targetId: "U-1008",
    targetName: "何嘉树",
    result: "通过",
    reason: "产业界评审经历材料齐全",
    at: "2026-12-12T09:12:00+08:00"
  },
  {
    id: "L-9002",
    actorId: "U-1002",
    actorName: "李若岚",
    action: "核验学校身份",
    targetId: "U-1005",
    targetName: "赵清禾",
    result: "通过",
    reason: "学号与教务名册一致",
    at: "2026-12-11T15:20:00+08:00"
  },
  {
    id: "L-9003",
    actorId: "U-1001",
    actorName: "周明远",
    action: "停用账号",
    targetId: "U-1011",
    targetName: "沈书言",
    result: "完成",
    reason: "离岗申请，课程已移交",
    at: "2026-12-11T11:05:00+08:00"
  },
  {
    id: "L-9004",
    actorId: "U-1001",
    actorName: "周明远",
    action: "授予竞赛指导老师身份",
    targetId: "U-1007",
    targetName: "林知夏",
    result: "完成",
    reason: "跨校指导关系已备案",
    at: "2026-12-10T16:32:00+08:00"
  }
];

const requests: ApprovalRequest[] = [
  {
    id: `R-${randomUUID().slice(0, 6)}`,
    requesterId: "U-1003",
    requesterName: "王启航",
    targetId: "U-1009",
    targetName: "许安然",
    action: "disable",
    reason: "学生申请休学，请暂停账号登录",
    status: "pending",
    createdAt: "2026-12-12T08:30:00+08:00"
  }
];

export function seedDatabase(): Database {
  return {
    users: structuredClone(users),
    schools: structuredClone(schools),
    logs: structuredClone(logs),
    requests: structuredClone(requests)
  };
}
