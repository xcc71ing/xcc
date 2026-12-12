import { createOssSignedGetUrl } from "./signatures.mjs";

const MAX_AUDIO_DATA_BYTES = 18 * 1024 * 1024;

export function createChatRequest({
  mode,
  model,
  messages,
  params,
  attachments
}) {
  // 只接受 OpenAI 兼容协议中的标准消息角色，并限制上下文长度。
  const safeMessages = Array.isArray(messages) ? messages : [];
  const safeAttachments = Array.isArray(attachments) ? attachments : [];
  const cleanMessages = safeMessages
    .filter((item) => item && ["system", "user", "assistant"].includes(item.role))
    .slice(-30)
    .map((item) => ({
      role: item.role,
      content: String(item.content || "")
    }));

  const body = {
    model: String(model || "qwen-plus").trim(),
    messages: cleanMessages,
    temperature: clampNumber(params?.temperature, 0, 2, 0.7),
    top_p: clampNumber(params?.topP, 0.01, 1, 0.8),
    max_tokens: Math.round(clampNumber(params?.maxTokens, 1, 32768, 1024))
  };

  if (params?.seed !== "" && params?.seed != null) {
    body.seed = Math.round(clampNumber(params.seed, 0, 2147483647, 0));
  }

  const frequencyPenalty = clampNumber(params?.frequencyPenalty, -2, 2, 0);
  const presencePenalty = clampNumber(params?.presencePenalty, -2, 2, 0);
  if (frequencyPenalty !== 0) body.frequency_penalty = frequencyPenalty;
  if (presencePenalty !== 0) body.presence_penalty = presencePenalty;
  if (params?.stream) body.stream = true;

  // 视觉和全模态模型把附件转换为对应 content part；文本模型保持纯文本请求。
  if (["vision", "omni"].includes(mode) && safeAttachments.length) {
    const userIndex = findLastUserIndex(cleanMessages);
    if (userIndex >= 0) {
      const userText = cleanMessages[userIndex].content;
      cleanMessages[userIndex].content = [
        { type: "text", text: userText || "请分析附件内容。" },
        ...safeAttachments.map(toContentPart)
      ];
    }
  }

  return body;
}

export async function callDashScope(config, body, signal) {
  // 百炼使用 OpenAI 兼容端点。保留上游错误详情，便于界面显示模型名或权限问题。
  const response = await fetch(`${config.dashscope.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.dashscope.apiKey}`,
      "Content-Type": "application/json",
      Accept: body.stream ? "text/event-stream" : "application/json"
    },
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 4000);
    const error = new Error(`模型服务返回 ${response.status}`);
    error.status = response.status;
    error.detail = detail;
    throw error;
  }

  return response;
}

export function normalizeAttachmentForProvider(attachment, config) {
  // 只有 OSS/公网地址才能交给云端模型，前端传来的本地路径会被拒绝。
  if (!attachment?.url) return null;

  const isOssUrl =
    attachment.url.includes(".aliyuncs.com") ||
    (config.oss.publicBaseUrl && attachment.url.startsWith(config.oss.publicBaseUrl));

  if (!attachment.cloudAccessible && !isOssUrl) return null;
  return attachment;
}

export async function attachmentToAudioData(attachment, config) {
  const normalized = normalizeAttachmentForProvider(attachment, config);
  if (!normalized) return null;

  let url = normalized.url;
  if (normalized.objectKey && config.oss.configured && !config.oss.publicBaseUrl) {
    url = createOssSignedGetUrl(config.oss, normalized.objectKey, 1800);
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`读取 OSS 音频失败：${response.status}`);
  }

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_AUDIO_DATA_BYTES) {
    throw new Error("音频超过 18 MB，当前全模态适配器暂不支持该文件");
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_AUDIO_DATA_BYTES) {
    throw new Error("音频超过 18 MB，当前全模态适配器暂不支持该文件");
  }

  return {
    data: buffer.toString("base64"),
    format: audioFormat(normalized.name, normalized.type)
  };
}

function toContentPart(attachment) {
  // 图片和视频可直接传 URL；音频部分模型要求 base64 data URI。
  if (attachment.kind === "image") {
    return {
      type: "image_url",
      image_url: { url: attachment.url }
    };
  }

  if (attachment.kind === "video") {
    return {
      type: "video_url",
      video_url: { url: attachment.url }
    };
  }

  if (attachment.audioData) {
    return {
      type: "input_audio",
      input_audio: {
        data: `data:audio/${attachment.audioData.format};base64,${attachment.audioData.data}`,
        format: attachment.audioData.format
      }
    };
  }

  return {
    type: "audio_url",
    audio_url: { url: attachment.url }
  };
}

function findLastUserIndex(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") return index;
  }
  return -1;
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function audioFormat(name = "", type = "") {
  const extension = String(name).split(".").pop()?.toLowerCase();
  if (["mp3", "wav", "m4a", "aac", "ogg"].includes(extension)) return extension;
  if (type.includes("mpeg")) return "mp3";
  if (type.includes("wav")) return "wav";
  if (type.includes("mp4")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  return "wav";
}
