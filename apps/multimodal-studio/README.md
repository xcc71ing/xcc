# Mosaic 多模态实验台

面向模型体验与课堂演示的一体化 Web 应用，覆盖文本、ASR、TTS、视觉与全模态交互。前端不依赖构建工具，后端只使用 Node.js 内置模块，配置好密钥后即可直接运行。

![文本模型工作台](./preview.png)

![讯飞语音工坊](./preview-voice.png)

## 已实现能力

- 文本模型：自定义模型名、系统提示词、温度、Top P、最大输出、种子、频率/存在惩罚、流式开关。
- 语音模型：浏览器录音或音频文件上传，讯飞 IAT WebSocket 实时识别；讯飞 TTS 流式合成、音色库、语速/音量/音调控制、WAV 下载。
- 视觉模型：图片经 OSS 上传后，用 Qwen-VL 进行图像问答。
- 全模态模型：图片/音频/视频附件统一经 OSS 获得云端可访问 URL，并发送给可配置的 Qwen-Omni 模型。
- OSS：服务端签名直传、对象键按日期归档、私有文件签名访问；未配置密钥时进入本地演示模式。
- 无密钥演示：聊天和界面功能可体验；云端调用会在界面中明确标记为“演示模式”。

## 启动

```powershell
cd D:\codex\2026-12-12\nih\outputs\mosaic-ai-studio
Copy-Item .env.example .env
npm start
```

打开 <http://127.0.0.1:8787>。

## 环境变量

在 `.env` 中填写：

```dotenv
DASHSCOPE_API_KEY=sk-...
XFYUN_APP_ID=...
XFYUN_API_KEY=...
XFYUN_API_SECRET=...

OSS_ENDPOINT=https://your-bucket.oss-cn-beijing.aliyuncs.com
OSS_BUCKET=your-bucket
OSS_ACCESS_KEY_ID=...
OSS_ACCESS_KEY_SECRET=...
OSS_PUBLIC_BASE_URL=
```

`OSS_PUBLIC_BASE_URL` 可填写 CDN 或自定义域名；留空时服务端自动生成 1 小时有效的 OSS 签名 URL。

## 模型建议

- 文本：`qwen-plus`、`qwen3-235b-a22b`、`qwen-max`
- 视觉：`qwen3-vl-plus`、`qwen3-vl-max`
- 全模态：`qwen3-omni-flash`（模型名可在界面直接修改）
- ASR/TTS：在讯飞控制台启用“语音听写（流式版）”和“在线语音合成”

TTS 默认提供 `xiaoyan`、`aisjiuxu`、`aisxping`、`aisjinger`、`aisbabyxu` 等常见音色。讯飞控制台开通的 VIP/专属音色可直接在“自定义音色 ID”中填写，不把密钥写进前端。

## 接口

- `GET /api/health`：检查各服务配置状态
- `POST /api/chat`：统一聊天接口
- `POST /api/files`：原始文件上传并转发到 OSS
- `GET /api/sign/iat`：生成讯飞 IAT WebSocket 签名
- `GET /api/sign/tts`：生成讯飞 TTS WebSocket 签名

## 生产部署注意

1. 为上传接口增加登录鉴权、用户配额、文件类型检查与病毒扫描。
2. OSS Bucket 建议保持私有，依赖短期签名 URL；不要把 AccessKey 下发到浏览器。
3. 为讯飞和百炼增加服务端限流、审计日志及失败重试。
4. 全模态模型对音视频格式的支持会随模型变化，界面允许直接修改模型名以适配账号权限。
