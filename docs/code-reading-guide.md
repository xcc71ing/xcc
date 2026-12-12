# 代码导读与注释说明

三套系统均为“前端 Next.js + 后端 Express + 本地 JSON 持久化”的同构结构。建议按“种子数据 → 类型 → 存储 → 接口入口 → 前端页面”的顺序阅读。

## 用户管理系统

目录：`apps/user-management`

- `backend/src/types.ts`：账号、学校、六类授权身份（grant）、核验记录、配额、操作日志的数据结构。
- `backend/src/seed.ts`：20 个账号、3 所学校与演示日志；一人可叠加多个 grant。
- `backend/src/store.ts`：同步读取 `data/db.json`，写入串行化，避免并发覆盖。
- `backend/src/index.ts`：登录 / 会话、账号 CRUD、学校身份核验、grant 授予 / 核验 / 撤销、配额、处置申请审批、权限矩阵。
- `frontend/lib/session.tsx`：登录态与权限判断；未登录访问根路径会自动跳转 `/login`。
- `frontend/components/shell.tsx`：深色侧边导航与身份切换；非管理身份进入个人视图。
- `frontend/app/users/page.tsx`：用户目录、筛选、详情抽屉（核验、配额、停用、处置申请）。

关键校验：校管理员只能操作本校；教师与校管理员停用账号会被拒绝，只能提交处置申请；核验与撤销都会写操作日志。

## 竞赛平台

目录：`apps/competition-platform`

- `backend/src/types.ts`：赛事、赛道、题目、队伍、提交、评分、指派、公示的数据结构。
- `backend/src/seed.ts`：4 场赛事、5 支队伍、题库与试卷；决赛默认 0 队，用于演示晋级。
- `backend/src/index.ts`：赛事配置与发布、建队与校审、队务、材料提交与冻结、专家指派与评分、晋级、公示、题库判题。
- `frontend/app/teams/page.tsx`：队伍列表、建队、校审、成员与材料抽屉。
- `frontend/app/competitions/[id]/page.tsx`：赛事详情、赛道题目、评审指派、队伍与公示。
- `frontend/app/results/page.tsx`：排名、晋级到决赛、公示获奖名单。
- `frontend/app/review/page.tsx`：专家逐题评分与评语。

关键校验：队伍权限按当前队伍关系判断；校管理员仅本校；专家需同时具备资格、赛事指派、队伍指派；正式提交后名单与材料冻结；平台管理员与校管理员不能评分。

## 课程平台

目录：`apps/course-platform`

- `backend/src/types.ts`：课程、章节、课时、班级、作业、提交、分发、知识库文档、日志。
- `backend/src/seed.ts`：4 门课程、3 个班级、6 名学生、3 名教师；视频仅存 URL。
- `backend/src/index.ts`：工作台、课程与章节、入班、学习进度、作业提交与批阅、资料分发、知识库、统计。
- `frontend/app/courses/[id]/page.tsx`：课程详情、章节视频播放弹窗、标记完成、作业区、班级进度。
- `frontend/app/assignments/page.tsx`：教师待批 / 已批列表与批阅抽屉；学生提交与重新提交。
- `frontend/app/classes/page.tsx`：班级卡片、名单、邀请码、导入学生。
- `frontend/app/distribute/page.tsx`：按班级或按个人分发资料并查看记录。

关键校验：学生必须已入班才能记进度、交作业；截止后提交返回 409；已批阅不可覆盖；教师只能批阅本人课程。

## 统一门户

目录：`apps/unified-portal/frontend`

- `app/page.tsx`：五栏导航（大模型应用 / 大模型开发平台 / 课堂平台 / 竞赛报名系统 / 管理系统）。
- 管理系统默认展示三张卡片，点击后在门户内嵌打开 `3101` 对应用户目录 / 权限矩阵页。
- 大模型开发平台展示四个调试入口，点击后内嵌打开 `8787` 的 `view=text|voice|vision|omni`。
- 课堂平台、竞赛报名系统直接 iframe 内嵌；四个服务健康接口每 15 秒检测一次。
- 门户不持有业务会话，各模块仍使用独立登录令牌。

## 多模态实验台

目录：`apps/multimodal-studio`

- `server.mjs`：静态资源、聊天代理、文件上传、讯飞临时签名，以及 OSS / 本地演示存储切换。
- `server/providers.mjs`：把前端请求整理成百炼兼容格式；文件只有具备 OSS 或公网地址时才交给云端模型。
- `server/signatures.mjs`：生成讯飞 WebSocket 签名和 OSS PUT / GET 签名，密钥只保存在服务端。
- `public/app.js`：文本、语音、视觉与全模态切换，流式响应、语音录制与参数调试。
- 支持 `?view=text|voice|vision|omni` 与 `?embedded=1`，供门户按视图内嵌。
