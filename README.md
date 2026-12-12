# 教育平台与多模态实验室

本仓库提供统一门户，以及门户后面的三个教育业务系统和一个多模态模型实验台：

- 统一门户：`apps/unified-portal`
- 用户管理系统：`apps/user-management`
- 竞赛平台：`apps/competition-platform`
- 课程平台：`apps/course-platform`
- 多模态模型实验台：`apps/multimodal-studio`

三个教育系统前端采用 Next.js、TypeScript、Tailwind CSS 与本地 shadcn 风格组件，后端采用 Express + TypeScript。多模态实验台使用 Node.js 内置 HTTP 服务，接入百炼、讯飞和阿里云 OSS。四个应用暂不合并，共享的是设计语言和演示数据边界，不共享运行时。

## 启动

启动全部模块和统一门户：

```powershell
npm install
npm run dev:all
```

只启动统一门户：

```powershell
npm run dev:portal
```

也可以分别启动各业务模块：

```powershell
npm run dev:user
```

另开终端：

```powershell
npm run dev:competition
npm run dev:course
npm run dev:multimodal
```

访问地址：

| 系统 | 前端 | 后端 |
| --- | --- | --- |
| 统一门户 | http://127.0.0.1:3000 | 集成入口 |
| 用户管理 | http://127.0.0.1:3101 | http://127.0.0.1:4101 |
| 竞赛平台 | http://127.0.0.1:3102 | http://127.0.0.1:4102 |
| 课程平台 | http://127.0.0.1:3103 | http://127.0.0.1:4103 |
| 多模态实验台 | http://127.0.0.1:8787 | 同一 Node.js 服务 |

## 评审重点

- 统一门户：顶部导航连接四个业务模块，首页提供平台入口、服务状态与能力概览。

- 用户管理：五类用户、账号状态、学校身份、六类授权身份及资格核验。
- 竞赛平台：超级管理员、校管理员、指导老师、专家、学生的差异化视图和操作边界。
- 课程平台：课程、章节、视频播放、作业提交与教师批阅。
- 教学视频：前端只接收并播放 URL，支持本地文件地址或 OSS/CDN 地址。
- 多模态实验台：文本、语音 ASR/TTS、视觉与全模态模型调试，适用于百炼、讯飞和 OSS 配置。

当前三个教育系统使用内存或本地 JSON 演示数据，便于先确认业务边界和界面方向。多模态实验台需要复制 `.env.example` 为 `.env` 后填写百炼、讯飞和 OSS 配置；`.env` 已被 Git 忽略，不会上传到 GitHub。

## 界面预览

![统一门户](outputs/previews/unified-portal.png)

![统一门户课堂平台](outputs/previews/unified-portal-course.png)

![用户管理](outputs/previews/user-management.png)

统一门户地址：http://127.0.0.1:3000

![竞赛平台](outputs/previews/competition-platform.png)

![课程平台](outputs/previews/course-platform.png)

![多模态实验台](apps/multimodal-studio/preview.png)


