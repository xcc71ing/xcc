import http from "node:http";
import { createReadStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { loadConfig } from "./server/config.mjs";
import {
  createOssSignedGetUrl,
  createOssSignedPutUrl,
  createXfyunSignedUrl
} from "./server/signatures.mjs";
import {
  attachmentToAudioData,
  callDashScope,
  createChatRequest
} from "./server/providers.mjs";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const config = await loadConfig(projectRoot);
const publicRoot = path.join(projectRoot, "public");

// 限制请求体大小，避免演示服务被超大 JSON 或附件占满内存。
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

await mkdir(config.uploadRoot, { recursive: true });

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf"
};

const server = http.createServer(async (request, response) => {
  try {
    // 统一门户运行在不同端口，需要读取只读健康状态；业务接口仍由各自后端处理。
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    response.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
    if (request.method === "OPTIONS") {
      response.writeHead(204);
      return response.end();
    }

    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

    // 健康检查只返回服务是否已配置，不向前端暴露任何密钥内容。
    if (url.pathname === "/api/health" && request.method === "GET") {
      return sendJson(response, 200, {
        ok: true,
        configured: {
          dashscope: config.dashscope.configured,
          xfyun: config.xfyun.configured,
          oss: config.oss.configured
        },
        models: {
          text: ["qwen-plus", "qwen-max", "qwen3-235b-a22b"],
          vision: ["qwen3-vl-plus", "qwen3-vl-max", "qwen2.5-vl-72b-instruct"],
          omni: ["qwen3-omni-flash", "qwen-omni-turbo"]
        }
      });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      return await handleChat(request, response);
    }

    if (url.pathname === "/api/files" && request.method === "POST") {
      return await handleUpload(request, response);
    }

    // 讯飞签名在服务端生成，浏览器只拿到短时连接地址和应用 ID。
    if (url.pathname === "/api/sign/iat" && request.method === "GET") {
      if (!config.xfyun.configured) {
        return sendJson(response, 503, {
          error: "讯飞语音服务尚未配置",
          code: "XFYUN_NOT_CONFIGURED"
        });
      }
      return sendJson(response, 200, {
        appId: config.xfyun.appId,
        url: createXfyunSignedUrl({
          baseUrl: "wss://iat-api.xfyun.cn/v2/iat",
          apiKey: config.xfyun.apiKey,
          apiSecret: config.xfyun.apiSecret
        })
      });
    }

    if (url.pathname === "/api/sign/tts" && request.method === "GET") {
      if (!config.xfyun.configured) {
        return sendJson(response, 503, {
          error: "讯飞语音服务尚未配置",
          code: "XFYUN_NOT_CONFIGURED"
        });
      }
      return sendJson(response, 200, {
        appId: config.xfyun.appId,
        url: createXfyunSignedUrl({
          baseUrl: "wss://tts-api.xfyun.cn/v2/tts",
          apiKey: config.xfyun.apiKey,
          apiSecret: config.xfyun.apiSecret
        })
      });
    }

    if (url.pathname.startsWith("/local-files/") && request.method === "GET") {
      return serveLocalFile(url, response);
    }

    if (url.pathname.startsWith("/api/")) {
      return sendJson(response, 404, { error: "接口不存在" });
    }

    return serveStatic(url, response);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) {
      return sendJson(response, error.status || 500, {
        error: error.message || "服务器内部错误",
        detail: error.detail || undefined
      });
    }
    response.end();
  }
});

server.listen(config.port, "127.0.0.1", () => {
  console.log(`Mosaic AI Studio: http://127.0.0.1:${config.port}`);
  console.log(
    `Configured: DashScope=${config.dashscope.configured ? "yes" : "demo"}, ` +
    `iFlytek=${config.xfyun.configured ? "yes" : "demo"}, ` +
    `OSS=${config.oss.configured ? "yes" : "local"}`
  );
});

async function handleChat(request, response) {
  const payload = await readJson(request);
  const attachments = Array.isArray(payload.attachments) ? payload.attachments : [];
  const mode = String(payload.mode || "text");

  if (!config.dashscope.configured) {
    return sendDemoChat(response, payload, attachments);
  }

  // 云端视觉/全模态模型不能访问 localhost，本地附件必须先上传到 OSS。
  if (["vision", "omni"].includes(mode)) {
    const inaccessible = attachments.find(
      (attachment) => attachment?.url && !attachment.cloudAccessible
    );
    if (inaccessible) {
      return sendJson(response, 409, {
        error: "云端模型无法访问本地文件，请先配置 OSS 后重新上传。",
        code: "OSS_REQUIRED_FOR_CLOUD_FILE"
      });
    }
  }

  const preparedAttachments = await Promise.all(
    attachments.map(async (attachment) => {
      if (mode === "omni" && attachment?.kind === "audio") {
        const audioData = await attachmentToAudioData(attachment, config);
        return { ...attachment, audioData };
      }
      return attachment;
    })
  );

  const body = createChatRequest({
    mode,
    model: payload.model,
    messages: payload.messages,
    params: payload.params,
    attachments: preparedAttachments
  });
  const controller = new AbortController();
  request.on("close", () => {
    if (!response.writableEnded) controller.abort();
  });
  const upstream = await callDashScope(config, body, controller.signal).catch((error) => {
    if (error.name === "AbortError") return null;
    throw error;
  });

  if (!upstream) return;

  if (body.stream) {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    for await (const chunk of upstream.body) response.write(chunk);
    return response.end();
  }

  const data = await upstream.json();
  return sendJson(response, 200, {
    content: data.choices?.[0]?.message?.content || "",
    usage: data.usage || null,
    model: data.model || body.model,
    requestId: data.id || null,
    demo: false
  });
}

async function sendDemoChat(response, payload, attachments) {
  const mode = String(payload.mode || "text");
  const params = payload.params || {};
  const userMessage = [...(payload.messages || [])]
    .reverse()
    .find((message) => message?.role === "user");
  const prompt = String(userMessage?.content || "").trim();
  const preview = prompt ? prompt.slice(0, 90) : "（未输入文字）";
  const attachmentSummary = attachments.length
    ? `\n\n已接收 ${attachments.length} 个附件：${attachments.map((item) => item.name).join("、")}。`
    : "";
  const modeText = {
    text: "文本推理",
    vision: "视觉理解",
    omni: "全模态理解"
  }[mode] || "模型体验";
  const reply =
    `这是${modeText}演示模式。\n\n` +
    `我收到了你的内容：“${preview}”。` +
    attachmentSummary +
    `\n\n当前页面可以完整调试系统提示词与参数（Temperature ${params.temperature ?? 0.7}，` +
    `Top P ${params.topP ?? 0.8}，最大输出 ${params.maxTokens ?? 1024}）。` +
    "配置 `DASHSCOPE_API_KEY` 后，同一请求会直接发送到你选择的云端模型。" +
    "\n\n文件会先上传 OSS，再把云端可访问 URL 交给视觉或全模态模型。";

  if (params.stream) {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    const chunks = splitText(reply, 18);
    for (let index = 0; index < chunks.length; index += 1) {
      if (response.destroyed) return;
      const data = {
        id: `demo-${Date.now()}`,
        model: payload.model || "demo",
        choices: [{ delta: { content: chunks[index] }, index: 0, finish_reason: null }]
      };
      response.write(`data: ${JSON.stringify(data)}\n\n`);
      await delay(22);
    }
    response.write("data: [DONE]\n\n");
    return response.end();
  }

  return sendJson(response, 200, {
    content: reply,
    usage: null,
    model: payload.model || "demo",
    requestId: `demo-${Date.now()}`,
    demo: true
  });
}

async function handleUpload(request, response) {
  const originalName = decodeFileName(request.headers["x-file-name"]);
  const contentType = String(request.headers["content-type"] || "application/octet-stream")
    .split(";")[0]
    .trim();

  if (!originalName) {
    return sendJson(response, 400, { error: "缺少文件名" });
  }
  if (!isAllowedUpload(contentType, originalName)) {
    return sendJson(response, 415, {
      error: "暂不支持该文件类型。请上传图片、音频、视频、PDF 或文本文件。"
    });
  }

  const buffer = await readRawBody(request, MAX_UPLOAD_BYTES);
  if (!buffer.length) {
    return sendJson(response, 400, { error: "文件为空" });
  }

  const objectKey = createObjectKey(originalName);
  let result;

  // 配置 OSS 时写入对象存储；否则保存到 work 目录，仅用于无密钥演示。
  if (config.oss.configured) {
    result = await putToOss(objectKey, buffer, contentType);
  } else {
    const target = path.join(config.uploadRoot, objectKey);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, buffer);
    result = {
      url: `/local-files/${encodeObjectKey(objectKey)}`,
      cloudAccessible: false
    };
  }

  return sendJson(response, 201, {
    name: originalName,
    type: contentType,
    kind: detectKind(contentType, originalName),
    size: buffer.length,
    objectKey,
    ...result,
    storage: config.oss.configured ? "oss" : "local-demo"
  });
}

async function putToOss(objectKey, buffer, contentType) {
  // 服务端签名后执行 PUT，AccessKey Secret 不经过浏览器。
  const signed = createOssSignedPutUrl(config.oss, objectKey, contentType);
  const upload = await fetch(signed.url, {
    method: "PUT",
    headers: signed.headers,
    body: buffer
  });

  if (!upload.ok) {
    const detail = (await upload.text()).slice(0, 2000);
    const error = new Error(`OSS 上传失败（${upload.status}）`);
    error.detail = detail;
    throw error;
  }

  const url = config.oss.publicBaseUrl
    ? `${config.oss.publicBaseUrl}/${encodeObjectKey(objectKey)}`
    : createOssSignedGetUrl(config.oss, objectKey);

  return {
    url,
    cloudAccessible: true
  };
}

async function serveStatic(url, response) {
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  let decoded;
  try {
    decoded = decodeURIComponent(requestedPath);
  } catch {
    return sendJson(response, 400, { error: "无效路径" });
  }
  const target = path.resolve(publicRoot, `.${decoded}`);
  if (!target.startsWith(publicRoot + path.sep)) {
    return sendJson(response, 403, { error: "禁止访问" });
  }
  return streamFile(target, response);
}

async function serveLocalFile(url, response) {
  let objectKey;
  try {
    objectKey = decodeURIComponent(url.pathname.slice("/local-files/".length));
  } catch {
    return sendJson(response, 400, { error: "无效文件名" });
  }
  const target = path.resolve(config.uploadRoot, objectKey);
  if (!target.startsWith(config.uploadRoot + path.sep)) {
    return sendJson(response, 403, { error: "禁止访问" });
  }
  return streamFile(target, response, true);
}

async function streamFile(target, response, allowDownload = false) {
  try {
    const fileStat = await stat(target);
    if (!fileStat.isFile()) throw Object.assign(new Error("Not found"), { code: "ENOENT" });
    const extension = path.extname(target).toLowerCase();
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || contentTypeFor(target, allowDownload),
      "Content-Length": fileStat.size,
      "Cache-Control": allowDownload ? "private, max-age=3600" : "no-cache"
    });
    createReadStream(target).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT") {
      return sendJson(response, 404, { error: "文件不存在" });
    }
    throw error;
  }
}

function sendJson(response, status, data) {
  if (response.writableEnded) return;
  const body = JSON.stringify(data);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  response.end(body);
}

async function readJson(request) {
  const buffer = await readRawBody(request, MAX_JSON_BYTES);
  if (!buffer.length) return {};
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    throw Object.assign(new Error("请求 JSON 格式错误"), { status: 400 });
  }
}

function readRawBody(request, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    request.on("data", (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(Object.assign(new Error("上传内容超过大小限制"), { status: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

function decodeFileName(headerValue) {
  if (!headerValue) return "";
  try {
    return decodeURIComponent(String(headerValue));
  } catch {
    return "";
  }
}

function createObjectKey(originalName) {
  const extension = path.extname(originalName).toLowerCase().slice(0, 12);
  const base = path.basename(originalName, path.extname(originalName))
    .normalize("NFKD")
    .replace(/[^\w\u4e00-\u9fff-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "file";
  const date = new Date().toISOString().slice(0, 10);
  return `uploads/${date}/${Date.now()}-${randomBytes(4).toString("hex")}-${base}${extension}`;
}

function encodeObjectKey(key) {
  return key.split("/").map(encodeURIComponent).join("/");
}

function detectKind(type, name) {
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  if (type === "application/pdf" || isTextFile(type, name)) return "document";
  return "file";
}

function isAllowedUpload(type, name) {
  return (
    type.startsWith("image/") ||
    type.startsWith("audio/") ||
    type.startsWith("video/") ||
    type === "application/pdf" ||
    type.startsWith("text/") ||
    /\.(txt|md|csv|json|docx?|pptx?|xlsx?)$/i.test(name)
  );
}

function isTextFile(type, name) {
  return type.startsWith("text/") || /\.(txt|md|csv|json)$/i.test(name);
}

function contentTypeFor(target, allowDownload) {
  if (!allowDownload) return "application/octet-stream";
  const extension = path.extname(target).toLowerCase();
  return {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".pdf": "application/pdf"
  }[extension] || "application/octet-stream";
}

function splitText(text, size) {
  const chunks = [];
  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size));
  }
  return chunks;
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
