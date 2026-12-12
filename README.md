# 教育平台三端原型

本仓库按需求分别提供三个可独立运行、独立查看的前后端应用：

- 用户管理系统：`apps/user-management`
- 竞赛平台：`apps/competition-platform`
- 课程平台：`apps/course-platform`

前端统一采用 Next.js、TypeScript、Tailwind CSS 与本地 shadcn 风格组件；后端采用 Express + TypeScript。三个系统暂不合并，共享的是设计语言和演示数据边界，不共享运行时。

## 启动

```powershell
npm install
npm run dev:user
```

另开终端：

```powershell
npm run dev:competition
npm run dev:course
```

访问地址：

| 系统 | 前端 | 后端 |
| --- | --- | --- |
| 用户管理 | http://127.0.0.1:3101 | http://127.0.0.1:4101 |
| 竞赛平台 | http://127.0.0.1:3102 | http://127.0.0.1:4102 |
| 课程平台 | http://127.0.0.1:3103 | http://127.0.0.1:4103 |

## 评审重点

- 用户管理：五类用户、账号状态、学校身份、六类授权身份及资格核验。
- 竞赛平台：超级管理员、校管理员、指导老师、专家、学生的差异化视图和操作边界。
- 课程平台：课程、章节、视频播放、作业提交与教师批阅。
- 教学视频：前端只接收并播放 URL，支持本地文件地址或 OSS/CDN 地址。

当前版本使用内存演示数据，便于先确认业务边界和界面方向；三个模块确认后再决定数据层、认证域和导航是否合并。

## 界面预览

![用户管理](outputs/previews/user-management.png)

![竞赛平台](outputs/previews/competition-platform.png)

![课程平台](outputs/previews/course-platform.png)


