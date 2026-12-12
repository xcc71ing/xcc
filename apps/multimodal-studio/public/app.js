const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const MODES = {
  text: {
    title: "文本模型体验",
    model: "qwen-plus",
    models: ["qwen-plus", "qwen-max", "qwen3-235b-a22b"],
    placeholder: "输入消息，和模型一起探索…",
    systemPrompt:
      "你是一位严谨、清晰的中文 AI 助手。先理解用户意图，再给出结构清楚、可验证的回答；不确定时说明限制，不编造事实。"
  },
  voice: {
    title: "语音模型体验",
    model: "讯飞 IAT / Online TTS",
    models: ["讯飞 IAT / Online TTS"],
    placeholder: "语音工坊",
    systemPrompt: ""
  },
  vision: {
    title: "视觉模型体验",
    model: "qwen3-vl-plus",
    models: ["qwen3-vl-plus", "qwen3-vl-max", "qwen2.5-vl-72b-instruct"],
    placeholder: "上传图片后，描述你想了解的内容…",
    systemPrompt:
      "你是一位细致的视觉分析专家。先描述可确认的画面事实，再给出判断；区分“看到了什么”和“推测了什么”，不要虚构图片中不存在的细节。"
  },
  omni: {
    title: "全模态模型体验",
    model: "qwen3-omni-flash",
    models: ["qwen3-omni-flash", "qwen-omni-turbo"],
    placeholder: "添加图片、音频或视频，并描述你的问题…",
    systemPrompt:
      "你是一位全模态理解助手。综合文本、图像、音频和视频中的信息作答，明确说明信息来源；当附件不足以支持结论时，直接指出缺失信息。"
  }
};

const DEFAULT_PARAMS = {
  temperature: 0.7,
  topP: 0.8,
  maxTokens: 1024,
  seed: "",
  stream: true,
  frequencyPenalty: 0,
  presencePenalty: 0
};

const state = {
  view: "text",
  conversations: {
    text: [],
    vision: [],
    omni: []
  },
  models: {
    text: MODES.text.model,
    voice: MODES.voice.model,
    vision: MODES.vision.model,
    omni: MODES.omni.model
  },
  settings: Object.fromEntries(
    ["text", "vision", "omni"].map((mode) => [
      mode,
      { ...DEFAULT_PARAMS, systemPrompt: MODES[mode].systemPrompt }
    ])
  ),
  attachments: [],
  health: null,
  sending: false,
  voiceTab: "asr",
  voice: "xiaoyan",
  asrFile: null,
  recording: null,
  mediaRecorder: null,
  recordTimer: null,
  recordStartedAt: 0,
  recordingLimitTimer: null
};

const elements = {
  body: document.body,
  pageTitle: $("#page-title"),
  modelInput: $("#model-input"),
  modelOptions: $("#model-options"),
  serviceStatus: $("#service-status"),
  chatInput: $("#chat-input"),
  sendButton: $("#send-button"),
  attachButton: $("#attach-button"),
  fileInput: $("#file-input"),
  attachmentStrip: $("#attachment-strip"),
  composerHint: $("#composer-hint"),
  attachmentNote: $("#attachment-note"),
  systemPrompt: $("#system-prompt"),
  promptCount: $("#prompt-count"),
  temperature: $("#temperature"),
  topP: $("#top-p"),
  maxTokens: $("#max-tokens"),
  seed: $("#seed"),
  streamToggle: $("#stream-toggle"),
  frequencyPenalty: $("#frequency-penalty"),
  presencePenalty: $("#presence-penalty"),
  requestPreview: $("#request-preview"),
  inspector: $("#inspector"),
  asrTranscript: $("#asr-transcript"),
  asrState: $("#asr-state"),
  asrMeta: $("#asr-meta"),
  asrFileName: $("#asr-file-name"),
  startAsr: $("#start-asr"),
  recordButton: $("#record-button"),
  recordLabel: $("#record-label"),
  recordSubtitle: $("#record-subtitle"),
  asrWave: $("#asr-wave"),
  ttsText: $("#tts-text"),
  ttsCount: $("#tts-count"),
  ttsAudio: $("#tts-audio"),
  ttsResultTitle: $("#tts-result-title"),
  ttsResultSubtitle: $("#tts-result-subtitle"),
  downloadTts: $("#download-tts"),
  synthesizeButton: $("#synthesize-button"),
  toastStack: $("#toast-stack")
};

initialize();

async function initialize() {
  // 统一门户通过 iframe 嵌入时隐藏模块自身的顶栏，避免出现双层导航。
  if (new URLSearchParams(window.location.search).get("embedded") === "1") {
    document.body.classList.add("embedded-module");
  }
  bindNavigation();
  bindChat();
  bindSettings();
  bindAttachments();
  bindVoiceStudio();
  buildWave();
  const requestedView = new URLSearchParams(window.location.search).get("view");
  switchView(MODES[requestedView] ? requestedView : "text");
  await loadHealth();
}

function bindNavigation() {
  $$(".nav-item").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });

  $$(".suggestion-card").forEach((button) => {
    button.addEventListener("click", () => {
      elements.chatInput.value = button.dataset.prompt;
      resizeComposer();
      elements.chatInput.focus();
    });
  });

  $$(".voice-tab").forEach((button) => {
    button.addEventListener("click", () => switchVoiceTab(button.dataset.voiceTab));
  });

  $("#open-settings").addEventListener("click", () => {
    elements.inspector.classList.add("is-open");
  });

  $("#toggle-inspector").addEventListener("click", () => {
    elements.inspector.classList.toggle("is-open");
  });
}

function switchView(view) {
  if (!MODES[view]) return;
  state.view = view;
  elements.body.classList.toggle("voice-mode", view === "voice");
  elements.pageTitle.textContent = MODES[view].title;

  $$(".nav-item").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === view);
  });

  $$(".view-panel").forEach((panel) => {
    panel.classList.toggle("is-visible", panel.id === `view-${view}`);
  });

  elements.modelInput.value = state.models[view];
  elements.modelInput.disabled = view === "voice";
  renderModelOptions();

  if (view !== "voice") {
    renderSettings();
    updateAttachmentContext(view);
    elements.chatInput.placeholder = MODES[view].placeholder;
    elements.composerHint.textContent =
      view === "vision"
        ? "图片将经 OSS 上传后再交给视觉模型"
        : view === "omni"
          ? "支持文字、图片、音频与视频附件"
          : "Enter 发送 · Shift + Enter 换行";
    setTimeout(() => elements.chatInput.focus(), 30);
  }

  elements.inspector.classList.remove("is-open");
  updateRequestPreview();
}

function renderModelOptions() {
  const models = [
    ...MODES[state.view].models,
    ...(state.health?.models?.[state.view] || [])
  ];
  elements.modelOptions.innerHTML = [...new Set(models)]
    .map((model) => `<option value="${escapeAttribute(model)}"></option>`)
    .join("");
}

async function loadHealth() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) throw new Error("服务状态读取失败");
    state.health = await response.json();
    renderHealth();
    renderModelOptions();
  } catch (error) {
    elements.serviceStatus.innerHTML = '<span class="status-light"></span><span>后端未连接</span>';
    showToast(`${error.message}，请确认 npm start 已运行。`, "error");
  }
}

function renderHealth() {
  const configured = state.health?.configured || {};
  const allReady = configured.dashscope && configured.xfyun && configured.oss;
  const dashscopeReady = configured.dashscope;

  elements.serviceStatus.classList.toggle("is-online", Boolean(allReady));
  elements.serviceStatus.classList.toggle("is-demo", !dashscopeReady);
  elements.serviceStatus.innerHTML = dashscopeReady
    ? '<span class="status-light"></span><span>云端模型已连接</span>'
    : '<span class="status-light"></span><span>演示模式</span>';

  setServiceBadge("dashscope", configured.dashscope, configured.dashscope ? "已连接" : "未配置");
  setServiceBadge("xfyun", configured.xfyun, configured.xfyun ? "已连接" : "未配置");
  setServiceBadge("oss", configured.oss, configured.oss ? "已连接" : "本地演示");

  const xfyunState = $("#xfyun-state");
  xfyunState.textContent = configured.xfyun ? "已连接" : "演示模式";
  xfyunState.classList.toggle("is-online", Boolean(configured.xfyun));
}

function setServiceBadge(service, online, label) {
  const dot = $(`[data-service="${service}"]`);
  const badge = $(`#${service}-badge`);
  dot?.classList.add(online ? "is-online" : "is-demo");
  if (badge) badge.textContent = label;
}

function bindChat() {
  elements.modelInput.addEventListener("change", () => {
    const value = elements.modelInput.value.trim() || MODES[state.view].model;
    elements.modelInput.value = value;
    state.models[state.view] = value;
    updateRequestPreview();
  });

  elements.chatInput.addEventListener("input", resizeComposer);
  elements.chatInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendChat();
    }
  });
  elements.sendButton.addEventListener("click", sendChat);

  $("#voice-shortcut").addEventListener("click", () => switchView("voice"));

  $$(".message-list").forEach((list) => {
    list.addEventListener("click", (event) => {
      const copyButton = event.target.closest("[data-copy]");
      if (!copyButton) return;
      const message = copyButton.closest(".message");
      const source = message?.querySelector(".message-content")?.innerText || "";
      navigator.clipboard.writeText(source)
        .then(() => showToast("已复制到剪贴板", "success"))
        .catch(() => showToast("复制失败，请手动选择文本", "error"));
    });
  });
}

function resizeComposer() {
  elements.chatInput.style.height = "auto";
  elements.chatInput.style.height = `${Math.min(elements.chatInput.scrollHeight, 112)}px`;
}

async function sendChat() {
  if (state.sending || state.view === "voice") return;

  const mode = state.view;
  const content = elements.chatInput.value.trim();
  const attachments = [...state.attachments];
  if (!content && !attachments.length) {
    showToast("请输入消息或添加附件", "error");
    elements.chatInput.focus();
    return;
  }

  if (mode === "vision" && !attachments.some((item) => item.kind === "image")) {
    showToast("视觉模型需要先添加一张图片", "error");
    return;
  }

  const settings = { ...state.settings[mode] };
  const history = state.conversations[mode]
    .filter((message) => ["user", "assistant"].includes(message.role) && !message.error)
    .map((message) => ({ role: message.role, content: message.content }));

  const userMessage = {
    role: "user",
    content,
    attachments,
    createdAt: new Date()
  };
  const assistantMessage = {
    role: "assistant",
    content: "",
    model: state.models[mode],
    pending: true,
    createdAt: new Date()
  };

  appendMessage(mode, userMessage);
  const assistantElement = appendMessage(mode, assistantMessage);
  state.conversations[mode].push(userMessage, assistantMessage);

  state.attachments = [];
  elements.attachmentStrip.innerHTML = "";
  elements.chatInput.value = "";
  resizeComposer();
  setSending(true);
  updateEmptyState(mode);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        model: state.models[mode],
        messages: [
          { role: "system", content: settings.systemPrompt.trim() },
          ...history,
          { role: "user", content: content || "请分析附件内容。" }
        ].filter((message) => message.content),
        params: {
          temperature: settings.temperature,
          topP: settings.topP,
          maxTokens: settings.maxTokens,
          seed: settings.seed,
          stream: settings.stream,
          frequencyPenalty: settings.frequencyPenalty,
          presencePenalty: settings.presencePenalty
        },
        attachments
      })
    });

    if (!response.ok) {
      const errorData = await safeJson(response);
      const detail = errorData.detail ? `\n\n${String(errorData.detail).slice(0, 500)}` : "";
      throw new Error(`${errorData.error || `请求失败（${response.status}）`}${detail}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/event-stream")) {
      await readChatStream(response, assistantMessage, assistantElement);
    } else {
      const data = await response.json();
      assistantMessage.content = data.content || "模型没有返回文本内容。";
      assistantMessage.model = data.model || assistantMessage.model;
      assistantMessage.demo = Boolean(data.demo);
      assistantMessage.usage = data.usage;
    }

    assistantMessage.pending = false;
    updateAssistantElement(assistantElement, assistantMessage);
  } catch (error) {
    assistantMessage.pending = false;
    assistantMessage.error = true;
    assistantMessage.content = error.message || "请求失败，请稍后重试。";
    updateAssistantElement(assistantElement, assistantMessage);
    showToast("模型请求失败", "error");
  } finally {
    setSending(false);
    updateRequestPreview();
  }
}

async function readChatStream(response, message, element) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedAny = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() || "";

    for (const event of events) {
      const dataLines = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim());
      if (!dataLines.length) continue;
      const payload = dataLines.join("\n");
      if (payload === "[DONE]") continue;

      if (payload) {
        try {
          const data = JSON.parse(payload);
          if (data.error) throw new Error(data.error.message || String(data.error));
          const delta = data.choices?.[0]?.delta?.content;
          const text = extractTextContent(delta);
          if (text) {
            message.content += text;
            receivedAny = true;
            updateStreamingElement(element, message);
            scrollMessageView(message);
          }
          if (data.model) message.model = data.model;
        } catch (error) {
          if (error instanceof SyntaxError) continue;
          throw error;
        }
      }
    }
  }

  if (!receivedAny) message.content = "流式请求已结束，但服务没有返回可显示的文本。";
  message.demo = !state.health?.configured?.dashscope;
}

function appendMessage(mode, message) {
  const list = $(`#messages-${mode}`);
  const element = createMessageElement(message);
  list.append(element);
  updateEmptyState(mode);
  requestAnimationFrame(() => {
    element.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  return element;
}

function createMessageElement(message) {
  const wrapper = document.createElement("article");
  wrapper.className = `message ${message.role}`;
  const isUser = message.role === "user";

  wrapper.innerHTML = `
    <div class="message-avatar">${isUser ? "YOU" : '<svg><use href="#icon-spark"></use></svg>'}</div>
    <div class="message-body">
      <div class="message-meta">
        <span>${isUser ? "你" : "Mosaic"}</span>
        ${message.model ? `<span class="model-tag">${escapeHtml(message.model)}</span>` : ""}
        <span>${formatTime(message.createdAt || new Date())}</span>
      </div>
      ${isUser ? renderUserAttachments(message.attachments) : ""}
      <div class="message-content ${message.error ? "error-message" : ""}">
        ${message.pending ? typingMarkup() : renderMarkdown(message.content)}
      </div>
      ${isUser ? "" : `
        <div class="message-actions">
          <button class="message-action" data-copy><svg><use href="#icon-copy"></use></svg>复制</button>
        </div>
      `}
    </div>
  `;
  return wrapper;
}

function updateAssistantElement(element, message) {
  const content = $(".message-content", element);
  content?.classList.toggle("error-message", Boolean(message.error));
  if (content) content.innerHTML = renderMarkdown(message.content);

  const meta = $(".message-meta", element);
  if (meta && message.demo && !$(".demo-tag", meta)) {
    meta.insertAdjacentHTML("beforeend", '<span class="model-tag demo-tag">DEMO</span>');
  }
}

function updateStreamingElement(element, message) {
  const content = $(".message-content", element);
  if (content) content.innerHTML = renderMarkdown(message.content || " ");
}

function scrollMessageView() {
  const view = $(`#view-${state.view}`);
  if (!view) return;
  const nearBottom = view.scrollHeight - view.scrollTop - view.clientHeight < 190;
  if (nearBottom) view.scrollTop = view.scrollHeight;
}

function renderUserAttachments(attachments = []) {
  if (!attachments.length) return "";
  return `
    <div class="message-attachments">
      ${attachments.map((attachment) => `
        <div class="message-attachment">
          ${attachment.kind === "image"
            ? `<img src="${escapeAttribute(attachment.url)}" alt="">`
            : '<svg><use href="#icon-file"></use></svg>'}
          <span>${escapeHtml(attachment.name)}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function updateEmptyState(mode) {
  const empty = $(`#empty-${mode}`);
  if (empty) empty.hidden = state.conversations[mode].length > 0;
}

function setSending(sending) {
  state.sending = sending;
  elements.sendButton.disabled = sending;
  elements.sendButton.title = sending ? "正在生成" : "发送";
}

function typingMarkup() {
  return '<div class="typing-dots" aria-label="正在生成"><i></i><i></i><i></i></div>';
}

function extractTextContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => part?.text || part?.content || "").join("");
  }
  return "";
}

function bindSettings() {
  const sliderBindings = [
    ["temperature", "temperature", "temperature-value", (value) => Number(value).toFixed(1)],
    ["topP", "top-p", "top-p-value", (value) => Number(value).toFixed(2)],
    ["frequencyPenalty", "frequency-penalty", "frequency-penalty-value", (value) => Number(value).toFixed(1)],
    ["presencePenalty", "presence-penalty", "presence-penalty-value", (value) => Number(value).toFixed(1)]
  ];

  sliderBindings.forEach(([key, inputId, outputId, format]) => {
    const input = $(`#${inputId}`);
    input.addEventListener("input", () => {
      const value = Number(input.value);
      state.settings[state.view][key] = value;
      $(`#${outputId}`).value = format(value);
      paintRange(input);
      updateRequestPreview();
    });
  });

  elements.systemPrompt.addEventListener("input", () => {
    state.settings[state.view].systemPrompt = elements.systemPrompt.value;
    elements.promptCount.textContent = `${elements.systemPrompt.value.length} / 2000`;
    updateRequestPreview();
  });

  elements.maxTokens.addEventListener("input", () => {
    state.settings[state.view].maxTokens = Number(elements.maxTokens.value) || 1024;
    updateRequestPreview();
  });

  elements.seed.addEventListener("input", () => {
    state.settings[state.view].seed = elements.seed.value;
    updateRequestPreview();
  });

  elements.streamToggle.addEventListener("change", () => {
    state.settings[state.view].stream = elements.streamToggle.checked;
    updateRequestPreview();
  });

  $("#reset-params").addEventListener("click", () => {
    state.settings[state.view] = {
      ...DEFAULT_PARAMS,
      systemPrompt: MODES[state.view].systemPrompt
    };
    renderSettings();
    updateRequestPreview();
    showToast("体验参数已重置", "success");
  });
}

function renderSettings() {
  const settings = state.settings[state.view];
  if (!settings) return;

  elements.systemPrompt.value = settings.systemPrompt;
  elements.promptCount.textContent = `${settings.systemPrompt.length} / 2000`;
  elements.temperature.value = settings.temperature;
  elements.topP.value = settings.topP;
  elements.maxTokens.value = settings.maxTokens;
  elements.seed.value = settings.seed;
  elements.streamToggle.checked = settings.stream;
  elements.frequencyPenalty.value = settings.frequencyPenalty;
  elements.presencePenalty.value = settings.presencePenalty;

  $("#temperature-value").value = Number(settings.temperature).toFixed(1);
  $("#top-p-value").value = Number(settings.topP).toFixed(2);
  $("#frequency-penalty-value").value = Number(settings.frequencyPenalty).toFixed(1);
  $("#presence-penalty-value").value = Number(settings.presencePenalty).toFixed(1);

  [elements.temperature, elements.topP, elements.frequencyPenalty, elements.presencePenalty]
    .forEach(paintRange);
}

function paintRange(input) {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  const percent = ((Number(input.value) - min) / (max - min)) * 100;
  input.style.background =
    `linear-gradient(to right, var(--accent) 0 ${percent}%, #dfe4ed ${percent}% 100%)`;
}

function updateRequestPreview() {
  if (!state.settings[state.view]) return;
  const settings = state.settings[state.view];
  const payload = {
    mode: state.view,
    model: state.models[state.view],
    system_prompt: settings.systemPrompt.slice(0, 160) + (settings.systemPrompt.length > 160 ? "…" : ""),
    history_messages: state.conversations[state.view]?.filter((item) => !item.pending).length || 0,
    params: {
      temperature: settings.temperature,
      top_p: settings.topP,
      max_tokens: settings.maxTokens,
      seed: settings.seed === "" ? null : Number(settings.seed),
      stream: settings.stream,
      frequency_penalty: settings.frequencyPenalty,
      presence_penalty: settings.presencePenalty
    },
    attachments: state.attachments.map((item) => ({
      name: item.name,
      kind: item.kind,
      storage: item.storage,
      cloud_accessible: item.cloudAccessible
    }))
  };
  elements.requestPreview.textContent = JSON.stringify(payload, null, 2);
}

function bindAttachments() {
  elements.attachButton.addEventListener("click", () => elements.fileInput.click());
  elements.fileInput.addEventListener("change", async () => {
    await uploadFiles([...elements.fileInput.files]);
    elements.fileInput.value = "";
  });

  const visionDrop = $("#vision-empty-upload");
  visionDrop.addEventListener("click", () => {
    elements.fileInput.accept = "image/*";
    elements.fileInput.click();
  });
  visionDrop.addEventListener("keydown", (event) => {
    if (["Enter", " "].includes(event.key)) visionDrop.click();
  });
  visionDrop.addEventListener("dragover", (event) => {
    event.preventDefault();
    visionDrop.classList.add("is-drag");
  });
  visionDrop.addEventListener("dragleave", () => visionDrop.classList.remove("is-drag"));
  visionDrop.addEventListener("drop", async (event) => {
    event.preventDefault();
    visionDrop.classList.remove("is-drag");
    await uploadFiles([...event.dataTransfer.files].filter((file) => file.type.startsWith("image/")));
  });

  const stage = $(".stage");
  stage.addEventListener("dragover", (event) => {
    if (state.view !== "voice") event.preventDefault();
  });
  stage.addEventListener("drop", async (event) => {
    if (state.view === "voice") return;
    event.preventDefault();
    await uploadFiles([...event.dataTransfer.files]);
  });

  elements.attachmentStrip.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-attachment]");
    if (!remove) return;
    state.attachments.splice(Number(remove.dataset.removeAttachment), 1);
    renderAttachments();
    updateRequestPreview();
  });
}

async function uploadFiles(files) {
  if (!files.length) return;
  elements.fileInput.accept = "image/*,audio/*,video/*,.pdf,.txt,.md,.csv,.json,.doc,.docx,.ppt,.pptx,.xls,.xlsx";

  for (const file of files) {
    if (file.size > 50 * 1024 * 1024) {
      showToast(`${file.name} 超过 50 MB，未上传`, "error");
      continue;
    }

    const tempId = `upload-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    elements.attachmentStrip.insertAdjacentHTML("beforeend", `
      <div class="attachment-chip is-loading" id="${tempId}">
        <svg><use href="#icon-upload"></use></svg>
        <span class="attachment-chip-copy">
          <strong>${escapeHtml(file.name)}</strong>
          <span>正在上传…</span>
        </span>
      </div>
    `);

    try {
      const response = await fetch("/api/files", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name)
        },
        body: file
      });
      const data = await safeJson(response);
      if (!response.ok) throw new Error(data.error || "上传失败");
      state.attachments.push(data);
      $(`#${tempId}`)?.remove();
      renderAttachments();
      updateRequestPreview();
      updateEmptyStateForAttachment();
      if (!data.cloudAccessible) {
        showToast("当前为本地演示存储；配置 OSS 后才能让云端模型读取文件。");
      }
    } catch (error) {
      $(`#${tempId}`)?.remove();
      showToast(`${file.name}：${error.message}`, "error");
    }
  }
}

function renderAttachments() {
  elements.attachmentStrip.innerHTML = state.attachments.map((attachment, index) => `
    <div class="attachment-chip">
      ${attachment.kind === "image"
        ? `<img src="${escapeAttribute(attachment.url)}" alt="">`
        : '<svg><use href="#icon-file"></use></svg>'}
      <span class="attachment-chip-copy">
        <strong title="${escapeAttribute(attachment.name)}">${escapeHtml(attachment.name)}</strong>
        <span>${attachment.storage === "oss" ? "OSS" : "本地"} · ${formatBytes(attachment.size)}</span>
      </span>
      <button class="remove-attachment" data-remove-attachment="${index}" title="移除">
        <svg><use href="#icon-x"></use></svg>
      </button>
    </div>
  `).join("");
  updateAttachmentContext(state.view);
}

function updateAttachmentContext(view) {
  if (view === "voice") return;
  if (state.attachments.length) {
    elements.attachmentNote.textContent =
      state.attachments.every((item) => item.storage === "oss")
        ? "附件已存入 OSS，可交给云端模型"
        : "附件暂存在本地演示目录";
  } else {
    elements.attachmentNote.textContent = "大文件将经服务端中转至 OSS";
  }
}

function updateEmptyStateForAttachment() {
  const empty = $(`#empty-${state.view}`);
  if (empty && state.conversations[state.view].length === 0 && state.view === "vision") {
    empty.hidden = false;
  }
}

function bindVoiceStudio() {
  buildWave();
  elements.asrWave.classList.add("is-active");
  setTimeout(() => elements.asrWave.classList.remove("is-active"), 900);

  elements.recordButton.addEventListener("click", toggleRecording);
  $("#asr-upload-button").addEventListener("click", () => $("#asr-file-input").click());
  $("#asr-file-input").addEventListener("change", () => {
    const file = $("#asr-file-input").files[0];
    if (file) setAsrFile(file);
  });
  elements.startAsr.addEventListener("click", transcribeAudio);
  $("#asr-to-chat").addEventListener("click", () => {
    const transcript = elements.asrTranscript.value.trim();
    if (!transcript) {
      showToast("还没有可发送的识别文本", "error");
      return;
    }
    switchView("text");
    elements.chatInput.value = transcript;
    resizeComposer();
    elements.chatInput.focus();
  });

  $$(".voice-option").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".voice-option").forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      state.voice = button.dataset.voice;
      $("#custom-voice").value = "";
    });
  });

  elements.ttsText.addEventListener("input", () => {
    elements.ttsCount.textContent = String(elements.ttsText.value.length);
  });
  elements.ttsCount.textContent = String(elements.ttsText.value.length);

  [
    ["tts-speed", "tts-speed-value"],
    ["tts-volume", "tts-volume-value"],
    ["tts-pitch", "tts-pitch-value"]
  ].forEach(([inputId, outputId]) => {
    const input = $(`#${inputId}`);
    input.addEventListener("input", () => {
      $(`#${outputId}`).value = input.value;
      paintRange(input);
    });
    paintRange(input);
  });

  elements.synthesizeButton.addEventListener("click", synthesizeSpeech);
}

function switchVoiceTab(tab) {
  state.voiceTab = tab;
  $$(".voice-tab").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.voiceTab === tab);
  });
  $$(".voice-panel").forEach((panel) => {
    panel.classList.toggle("is-visible", panel.id === `voice-panel-${tab}`);
  });
}

function buildWave() {
  const bars = Array.from({ length: 48 }, (_, index) => {
    const height = 18 + ((Math.sin(index * 0.74) + 1) * 28) + ((index * 13) % 17);
    return `<i style="--wave-height:${height}%;--wave-delay:${index * 17}ms"></i>`;
  });
  elements.asrWave.innerHTML = bars.join("");
}

async function toggleRecording() {
  if (state.mediaRecorder?.state === "recording") {
    stopRecording();
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showToast("当前浏览器不支持录音，请改用音频文件上传", "error");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true
      }
    });
    const chunks = [];
    const mediaRecorder = new MediaRecorder(stream);
    state.recording = { stream, chunks };
    state.mediaRecorder = mediaRecorder;

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      const type = mediaRecorder.mimeType || "audio/webm";
      const extension = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm";
      const blob = new Blob(chunks, { type });
      const file = new File([blob], `recording-${timestampForFile()}.${extension}`, { type });
      stream.getTracks().forEach((track) => track.stop());
      if (blob.size > 1000) setAsrFile(file);
      clearRecordingTimers();
      resetRecordingButton();
    });

    mediaRecorder.start(250);
    state.recordStartedAt = Date.now();
    elements.recordButton.classList.add("is-recording");
    elements.recordLabel.textContent = "正在录音 · 点击停止";
    elements.recordSubtitle.textContent = "00:00";
    elements.asrWave.classList.add("is-active");
    elements.asrState.textContent = "录音中";
    elements.asrState.className = "output-state is-working";
    state.recordTimer = setInterval(updateRecordingTimer, 200);
    state.recordingLimitTimer = setTimeout(stopRecording, 60_000);
  } catch (error) {
    showToast(`无法访问麦克风：${error.message}`, "error");
  }
}

function stopRecording() {
  if (state.mediaRecorder?.state === "recording") state.mediaRecorder.stop();
}

function updateRecordingTimer() {
  const seconds = Math.floor((Date.now() - state.recordStartedAt) / 1000);
  const text = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  elements.recordSubtitle.textContent = `${text} · 点击停止`;
}

function clearRecordingTimers() {
  clearInterval(state.recordTimer);
  clearTimeout(state.recordingLimitTimer);
  state.recordTimer = null;
  state.recordingLimitTimer = null;
}

function resetRecordingButton() {
  elements.recordButton.classList.remove("is-recording");
  elements.recordLabel.textContent = "点击开始录音";
  elements.recordSubtitle.textContent = "最长 60 秒 · 请允许麦克风权限";
  elements.asrWave.classList.remove("is-active");
}

function setAsrFile(file) {
  state.asrFile = file;
  elements.asrFileName.textContent = file.name;
  elements.startAsr.disabled = false;
  elements.asrState.textContent = "音频就绪";
  elements.asrState.className = "output-state is-done";
  elements.asrMeta.textContent = `${formatBytes(file.size)} · 点击开始识别`;
  showToast("音频已就绪，可以开始识别", "success");
}

async function transcribeAudio() {
  if (!state.asrFile) {
    showToast("请先录音或上传音频", "error");
    return;
  }

  if (!state.health?.configured?.xfyun) {
    elements.asrState.textContent = "未配置";
    elements.asrState.className = "output-state";
    showToast("请在 .env 中配置讯飞三项密钥后再进行真实 ASR；演示模式不生成伪造识别结果。", "error");
    return;
  }

  elements.startAsr.disabled = true;
  elements.asrState.textContent = "处理音频";
  elements.asrState.className = "output-state is-working";
  elements.asrMeta.textContent = "正在重采样至 16 kHz 单声道…";
  elements.asrWave.classList.add("is-active");

  try {
    const pcm = await fileToPcm16k(state.asrFile);
    elements.asrMeta.textContent = "已连接讯飞流式听写…";
    const signed = await fetchJson("/api/sign/iat");
    const transcript = await streamIat(signed, pcm);
    elements.asrTranscript.value = transcript;
    elements.asrState.textContent = "识别完成";
    elements.asrState.className = "output-state is-done";
    elements.asrMeta.textContent = `${transcript.length} 字 · 讯飞流式听写`;
    showToast("语音识别完成", "success");
  } catch (error) {
    elements.asrState.textContent = "识别失败";
    elements.asrState.className = "output-state";
    elements.asrMeta.textContent = error.message;
    showToast(error.message, "error");
  } finally {
    elements.startAsr.disabled = !state.asrFile;
    elements.asrWave.classList.remove("is-active");
  }
}

async function fileToPcm16k(file) {
  const data = await file.arrayBuffer();
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("浏览器不支持音频解码");
  const context = new AudioContextClass();
  let decoded;
  try {
    decoded = await context.decodeAudioData(data.slice(0));
  } finally {
    await context.close();
  }

  const targetLength = Math.max(1, Math.ceil(decoded.duration * 16000));
  const OfflineClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineClass) {
    return floatToPcm16(decoded.getChannelData(0));
  }

  const offline = new OfflineClass(1, targetLength, 16000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  return floatToPcm16(rendered.getChannelData(0));
}

function floatToPcm16(float32) {
  const pcm = new Int16Array(float32.length);
  for (let index = 0; index < float32.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, float32[index]));
    pcm[index] = sample < 0 ? sample * 32768 : sample * 32767;
  }
  return pcm;
}

function streamIat(signed, pcm) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(signed.url);
    const parts = new Map();
    let settled = false;
    let frameChain = Promise.resolve();

    const finish = (error, text = "") => {
      if (settled) return;
      settled = true;
      if (socket.readyState === WebSocket.OPEN) socket.close();
      if (error) reject(error);
      else resolve(text);
    };

    socket.addEventListener("open", () => {
      const bytes = new Uint8Array(pcm.buffer);
      const frameSize = 1280;
      const frameCount = Math.ceil(bytes.length / frameSize);

      for (let index = 0; index < frameCount; index += 1) {
        frameChain = frameChain.then(async () => {
          if (socket.readyState !== WebSocket.OPEN) return;
          const start = index * frameSize;
          const end = Math.min(start + frameSize, bytes.length);
          const status = index === 0 ? 0 : index === frameCount - 1 ? 2 : 1;
          const request = {
            data: {
              status,
              format: "audio/L16;rate=16000",
              encoding: "raw",
              audio: bytesToBase64(bytes.slice(start, end))
            }
          };
          if (index === 0) {
            request.common = { app_id: signed.appId };
            request.business = {
              language: "zh_cn",
              domain: "iat",
              accent: "mandarin",
              vad_eos: 3000,
              dwa: "wpgs"
            };
          }
          socket.send(JSON.stringify(request));
          await delay(39);
        });
      }
    });

    socket.addEventListener("message", (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data.code && data.code !== 0) {
        finish(new Error(`讯飞识别错误 ${data.code}：${data.message || "未知错误"}`));
        return;
      }

      const result = data.data?.result;
      if (result) {
        const text = (result.ws || [])
          .flatMap((wordSet) => wordSet.cw || [])
          .map((word) => word.candidate || word.w || "")
          .join("");
        if (result.pgs === "rpl") {
          const [start, end] = result.rg || [];
          for (const key of [...parts.keys()]) {
            if (key >= start && key < end) parts.delete(key);
          }
        }
        if (result.sn != null) parts.set(Number(result.sn), text);
        else parts.set(parts.size, text);
        elements.asrTranscript.value = [...parts.entries()]
          .sort(([a], [b]) => a - b)
          .map(([, value]) => value)
          .join("");
      }

      if (data.data?.status === 2) {
        finish(null, elements.asrTranscript.value);
      }
    });

    socket.addEventListener("error", () => finish(new Error("讯飞语音连接失败")));
    socket.addEventListener("close", () => {
      if (!settled) finish(null, elements.asrTranscript.value);
    });

    setTimeout(() => {
      if (!settled) finish(null, elements.asrTranscript.value);
    }, 120_000);
  });
}

async function synthesizeSpeech() {
  const text = elements.ttsText.value.trim();
  if (!text) {
    showToast("请输入需要合成的文本", "error");
    return;
  }
  if (elements.ttsText.value.length > 2000) {
    showToast("文本超过 2000 字，请缩短后重试", "error");
    return;
  }

  if (!state.health?.configured?.xfyun) {
    browserSpeechFallback(text);
    return;
  }

  elements.synthesizeButton.disabled = true;
  const originalLabel = elements.synthesizeButton.innerHTML;
  elements.synthesizeButton.innerHTML = "正在生成…";
  elements.ttsResultTitle.textContent = "正在合成";
  elements.ttsResultSubtitle.textContent = "接收讯飞音频流…";

  try {
    const signed = await fetchJson("/api/sign/tts");
    const customVoice = $("#custom-voice").value.trim();
    const pcm = await streamTts(signed, {
      text,
      vcn: customVoice || state.voice,
      speed: Number($("#tts-speed").value),
      volume: Number($("#tts-volume").value),
      pitch: Number($("#tts-pitch").value)
    });
    const wav = pcmToWav(pcm, 16000);
    const blob = new Blob([wav], { type: "audio/wav" });
    if (elements.ttsAudio.src.startsWith("blob:")) URL.revokeObjectURL(elements.ttsAudio.src);
    const url = URL.createObjectURL(blob);
    elements.ttsAudio.src = url;
    elements.ttsAudio.hidden = false;
    elements.downloadTts.href = url;
    elements.downloadTts.download = `mosaic-tts-${timestampForFile()}.wav`;
    elements.downloadTts.hidden = false;
    elements.ttsResultTitle.textContent = customVoice || state.voice;
    elements.ttsResultSubtitle.textContent = `${formatBytes(blob.size)} · WAV · 16000 Hz`;
    try {
      await elements.ttsAudio.play();
    } catch {
      // Browsers can still block autoplay after async work; the native controls remain available.
    }
    showToast("语音合成完成", "success");
  } catch (error) {
    elements.ttsResultTitle.textContent = "合成失败";
    elements.ttsResultSubtitle.textContent = error.message;
    showToast(error.message, "error");
  } finally {
    elements.synthesizeButton.disabled = false;
    elements.synthesizeButton.innerHTML = originalLabel;
  }
}

function streamTts(signed, options) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(signed.url);
    const chunks = [];
    let settled = false;

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      if (socket.readyState === WebSocket.OPEN) socket.close();
      if (error) reject(error);
      else resolve(result);
    };

    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({
        common: { app_id: signed.appId },
        business: {
          aue: "raw",
          auf: "audio/L16;rate=16000",
          vcn: options.vcn,
          tte: "UTF8",
          sfl: 1,
          speed: options.speed,
          volume: options.volume,
          pitch: options.pitch
        },
        data: {
          status: 2,
          text: textToBase64(options.text)
        }
      }));
    });

    socket.addEventListener("message", (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data.code && data.code !== 0) {
        finish(new Error(`讯飞合成错误 ${data.code}：${data.message || "未知错误"}`));
        return;
      }
      if (data.data?.audio) {
        const bytes = base64ToBytes(data.data.audio);
        chunks.push(bytes);
      }
      if (data.data?.status === 2) {
        if (!chunks.length) {
          finish(new Error("讯飞没有返回音频数据"));
          return;
        }
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const all = new Uint8Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
          all.set(chunk, offset);
          offset += chunk.length;
        }
        finish(null, new Int16Array(all.buffer));
      }
    });

    socket.addEventListener("error", () => finish(new Error("讯飞合成连接失败")));
    socket.addEventListener("close", () => {
      if (!settled) finish(new Error("连接提前关闭，未收到完整音频"));
    });
    setTimeout(() => {
      if (!settled) finish(new Error("语音合成超时"));
    }, 90_000);
  });
}

function browserSpeechFallback(text) {
  if (!("speechSynthesis" in window)) {
    showToast("未配置讯飞 TTS，且当前浏览器不支持本地朗读。", "error");
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const chineseVoice = speechSynthesis.getVoices().find((voice) => /^zh/i.test(voice.lang));
  if (chineseVoice) utterance.voice = chineseVoice;
  utterance.rate = Number($("#tts-speed").value) / 50;
  utterance.volume = Number($("#tts-volume").value) / 100;
  utterance.pitch = Math.max(0.5, Number($("#tts-pitch").value) / 50);
  elements.ttsResultTitle.textContent = "浏览器本地朗读";
  elements.ttsResultSubtitle.textContent = "未配置讯飞 TTS · 当前结果不支持下载";
  elements.ttsAudio.hidden = true;
  elements.downloadTts.hidden = true;
  speechSynthesis.speak(utterance);
  showToast("已回退到浏览器本地朗读；配置讯飞后可下载 WAV。");
}

function pcmToWav(pcm, sampleRate) {
  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, pcm.length * 2, true);
  for (let index = 0; index < pcm.length; index += 1) {
    view.setInt16(44 + index * 2, pcm[index], true);
  }
  return buffer;
}

function writeAscii(view, offset, text) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

async function fetchJson(url) {
  const response = await fetch(url);
  const data = await safeJson(response);
  if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
  return data;
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function textToBase64(text) {
  return bytesToBase64(new TextEncoder().encode(text));
}

function renderMarkdown(text = "") {
  const safe = escapeHtml(text.trim());
  if (!safe) return "";
  const blocks = safe.split(/\n{2,}/);
  return blocks.map((block) => {
    if (block.startsWith("```") && block.endsWith("```")) {
      const content = block.replace(/^```[^\n]*\n?/, "").replace(/```$/, "");
      return `<pre><code>${content}</code></pre>`;
    }

    if (/^#{1,3}\s/.test(block)) {
      const level = block.match(/^#+/)[0].length;
      return `<h${level}>${inlineMarkdown(block.replace(/^#{1,3}\s+/, ""))}</h${level}>`;
    }

    const lines = block.split("\n");
    if (lines.every((line) => /^[-*]\s+/.test(line))) {
      return `<ul>${lines.map((line) => `<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`).join("")}</ul>`;
    }
    if (lines.every((line) => /^\d+\.\s+/.test(line))) {
      return `<ol>${lines.map((line) => `<li>${inlineMarkdown(line.replace(/^\d+\.\s+/, ""))}</li>`).join("")}</ol>`;
    }
    return `<p>${inlineMarkdown(lines.join("<br>"))}</p>`;
  }).join("");
}

function inlineMarkdown(text) {
  return text
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function formatTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timestampForFile() {
  return new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "is-error" : type === "success" ? "is-success" : ""}`;
  toast.innerHTML = `
    <svg><use href="#icon-${type === "error" ? "info" : type === "success" ? "check" : "spark"}"></use></svg>
    <span>${escapeHtml(message)}</span>
  `;
  elements.toastStack.append(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(5px)";
    setTimeout(() => toast.remove(), 180);
  }, type === "error" ? 5200 : 3200);
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
