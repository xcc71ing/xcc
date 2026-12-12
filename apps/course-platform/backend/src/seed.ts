/**
 * 课程平台演示种子。
 * 包含 4 门课程、3 个班级、6 名学生、3 名教师，以及作业、提交与分发记录。
 */
import type {
  Account,
  Assignment,
  Chapter,
  ClassGroup,
  Course,
  Database,
  Distribution,
  KnowledgeDoc,
  Lesson,
  Log,
  Progress,
  Submission
} from "./types.js";

const videoPool = [
  "https://media.w3.org/2010/05/sintel/trailer.mp4",
  "https://media.w3.org/2010/05/bunny/movie.mp4",
  "https://www.w3schools.com/html/mov_bbb.mp4"
];

function lesson(id: string, title: string, kind: Lesson["kind"], source: Lesson["source"], duration: number, summary: string, fileName: string, sizeMb: number, urlIndex = 0): Lesson {
  const fileUrl = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
  return {
    id,
    title,
    kind,
    source,
    videoUrl: kind === "video" ? videoPool[urlIndex % videoPool.length] : kind === "doc" || kind === "link" ? fileUrl : "",
    duration,
    summary,
    sizeMb,
    fileName
  };
}

function chapter(id: string, title: string, summary: string, lessons: Lesson[]): Chapter {
  return { id, title, summary, lessons };
}

function assignment(id: string, courseId: string, title: string, kind: Assignment["kind"], description: string, dueAt: string, maxScore = 100): Assignment {
  return { id, courseId, title, kind, description, dueAt, maxScore };
}

const accounts: Account[] = [
  { id: "A-001", account: "P-001", password: "123456", name: "周明远", role: "admin", title: "平台管理员", department: "教务与平台运营中心", schoolName: "兰智数加教育平台", email: "admin@lanzhi.edu" },
  { id: "T-3001", account: "T-3001", password: "123456", name: "许清", role: "teacher", title: "副教授", department: "计算机学院 · 人工智能系", schoolName: "启明大学", email: "xuqing@qm.edu" },
  { id: "T-3002", account: "T-3002", password: "123456", name: "江照", role: "teacher", title: "讲师", department: "数据技术系", schoolName: "北辰职业技术学院", email: "jiangzhao@bc.edu" },
  { id: "T-3003", account: "T-3003", password: "123456", name: "沈砚", role: "teacher", title: "教授", department: "通识教育学院", schoolName: "启明大学", email: "shenyan@qm.edu" },
  { id: "S-2024010101", account: "2024010101", password: "123456", name: "赵清禾", role: "student", title: "本科生", department: "计算机科学与技术", schoolName: "启明大学", studentNo: "2024010101", email: "zhaoqh@qm.edu" },
  { id: "S-2024020105", account: "2024020105", password: "123456", name: "许安然", role: "student", title: "本科生", department: "软件工程", schoolName: "海棠学院", studentNo: "2024020105", email: "xuar@ht.edu" },
  { id: "S-2023010133", account: "2023010133", password: "123456", name: "沈知远", role: "student", title: "本科生", department: "数据科学与大数据技术", schoolName: "启明大学", studentNo: "2023010133", email: "shenzy@qm.edu" },
  { id: "S-2023010107", account: "2023010107", password: "123456", name: "陆星川", role: "student", title: "本科生", department: "计算机科学与技术", schoolName: "启明大学", studentNo: "2023010107", email: "luxc@qm.edu" },
  { id: "S-2024020111", account: "2024020111", password: "123456", name: "程墨", role: "student", title: "本科生", department: "人工智能", schoolName: "启明大学", studentNo: "2024020111", email: "chengmo@qm.edu" },
  { id: "S-2023030201", account: "2023030201", password: "123456", name: "韩星野", role: "student", title: "高职生", department: "云计算技术应用", schoolName: "北辰职业技术学院", studentNo: "2023030201", email: "hanxy@bc.edu" }
];

const genChapters = [
  chapter("CH-GEN-1", "第一章 人工智能是什么", "从图灵测试到大模型，建立基本概念框架", [
    lesson("LS-GEN-11", "1.1 人工智能的边界与能力", "video", "oss", 1280, "用生活场景说明感知、决策与生成三类能力。", "AI边界与能力.mp4", 168, 0),
    lesson("LS-GEN-12", "1.2 从规则系统到机器学习", "video", "oss", 1460, "对比专家系统与数据驱动方法的差异。", "规则到学习.mp4", 192, 1),
    lesson("LS-GEN-13", "第一章课件与阅读材料", "doc", "nas", 0, "含课堂讲义、延伸阅读与讨论题。", "第一章讲义.pdf", 6.4)
  ]),
  chapter("CH-GEN-2", "第二章 数据、算力与算法", "理解支撑人工智能的三要素", [
    lesson("LS-GEN-21", "2.1 数据质量决定模型上限", "video", "oss", 1320, "标注偏差、样本不平衡与数据清洗。", "数据质量.mp4", 174, 2),
    lesson("LS-GEN-22", "2.2 算力与模型规模", "video", "nas", 1180, "GPU、显存与推理成本的直观解释。", "算力与规模.mp4", 156, 0),
    lesson("LS-GEN-23", "第二章实训手册", "doc", "nas", 0, "含数据观察练习与讨论记录模板。", "第二章实训手册.pdf", 4.8)
  ]),
  chapter("CH-GEN-3", "第三章 人工智能与社会", "伦理、隐私与职业影响", [
    lesson("LS-GEN-31", "3.1 生成内容的边界", "video", "oss", 1250, "版权、幻觉与引用规范。", "生成内容边界.mp4", 162, 1),
    lesson("LS-GEN-32", "3.2 隐私与数据合规", "video", "oss", 1160, "最小必要原则与脱敏实践。", "隐私与合规.mp4", 150, 2),
    lesson("LS-GEN-33", "第三章案例集", "doc", "nas", 0, "6 个课堂讨论案例与评分要点。", "第三章案例集.pdf", 5.2)
  ])
];

const vocChapters = [
  chapter("CH-VOC-1", "项目一 数据获取与清洗", "从表格与接口取数，完成缺失值和异常值处理", [
    lesson("LS-VOC-11", "1.1 数据源与字段规范", "video", "oss", 1080, "业务表结构、字段含义与取数口径。", "数据源与字段.mp4", 142, 1),
    lesson("LS-VOC-12", "1.2 缺失值与异常值处理", "video", "oss", 1240, "常用填补策略与箱线图识别异常。", "清洗实操.mp4", 158, 2),
    lesson("LS-VOC-13", "实训任务书：清洗 20 万行订单数据", "doc", "nas", 0, "含数据字典、验收标准与提交格式。", "清洗任务书.pdf", 3.6)
  ]),
  chapter("CH-VOC-2", "项目二 可视化与看板", "选择合适图表表达业务结论", [
    lesson("LS-VOC-21", "2.1 图表选择与视觉编码", "video", "oss", 1150, "比较柱状、折线与热力图的适用场景。", "图表选择.mp4", 148, 0),
    lesson("LS-VOC-22", "2.2 搭建一张业务看板", "video", "oss", 1320, "指标卡、筛选器与下钻路径。", "业务看板.mp4", 172, 1),
    lesson("LS-VOC-23", "看板模板与配色规范", "doc", "nas", 0, "可直接套用的看板结构与配色表。", "看板模板.pdf", 4.1)
  ]),
  chapter("CH-VOC-3", "项目三 实训答辩", "按岗位要求完成成果汇报", [
    lesson("LS-VOC-31", "3.1 三分钟讲清一个分析结论", "video", "nas", 980, "结论先行、证据跟进、风险收尾。", "答辩表达.mp4", 132, 2),
    lesson("LS-VOC-32", "3.2 常见追问与应对", "video", "nas", 1040, "口径、样本、异常值三类追问。", "答辩追问.mp4", 138, 0),
    lesson("LS-VOC-33", "答辩评分表", "doc", "nas", 0, "含内容、表达、数据规范三项评分。", "答辩评分表.pdf", 2.8)
  ])
];

const ugChapters = [
  chapter("CH-UG-1", "第一章 监督学习基础", "线性模型、损失函数与评估指标", [
    lesson("LS-UG-11", "1.1 线性回归的直觉", "video", "oss", 1420, "从拟合一条直线到最小二乘。", "线性回归直觉.mp4", 186, 0),
    lesson("LS-UG-12", "1.2 过拟合与正则化", "video", "oss", 1380, "偏差方差权衡与 L1/L2。", "过拟合与正则.mp4", 178, 1),
    lesson("LS-UG-13", "实验一：房价预测", "doc", "nas", 0, "含数据说明、基线要求与提交模板。", "实验一说明.pdf", 5.6)
  ]),
  chapter("CH-UG-2", "第二章 树模型与集成", "决策树、随机森林与梯度提升", [
    lesson("LS-UG-21", "2.1 决策树如何分裂", "video", "oss", 1360, "信息增益与基尼指数的区别。", "决策树分裂.mp4", 180, 2),
    lesson("LS-UG-22", "2.2 集成学习为什么更稳", "video", "nas", 1440, "Bagging 与 Boosting 的偏差方差视角。", "集成学习.mp4", 190, 0),
    lesson("LS-UG-23", "实验二：特征工程与调参", "doc", "nas", 0, "含特征清单、交叉验证与实验记录表。", "实验二说明.pdf", 6.2)
  ]),
  chapter("CH-UG-3", "第三章 模型评估与部署", "从离线指标到在线服务", [
    lesson("LS-UG-31", "3.1 分类指标怎么选", "video", "oss", 1290, "准确率、召回、F1 与 AUC 的取舍。", "分类指标.mp4", 168, 1),
    lesson("LS-UG-32", "3.2 模型服务化与监控", "video", "oss", 1350, "接口封装、延迟与数据漂移。", "模型服务化.mp4", 176, 2),
    lesson("LS-UG-33", "课程项目验收标准", "doc", "nas", 0, "含代码规范、报告结构与演示要求。", "项目验收标准.pdf", 4.5)
  ])
];

const draftChapters = [
  chapter("CH-DRAFT-1", "第一章 大模型应用概览", "能力边界、调用方式与成本", [
    lesson("LS-DRAFT-11", "1.1 从补全到工具调用", "video", "oss", 1200, "提示词、函数调用与工作流编排。", "大模型应用概览.mp4", 160, 0),
    lesson("LS-DRAFT-12", "课程大纲（草稿）", "doc", "nas", 0, "待教研组评审后发布。", "大纲草稿.pdf", 3.2)
  ])
];

const classes: ClassGroup[] = [
  { id: "CL-3001", name: "2026级通识01班", courseId: "C-GEN-101", teacherId: "T-3001", term: "2026 秋", inviteCode: "GEN26A", studentIds: ["S-2024010101", "S-2023010133", "S-2024020105", "S-2024020111"] },
  { id: "CL-3002", name: "数据2302班", courseId: "C-VOC-201", teacherId: "T-3002", term: "2026 秋", inviteCode: "VOC2302", studentIds: ["S-2023010107", "S-2023030201", "S-2023010133"] },
  { id: "CL-3003", name: "计科2301班", courseId: "C-UG-301", teacherId: "T-3001", term: "2026 秋", inviteCode: "UG2301", studentIds: ["S-2024010101", "S-2023010107", "S-2024020105", "S-2024020111", "S-2023030201"] }
];

const courses: Course[] = [
  {
    id: "C-GEN-101", title: "人工智能通识", kind: "general", status: "published", code: "GEN-101", teacherId: "T-3001",
    description: "面向全体本专科学生的通识课程，不要求编程基础，重点建立人工智能的概念框架、数据意识与伦理判断。",
    objectives: ["说清人工智能的能力边界", "判断数据质量对结论的影响", "在作业与生活中合规使用生成式工具"],
    credit: 2, hours: 32, coverTone: "from-[#1d4ed8] to-[#0ea5e9]", createdAt: "2026-08-20T09:00:00+08:00",
    chapters: genChapters,
    assignments: [
      assignment("AS-GEN-1", "C-GEN-101", "通识读书报告：我身边的人工智能", "report", "选择一个身边的人工智能应用，说明它的输入、输出、可能的偏差与改进建议，不少于 800 字。", "2026-12-20T23:59:00+08:00"),
      assignment("AS-GEN-2", "C-GEN-101", "数据观察练习", "report", "对一个公开数据集做字段说明与质量观察，提交 PDF 报告。", "2026-12-27T23:59:00+08:00")
    ],
    classes: []
  },
  {
    id: "C-VOC-201", title: "数据分析与可视化实务", kind: "vocational", status: "published", code: "VOC-201", teacherId: "T-3002",
    description: "面向高职大数据技术专业，以企业订单数据为载体，训练清洗、可视化与汇报三项岗位核心技能。",
    objectives: ["按业务口径完成数据清洗", "独立搭建一张业务看板", "在答辩中讲清结论与局限"],
    credit: 3, hours: 48, coverTone: "from-[#0f766e] to-[#14b8a6]", createdAt: "2026-08-25T09:00:00+08:00",
    chapters: vocChapters,
    assignments: [
      assignment("AS-VOC-1", "C-VOC-201", "实训：订单数据清洗", "code", "按任务书完成清洗脚本，提交 .py 或 .ipynb 文件与清洗说明。", "2026-12-18T23:59:00+08:00"),
      assignment("AS-VOC-2", "C-VOC-201", "业务看板截图与说明", "report", "提交看板截图、指标口径说明与三条业务结论。", "2026-12-25T23:59:00+08:00")
    ],
    classes: []
  },
  {
    id: "C-UG-301", title: "机器学习基础", kind: "undergraduate", status: "published", code: "UG-301", teacherId: "T-3001",
    description: "面向本科人工智能与数据科学专业，覆盖监督学习、树模型、评估与部署，配套两次实验与一次课程项目。",
    objectives: ["独立完成数据探索与特征工程", "解释常见模型的偏差方差表现", "把模型封装成可调用服务"],
    credit: 4, hours: 64, coverTone: "from-[#5925dc] to-[#8b5cf6]", createdAt: "2026-08-18T09:00:00+08:00",
    chapters: ugChapters,
    assignments: [
      assignment("AS-UG-1", "C-UG-301", "实验一：房价预测报告", "report", "提交实验报告 PDF，包含数据探索、基线模型、误差分析与结论，不少于 6 页。", "2026-12-22T23:59:00+08:00"),
      assignment("AS-UG-2", "C-UG-301", "实验二：特征工程代码", "code", "提交可复现的特征工程与调参代码（.ipynb），附运行说明。", "2026-12-29T23:59:00+08:00")
    ],
    classes: []
  },
  {
    id: "C-UG-401", title: "大模型应用开发", kind: "undergraduate", status: "draft", code: "UG-401", teacherId: "T-3001",
    description: "面向本科高年级的项目制课程，训练提示词工程、工具调用、RAG 与评测能力。",
    objectives: ["完成一个可演示的问答应用", "设计离线评测集", "说明成本与安全边界"],
    credit: 3, hours: 48, coverTone: "from-[#b45309] to-[#f59e0b]", createdAt: "2026-12-01T09:00:00+08:00",
    chapters: draftChapters, assignments: [], classes: []
  }
];

const progress: Progress[] = [
  { id: "PG-1", studentId: "S-2024010101", courseId: "C-GEN-101", lessonId: "LS-GEN-11", seconds: 1280, completed: true, updatedAt: "2026-11-28T20:10:00+08:00" },
  { id: "PG-2", studentId: "S-2024010101", courseId: "C-GEN-101", lessonId: "LS-GEN-12", seconds: 1460, completed: true, updatedAt: "2026-11-29T21:00:00+08:00" },
  { id: "PG-3", studentId: "S-2024010101", courseId: "C-GEN-101", lessonId: "LS-GEN-21", seconds: 640, completed: false, updatedAt: "2026-12-05T19:30:00+08:00" },
  { id: "PG-4", studentId: "S-2024010101", courseId: "C-UG-301", lessonId: "LS-UG-11", seconds: 1420, completed: true, updatedAt: "2026-12-02T22:15:00+08:00" },
  { id: "PG-5", studentId: "S-2023010133", courseId: "C-GEN-101", lessonId: "LS-GEN-11", seconds: 1280, completed: true, updatedAt: "2026-11-30T20:00:00+08:00" },
  { id: "PG-6", studentId: "S-2023010133", courseId: "C-UG-301", lessonId: "LS-UG-11", seconds: 1420, completed: true, updatedAt: "2026-12-03T21:40:00+08:00" },
  { id: "PG-7", studentId: "S-2023010107", courseId: "C-VOC-201", lessonId: "LS-VOC-11", seconds: 1080, completed: true, updatedAt: "2026-12-01T19:20:00+08:00" },
  { id: "PG-8", studentId: "S-2023030201", courseId: "C-VOC-201", lessonId: "LS-VOC-11", seconds: 1080, completed: true, updatedAt: "2026-12-01T20:00:00+08:00" }
];

const submissions: Submission[] = [
  { id: "SB-3001", assignmentId: "AS-GEN-1", courseId: "C-GEN-101", studentId: "S-2024010101", studentName: "赵清禾", fileName: "赵清禾-通识读书报告.pdf", fileUrl: "oss://course/gen101/reports/赵清禾-通识读书报告.pdf", kind: "report", note: "选取校园刷脸门禁作为分析对象。", status: "submitted", score: null, comment: "", gradedBy: null, gradedByName: null, gradedAt: null, createdAt: "2026-12-10T21:30:00+08:00" },
  { id: "SB-3002", assignmentId: "AS-VOC-1", courseId: "C-VOC-201", studentId: "S-2023010107", studentName: "陆星川", fileName: "陆星川-订单清洗.ipynb", fileUrl: "oss://course/voc201/code/陆星川-订单清洗.ipynb", kind: "code", note: "缺失值按业务字段分别处理，异常值用 IQR 方法识别。", status: "submitted", score: null, comment: "", gradedBy: null, gradedByName: null, gradedAt: null, createdAt: "2026-12-11T10:20:00+08:00" },
  { id: "SB-3003", assignmentId: "AS-UG-1", courseId: "C-UG-301", studentId: "S-2024020111", studentName: "程墨", fileName: "程墨-房价预测实验报告.pdf", fileUrl: "oss://course/ug301/reports/程墨-房价预测实验报告.pdf", kind: "report", note: "基线用线性回归，补充了随机森林对照。", status: "graded", score: 88, comment: "数据探索充分，误差分析到位；结论部分缺少对异常区域的解释，扣 12 分。", gradedBy: "T-3001", gradedByName: "许清", gradedAt: "2026-12-09T16:10:00+08:00", createdAt: "2026-12-08T22:05:00+08:00" }
];

const distributions: Distribution[] = [
  { id: "DS-3001", teacherId: "T-3001", teacherName: "许清", targetType: "class", className: "2026级通识01班", studentNames: ["赵清禾", "沈知远", "许安然", "程墨"], lessonId: "LS-GEN-13", lessonTitle: "第一章课件与阅读材料", courseId: "C-GEN-101", note: "课前阅读，课堂讨论按材料中的三个问题展开。", createdAt: "2026-11-27T15:40:00+08:00" },
  { id: "DS-3002", teacherId: "T-3002", teacherName: "江照", targetType: "students", className: "—", studentNames: ["陆星川", "韩星野"], lessonId: "LS-VOC-13", lessonTitle: "实训任务书：清洗 20 万行订单数据", courseId: "C-VOC-201", note: "补发任务书，实训提交截止顺延到 12 月 18 日。", createdAt: "2026-12-05T09:15:00+08:00" }
];

const knowledge: KnowledgeDoc[] = [
  { id: "KD-1", title: "人工智能通识课程思政要点", category: "课程思政", source: "本地知识库 / 通识教研组", content: "在第三章生成内容边界中，加入版权与引用规范讨论；要求学生对自己使用的生成内容标注来源，并说明人工核对过程。" },
  { id: "KD-2", title: "数据清洗实训评分标准（高职）", category: "评分标准", source: "本地知识库 / 数据技术系", content: "清洗脚本 40 分（可运行、字段处理正确），说明文档 30 分（口径与异常处理），代码规范 20 分（命名、注释、目录），答辩 10 分。" },
  { id: "KD-3", title: "机器学习实验常见错误清单", category: "学情分析", source: "本地知识库 / 人工智能系", content: "常见问题包括：用测试集调参、数据泄漏、只报准确率不报召回、缺少随机种子、图表无坐标轴单位。批阅时逐项标注并计入误差分析分。" },
  { id: "KD-4", title: "视频资源接入说明（OSS + CDN）", category: "平台操作", source: "本地知识库 / 平台运营", content: "课程视频只保存 URL，前端直接播放；本地或 NAS 适合内网演示，OSS + CDN 适合公网访问。上传后回填 CDN 地址，私有资源使用带时效签名 URL。" }
];

const logs: Log[] = [
  { id: "LG-3001", actorId: "T-3001", actorName: "许清", actorRole: "teacher", action: "发布课程", targetName: "人工智能通识", detail: "课程状态草稿 → 已发布，开放班级学习", result: "完成", at: "2026-09-01T09:20:00+08:00" },
  { id: "LG-3002", actorId: "T-3001", actorName: "许清", actorRole: "teacher", action: "批次分发资料", targetName: "2026级通识01班", detail: "分发《第一章课件与阅读材料》给 4 名学生", result: "完成", at: "2026-11-27T15:40:00+08:00" },
  { id: "LG-3003", actorId: "S-2024010101", actorName: "赵清禾", actorRole: "student", action: "提交作业", targetName: "通识读书报告", detail: "赵清禾-通识读书报告.pdf", result: "完成", at: "2026-12-10T21:30:00+08:00" },
  { id: "LG-3004", actorId: "T-3001", actorName: "许清", actorRole: "teacher", action: "批阅作业", targetName: "程墨 · 实验一", detail: "评分 88，评语已记录", result: "通过", at: "2026-12-09T16:10:00+08:00" },
  { id: "LG-3005", actorId: "T-3002", actorName: "江照", actorRole: "teacher", action: "个人补发资料", targetName: "陆星川、韩星野", detail: "补发实训任务书并说明截止时间", result: "完成", at: "2026-12-05T09:15:00+08:00" },
  { id: "LG-3006", actorId: "A-001", actorName: "周明远", actorRole: "admin", action: "创建课程草稿", targetName: "大模型应用开发", detail: "待教研组评审后发布", result: "完成", at: "2026-12-01T10:00:00+08:00" }
];

export function seedDatabase(): Database {
  return {
    accounts,
    courses: courses.map((course) => ({ ...course, classes: classes.filter((item) => item.courseId === course.id) })),
    progress,
    submissions,
    distributions,
    knowledge,
    logs
  };
}

